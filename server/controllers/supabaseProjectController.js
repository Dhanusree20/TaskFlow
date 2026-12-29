import { isValidUuid } from '../utils/validators.js';
import { serializeProfile } from './supabaseAuthController.js';

export const PROJECT_PRIORITIES = ['Low', 'Medium', 'High'];
export const PROJECT_STATUSES = ['Planning', 'Active', 'At Risk', 'Completed'];

const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1 };

const PROJECT_SELECT = [
  'id',
  'workspace_id',
  'title',
  'description',
  'priority',
  'status',
  'start_date',
  'due_date',
  'manager_id',
  'created_by',
  'created_at',
  'updated_at',
  'manager:profiles!projects_manager_id_fkey(id, name, email, avatar_color, created_at)',
  'project_members(user:profiles(id, name, email, avatar_color, created_at))',
].join(', ');

function formatDateOnly(value) {
  if (!value) return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function parseOptionalDate(value, fieldLabel) {
  if (value === undefined) return { provided: false, value: undefined };
  if (value === null || value === '') return { provided: true, value: null };
  if (typeof value !== 'string' && !(value instanceof Date)) {
    throw new Error(`Invalid ${fieldLabel}.`);
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const trimmed = value.trim();
    const check = new Date(`${trimmed}T00:00:00.000Z`);
    if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== trimmed) {
      throw new Error(`Invalid ${fieldLabel}.`);
    }
    return { provided: true, value: trimmed };
  }
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid ${fieldLabel}.`);
  }
  return { provided: true, value: parsed.toISOString().slice(0, 10) };
}

function serializeProject(row, taskStats = { total: 0, completed: 0 }) {
  const members = Array.isArray(row.project_members)
    ? row.project_members
        .map((entry) => (entry?.user ? serializeProfile(entry.user) : null))
        .filter(Boolean)
    : [];

  const total = taskStats.total || 0;
  const completed = taskStats.completed || 0;

  return {
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    description: row.description,
    priority: row.priority,
    status: row.status,
    startDate: formatDateOnly(row.start_date),
    dueDate: formatDateOnly(row.due_date),
    progress: total > 0 ? Math.round((completed / total) * 100) : 0,
    taskStats: {
      total,
      completed,
    },
    manager: row.manager ? serializeProfile(row.manager) : null,
    members,
    createdBy: row.created_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getTaskStatsByProjects(supabase, workspaceId, projectIds) {
  const statsMap = new Map();
  if (!Array.isArray(projectIds) || projectIds.length === 0) return statsMap;

  for (const id of projectIds) {
    statsMap.set(id, { total: 0, completed: 0 });
  }

  const { data, error } = await supabase
    .from('tasks')
    .select('project_id, status')
    .eq('workspace_id', workspaceId)
    .in('project_id', projectIds);

  if (error) throw error;

  for (const task of data || []) {
    const entry = statsMap.get(task.project_id) || { total: 0, completed: 0 };
    entry.total += 1;
    if (task.status === 'Completed') {
      entry.completed += 1;
    }
    statsMap.set(task.project_id, entry);
  }

  return statsMap;
}

async function validateWorkspaceUsers(supabase, workspaceId, userIds) {
  const uniqueIds = [...new Set(userIds.filter(Boolean).map((id) => String(id).trim()))];

  for (const id of uniqueIds) {
    if (!isValidUuid(id)) {
      return { valid: false, status: 400, message: 'Invalid user identifier in project team.' };
    }
  }

  if (uniqueIds.length === 0) {
    return { valid: true, ids: [] };
  }

  const { data: memberships, error } = await supabase
    .from('workspace_members')
    .select('user_id')
    .eq('workspace_id', workspaceId)
    .in('user_id', uniqueIds);

  if (error) throw error;

  const allowedSet = new Set((memberships || []).map((m) => m.user_id));
  const unauthorized = uniqueIds.find((id) => !allowedSet.has(id));

  if (unauthorized) {
    return {
      valid: false,
      status: 400,
      message: 'Project manager and members must belong to the active workspace.',
    };
  }

  return { valid: true, ids: uniqueIds };
}

async function syncProjectMembers(supabase, projectId, desiredIds) {
  const { data: existingRows, error: fetchError } = await supabase
    .from('project_members')
    .select('user_id')
    .eq('project_id', projectId);

  if (fetchError) throw fetchError;

  const existingSet = new Set((existingRows || []).map((r) => r.user_id));
  const desiredSet = new Set(desiredIds);

  const toAdd = desiredIds.filter((id) => !existingSet.has(id));
  const toRemove = [...existingSet].filter((id) => !desiredSet.has(id));

  if (toAdd.length > 0) {
    const { error: insertError } = await supabase
      .from('project_members')
      .insert(toAdd.map((userId) => ({ project_id: projectId, user_id: userId })));
    if (insertError) throw insertError;
  }

  if (toRemove.length > 0) {
    const { error: deleteError } = await supabase
      .from('project_members')
      .delete()
      .eq('project_id', projectId)
      .in('user_id', toRemove);
    if (deleteError) throw deleteError;
  }
}

async function fetchProjectRow(supabase, workspaceId, projectId) {
  const { data, error } = await supabase
    .from('projects')
    .select(PROJECT_SELECT)
    .eq('id', projectId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

function buildSortComparator(sortKey) {
  if (sortKey === 'dueDate') {
    return (a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    };
  }
  if (sortKey === 'priority') {
    return (a, b) => (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
  }
  if (sortKey === 'title') {
    return (a, b) => a.title.localeCompare(b.title);
  }
  if (sortKey === 'oldest') {
    return (a, b) => new Date(a.createdAt) - new Date(b.createdAt);
  }
  return (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
}

export const listProjects = async (req, res, next) => {
  try {
    const { search, status, priority, sort = 'newest' } = req.query;

    let query = req.supabase
      .from('projects')
      .select(PROJECT_SELECT)
      .eq('workspace_id', req.workspace.id);

    if (status && status !== 'All') {
      if (!PROJECT_STATUSES.includes(status)) {
        res.status(400);
        return next(new Error('Invalid status filter.'));
      }
      query = query.eq('status', status);
    }

    if (priority && priority !== 'All') {
      if (!PROJECT_PRIORITIES.includes(priority)) {
        res.status(400);
        return next(new Error('Invalid priority filter.'));
      }
      query = query.eq('priority', priority);
    }

    const { data: rows, error } = await query;
    if (error) return next(error);

    let filtered = rows || [];
    if (typeof search === 'string' && search.trim()) {
      const term = search.trim().toLowerCase();
      filtered = filtered.filter(
        (p) =>
          (p.title || '').toLowerCase().includes(term) ||
          (p.description || '').toLowerCase().includes(term)
      );
    }

    const statsMap = await getTaskStatsByProjects(
      req.supabase,
      req.workspace.id,
      filtered.map((p) => p.id)
    );

    const projects = filtered.map((row) => serializeProject(row, statsMap.get(row.id)));
    projects.sort(buildSortComparator(sort));

    return res.status(200).json({
      status: 'success',
      projects,
    });
  } catch (error) {
    return next(error);
  }
};

export const getProjectById = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    if (!isValidUuid(projectId)) {
      res.status(400);
      return next(new Error('Invalid project identifier.'));
    }

    const row = await fetchProjectRow(req.supabase, req.workspace.id, projectId);
    if (!row) {
      res.status(404);
      return next(new Error('Project not found in this workspace.'));
    }

    const statsMap = await getTaskStatsByProjects(req.supabase, req.workspace.id, [row.id]);
    return res.status(200).json({
      status: 'success',
      project: serializeProject(row, statsMap.get(row.id)),
    });
  } catch (error) {
    return next(error);
  }
};

export const createProject = async (req, res, next) => {
  try {
    const {
      title,
      description = '',
      manager,
      members = [],
      priority = 'Medium',
      status = 'Planning',
      startDate,
      dueDate,
    } = req.body || {};

    if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 120) {
      res.status(400);
      return next(new Error('Project title must be between 2 and 120 characters.'));
    }

    if (typeof description !== 'string' || description.trim().length > 1000) {
      res.status(400);
      return next(new Error('Description must be at most 1000 characters.'));
    }

    if (!PROJECT_PRIORITIES.includes(priority)) {
      res.status(400);
      return next(new Error('Priority must be Low, Medium, or High.'));
    }

    if (!PROJECT_STATUSES.includes(status)) {
      res.status(400);
      return next(new Error('Status must be Planning, Active, At Risk, or Completed.'));
    }

    let parsedStart;
    let parsedDue;
    try {
      parsedStart = parseOptionalDate(startDate, 'start date');
      parsedDue = parseOptionalDate(dueDate, 'due date');
    } catch (dateError) {
      res.status(400);
      return next(dateError);
    }

    if (parsedStart.value && parsedDue.value && parsedDue.value < parsedStart.value) {
      res.status(400);
      return next(new Error('Due date cannot be earlier than start date.'));
    }

    const managerId = manager ? String(manager).trim() : req.profile.id;
    const memberInput = Array.isArray(members) ? members : [];
    const teamCheck = await validateWorkspaceUsers(req.supabase, req.workspace.id, [
      managerId,
      ...memberInput,
    ]);

    if (!teamCheck.valid) {
      res.status(teamCheck.status);
      return next(new Error(teamCheck.message));
    }

    const { data: created, error: insertError } = await req.supabase
      .from('projects')
      .insert({
        workspace_id: req.workspace.id,
        title: title.trim(),
        description: description.trim(),
        manager_id: managerId,
        priority,
        status,
        start_date: parsedStart.provided ? parsedStart.value : null,
        due_date: parsedDue.provided ? parsedDue.value : null,
        created_by: req.profile.id,
      })
      .select('id')
      .single();

    if (insertError) return next(insertError);

    try {
      await syncProjectMembers(req.supabase, created.id, teamCheck.ids);
    } catch (memberErr) {
      // Avoid leaving a half-initialized project if member sync fails
      await req.supabase.from('projects').delete().eq('id', created.id);
      return next(memberErr);
    }

    const fullRow = await fetchProjectRow(req.supabase, req.workspace.id, created.id);
    return res.status(201).json({
      status: 'success',
      project: serializeProject(fullRow, { total: 0, completed: 0 }),
    });
  } catch (error) {
    return next(error);
  }
};

export const updateProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    if (!isValidUuid(projectId)) {
      res.status(400);
      return next(new Error('Invalid project identifier.'));
    }

    const existing = await fetchProjectRow(req.supabase, req.workspace.id, projectId);
    if (!existing) {
      res.status(404);
      return next(new Error('Project not found in this workspace.'));
    }

    const { title, description, manager, members, priority, status, startDate, dueDate } =
      req.body || {};

    const updates = {};

    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 120) {
        res.status(400);
        return next(new Error('Project title must be between 2 and 120 characters.'));
      }
      updates.title = title.trim();
    }

    if (description !== undefined) {
      if (typeof description !== 'string' || description.trim().length > 1000) {
        res.status(400);
        return next(new Error('Description must be at most 1000 characters.'));
      }
      updates.description = description.trim();
    }

    if (priority !== undefined) {
      if (!PROJECT_PRIORITIES.includes(priority)) {
        res.status(400);
        return next(new Error('Priority must be Low, Medium, or High.'));
      }
      updates.priority = priority;
    }

    if (status !== undefined) {
      if (!PROJECT_STATUSES.includes(status)) {
        res.status(400);
        return next(new Error('Status must be Planning, Active, At Risk, or Completed.'));
      }
      updates.status = status;
    }

    let nextStart = formatDateOnly(existing.start_date);
    let nextDue = formatDateOnly(existing.due_date);
    try {
      const parsedStart = parseOptionalDate(startDate, 'start date');
      const parsedDue = parseOptionalDate(dueDate, 'due date');
      if (parsedStart.provided) {
        nextStart = parsedStart.value;
        updates.start_date = parsedStart.value;
      }
      if (parsedDue.provided) {
        nextDue = parsedDue.value;
        updates.due_date = parsedDue.value;
      }
    } catch (dateError) {
      res.status(400);
      return next(dateError);
    }

    if (nextStart && nextDue && nextDue < nextStart) {
      res.status(400);
      return next(new Error('Due date cannot be earlier than start date.'));
    }

    let desiredMemberIds = null;
    if (manager !== undefined || members !== undefined) {
      const existingMemberIds = (existing.project_members || [])
        .map((entry) => entry?.user?.id)
        .filter(Boolean);
      const nextManager = manager !== undefined ? String(manager || '').trim() : existing.manager_id;
      const nextMembers =
        members !== undefined
          ? Array.isArray(members)
            ? members
            : []
          : existingMemberIds;

      const teamCheck = await validateWorkspaceUsers(req.supabase, req.workspace.id, [
        nextManager,
        ...nextMembers,
      ]);

      if (!teamCheck.valid) {
        res.status(teamCheck.status);
        return next(new Error(teamCheck.message));
      }

      updates.manager_id = nextManager;
      desiredMemberIds = teamCheck.ids;
    }

    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await req.supabase
        .from('projects')
        .update(updates)
        .eq('id', projectId)
        .eq('workspace_id', req.workspace.id);
      if (updateError) return next(updateError);
    }

    if (desiredMemberIds !== null) {
      await syncProjectMembers(req.supabase, projectId, desiredMemberIds);
    }

    const updatedRow = await fetchProjectRow(req.supabase, req.workspace.id, projectId);
    const statsMap = await getTaskStatsByProjects(req.supabase, req.workspace.id, [projectId]);

    return res.status(200).json({
      status: 'success',
      project: serializeProject(updatedRow, statsMap.get(projectId)),
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    if (!isValidUuid(projectId)) {
      res.status(400);
      return next(new Error('Invalid project identifier.'));
    }

    // FK ON DELETE CASCADE removes related project_members, tasks, task_assignees, and subtasks
    const { data: deleted, error } = await req.supabase
      .from('projects')
      .delete()
      .eq('id', projectId)
      .eq('workspace_id', req.workspace.id)
      .select('id')
      .maybeSingle();

    if (error) return next(error);

    if (!deleted) {
      res.status(404);
      return next(new Error('Project not found in this workspace.'));
    }

    return res.status(200).json({
      status: 'success',
      message: 'Project deleted successfully.',
    });
  } catch (error) {
    return next(error);
  }
};
