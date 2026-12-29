import { isValidUuid } from '../utils/validators.js';
import { serializeProfile } from './supabaseAuthController.js';
import {
  notifyTaskAssigned,
  notifyTaskStatusChanged,
} from '../services/supabaseNotificationService.js';

export const TASK_PRIORITIES = ['Low', 'Medium', 'High'];
export const TASK_STATUSES = ['To Do', 'In Progress', 'In Review', 'Completed'];

const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1 };

const TASK_SELECT = [
  'id',
  'workspace_id',
  'project_id',
  'created_by',
  'title',
  'description',
  'priority',
  'status',
  'start_date',
  'due_date',
  'created_at',
  'updated_at',
  'project:projects(id, title, status)',
  'task_assignees(user:profiles(id, name, email, avatar_color, created_at))',
  'subtasks(id, title, completed, created_at)',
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

function serializeSubtask(row) {
  return {
    id: row.id,
    title: row.title,
    completed: Boolean(row.completed),
    createdAt: row.created_at,
  };
}

function serializeTask(row) {
  const subtasks = Array.isArray(row.subtasks)
    ? [...row.subtasks]
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
        .map(serializeSubtask)
    : [];
  const totalSubtasks = subtasks.length;
  const completedSubtasks = subtasks.filter((s) => s.completed).length;

  const assignedTo = Array.isArray(row.task_assignees)
    ? row.task_assignees
        .map((entry) => (entry?.user ? serializeProfile(entry.user) : null))
        .filter(Boolean)
    : [];

  return {
    id: row.id,
    workspaceId: row.workspace_id,
    project: row.project
      ? {
          id: row.project.id,
          title: row.project.title || '',
          status: row.project.status || '',
        }
      : row.project_id
        ? { id: row.project_id, title: '', status: '' }
        : null,
    title: row.title,
    description: row.description,
    assignedTo,
    createdBy: row.created_by || null,
    priority: row.priority,
    status: row.status,
    startDate: formatDateOnly(row.start_date),
    dueDate: formatDateOnly(row.due_date),
    subtasks,
    subtaskStats: {
      total: totalSubtasks,
      completed: completedSubtasks,
      percentage: totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isUserAssigned(taskRow, userId) {
  return (taskRow.task_assignees || []).some((entry) => entry?.user?.id === userId);
}

async function verifyProjectInWorkspace(supabase, projectId, workspaceId) {
  const trimmed = typeof projectId === 'string' ? projectId.trim() : '';
  if (!isValidUuid(trimmed)) {
    return { valid: false, status: 400, message: 'Invalid project identifier.' };
  }

  const { data: project, error } = await supabase
    .from('projects')
    .select('id')
    .eq('id', trimmed)
    .eq('workspace_id', workspaceId)
    .maybeSingle();

  if (error) throw error;
  if (!project) {
    return { valid: false, status: 404, message: 'Project not found in the active workspace.' };
  }
  return { valid: true, project };
}

async function validateAssigneesInWorkspace(supabase, workspaceId, userIds) {
  if (!Array.isArray(userIds)) {
    return { valid: false, status: 400, message: 'assignedTo must be an array of user IDs.' };
  }
  const uniqueIds = [...new Set(userIds.filter(Boolean).map((id) => String(id).trim()))];

  for (const id of uniqueIds) {
    if (!isValidUuid(id)) {
      return { valid: false, status: 400, message: 'Invalid assignee identifier.' };
    }
  }

  if (uniqueIds.length === 0) return { valid: true, ids: [] };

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
      message: 'All assignees must be members of the active workspace.',
    };
  }

  return { valid: true, ids: uniqueIds };
}

async function syncTaskAssignees(supabase, taskId, desiredIds) {
  const { data: existingRows, error: fetchError } = await supabase
    .from('task_assignees')
    .select('user_id')
    .eq('task_id', taskId);

  if (fetchError) throw fetchError;

  const existingSet = new Set((existingRows || []).map((r) => r.user_id));
  const desiredSet = new Set(desiredIds);

  const toAdd = desiredIds.filter((id) => !existingSet.has(id));
  const toRemove = [...existingSet].filter((id) => !desiredSet.has(id));

  if (toAdd.length > 0) {
    const { error: insertError } = await supabase
      .from('task_assignees')
      .insert(toAdd.map((userId) => ({ task_id: taskId, user_id: userId })));
    if (insertError) throw insertError;
  }

  if (toRemove.length > 0) {
    const { error: deleteError } = await supabase
      .from('task_assignees')
      .delete()
      .eq('task_id', taskId)
      .in('user_id', toRemove);
    if (deleteError) throw deleteError;
  }
}

function sanitizeSubtasksInput(subtasks) {
  if (!Array.isArray(subtasks)) return [];
  const cleaned = [];
  for (const item of subtasks) {
    if (!item || typeof item.title !== 'string') continue;
    const title = item.title.trim();
    if (!title) continue;
    if (title.length > 120) {
      throw new Error('Subtask title must be at most 120 characters.');
    }
    cleaned.push({
      title,
      completed: Boolean(item.completed),
    });
  }
  return cleaned;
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
  if (sortKey === 'oldest') {
    return (a, b) => new Date(a.createdAt) - new Date(b.createdAt);
  }
  return (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
}

async function fetchTaskRow(supabase, workspaceId, taskId) {
  const { data, error } = await supabase
    .from('tasks')
    .select(TASK_SELECT)
    .eq('id', taskId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

async function queryTasksWithFilters(supabase, workspaceId, query, forcedAssigneeId = null) {
  const { project, status, priority, assignedTo, dueDate, search, sort = 'newest' } = query;

  let builder = supabase.from('tasks').select(TASK_SELECT).eq('workspace_id', workspaceId);

  if (project && project !== 'All') {
    if (!isValidUuid(project)) {
      const err = new Error('Invalid project filter identifier.');
      err.statusCode = 400;
      throw err;
    }
    builder = builder.eq('project_id', project);
  }

  if (status && status !== 'All') {
    if (!TASK_STATUSES.includes(status)) {
      const err = new Error('Invalid status filter.');
      err.statusCode = 400;
      throw err;
    }
    builder = builder.eq('status', status);
  }

  if (priority && priority !== 'All') {
    if (!TASK_PRIORITIES.includes(priority)) {
      const err = new Error('Invalid priority filter.');
      err.statusCode = 400;
      throw err;
    }
    builder = builder.eq('priority', priority);
  }

  if (assignedTo && assignedTo !== 'All' && !isValidUuid(assignedTo)) {
    const err = new Error('Invalid assignee filter identifier.');
    err.statusCode = 400;
    throw err;
  }

  if (dueDate) {
    let parsedDue;
    try {
      parsedDue = parseOptionalDate(dueDate, 'dueDate filter');
    } catch {
      const err = new Error('Invalid dueDate filter.');
      err.statusCode = 400;
      throw err;
    }
    if (parsedDue.value) {
      builder = builder.eq('due_date', parsedDue.value);
    }
  }

  const { data: rows, error } = await builder;
  if (error) throw error;

  let filtered = rows || [];

  const assigneeFilter = forcedAssigneeId || (assignedTo && assignedTo !== 'All' ? assignedTo : null);
  if (assigneeFilter) {
    filtered = filtered.filter((row) => isUserAssigned(row, assigneeFilter));
  }

  if (typeof search === 'string' && search.trim()) {
    const term = search.trim().toLowerCase();
    filtered = filtered.filter(
      (row) =>
        (row.title || '').toLowerCase().includes(term) ||
        (row.description || '').toLowerCase().includes(term)
    );
  }

  const tasks = filtered.map(serializeTask);
  tasks.sort(buildSortComparator(sort));
  return tasks;
}

export const listTasks = async (req, res, next) => {
  try {
    const tasks = await queryTasksWithFilters(req.supabase, req.workspace.id, req.query);
    return res.status(200).json({ status: 'success', tasks });
  } catch (error) {
    if (error.statusCode) res.status(error.statusCode);
    return next(error);
  }
};

export const listMyTasks = async (req, res, next) => {
  try {
    const tasks = await queryTasksWithFilters(
      req.supabase,
      req.workspace.id,
      req.query,
      req.profile.id
    );
    return res.status(200).json({ status: 'success', tasks });
  } catch (error) {
    if (error.statusCode) res.status(error.statusCode);
    return next(error);
  }
};

export const getTaskById = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    if (!isValidUuid(taskId)) {
      res.status(400);
      return next(new Error('Invalid task identifier.'));
    }

    const row = await fetchTaskRow(req.supabase, req.workspace.id, taskId);
    if (!row) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    return res.status(200).json({ status: 'success', task: serializeTask(row) });
  } catch (error) {
    return next(error);
  }
};

export const createTask = async (req, res, next) => {
  try {
    const {
      title,
      description = '',
      project,
      assignedTo = [],
      priority = 'Medium',
      status = 'To Do',
      startDate,
      dueDate,
      subtasks = [],
    } = req.body || {};

    if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 120) {
      res.status(400);
      return next(new Error('Task title must be between 2 and 120 characters.'));
    }

    if (typeof description !== 'string' || description.trim().length > 2000) {
      res.status(400);
      return next(new Error('Description must be at most 2000 characters.'));
    }

    if (!TASK_PRIORITIES.includes(priority)) {
      res.status(400);
      return next(new Error('Priority must be Low, Medium, or High.'));
    }

    if (!TASK_STATUSES.includes(status)) {
      res.status(400);
      return next(new Error('Status must be To Do, In Progress, In Review, or Completed.'));
    }

    const projectCheck = await verifyProjectInWorkspace(req.supabase, project, req.workspace.id);
    if (!projectCheck.valid) {
      res.status(projectCheck.status);
      return next(new Error(projectCheck.message));
    }

    const assigneeCheck = await validateAssigneesInWorkspace(
      req.supabase,
      req.workspace.id,
      assignedTo
    );
    if (!assigneeCheck.valid) {
      res.status(assigneeCheck.status);
      return next(new Error(assigneeCheck.message));
    }

    let parsedStart;
    let parsedDue;
    let cleanedSubtasks;
    try {
      parsedStart = parseOptionalDate(startDate, 'start date');
      parsedDue = parseOptionalDate(dueDate, 'due date');
      cleanedSubtasks = sanitizeSubtasksInput(subtasks);
    } catch (err) {
      res.status(400);
      return next(err);
    }

    if (parsedStart.value && parsedDue.value && parsedDue.value < parsedStart.value) {
      res.status(400);
      return next(new Error('Due date cannot be earlier than start date.'));
    }

    const { data: created, error: insertError } = await req.supabase
      .from('tasks')
      .insert({
        workspace_id: req.workspace.id,
        project_id: projectCheck.project.id,
        created_by: req.profile.id,
        title: title.trim(),
        description: description.trim(),
        priority,
        status,
        start_date: parsedStart.provided ? parsedStart.value : null,
        due_date: parsedDue.provided ? parsedDue.value : null,
      })
      .select('id')
      .single();

    if (insertError) return next(insertError);

    try {
      if (assigneeCheck.ids.length > 0) {
        await syncTaskAssignees(req.supabase, created.id, assigneeCheck.ids);
      }

      if (cleanedSubtasks.length > 0) {
        const { error: subtaskError } = await req.supabase
          .from('subtasks')
          .insert(
            cleanedSubtasks.map((st) => ({
              task_id: created.id,
              title: st.title,
              completed: st.completed,
            }))
          );
        if (subtaskError) throw subtaskError;
      }
    } catch (childErr) {
      await req.supabase.from('tasks').delete().eq('id', created.id);
      return next(childErr);
    }

    await notifyTaskAssigned({
      workspaceId: req.workspace.id,
      actorId: req.profile.id,
      actorName: req.profile.name,
      task: { id: created.id, title: title.trim(), project_id: projectCheck.project.id },
      recipientIds: assigneeCheck.ids,
    });

    const fullRow = await fetchTaskRow(req.supabase, req.workspace.id, created.id);
    return res.status(201).json({ status: 'success', task: serializeTask(fullRow) });
  } catch (error) {
    return next(error);
  }
};

export const updateTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    if (!isValidUuid(taskId)) {
      res.status(400);
      return next(new Error('Invalid task identifier.'));
    }

    const existing = await fetchTaskRow(req.supabase, req.workspace.id, taskId);
    if (!existing) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    const { title, description, project, assignedTo, priority, status, startDate, dueDate } =
      req.body || {};

    const updates = {};

    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 120) {
        res.status(400);
        return next(new Error('Task title must be between 2 and 120 characters.'));
      }
      updates.title = title.trim();
    }

    if (description !== undefined) {
      if (typeof description !== 'string' || description.trim().length > 2000) {
        res.status(400);
        return next(new Error('Description must be at most 2000 characters.'));
      }
      updates.description = description.trim();
    }

    if (priority !== undefined) {
      if (!TASK_PRIORITIES.includes(priority)) {
        res.status(400);
        return next(new Error('Priority must be Low, Medium, or High.'));
      }
      updates.priority = priority;
    }

    if (status !== undefined) {
      if (!TASK_STATUSES.includes(status)) {
        res.status(400);
        return next(new Error('Status must be To Do, In Progress, In Review, or Completed.'));
      }
      updates.status = status;
    }

    if (project !== undefined) {
      const projectCheck = await verifyProjectInWorkspace(req.supabase, project, req.workspace.id);
      if (!projectCheck.valid) {
        res.status(projectCheck.status);
        return next(new Error(projectCheck.message));
      }
      updates.project_id = projectCheck.project.id;
    }

    let desiredAssigneeIds = null;
    if (assignedTo !== undefined) {
      const assigneeCheck = await validateAssigneesInWorkspace(
        req.supabase,
        req.workspace.id,
        assignedTo
      );
      if (!assigneeCheck.valid) {
        res.status(assigneeCheck.status);
        return next(new Error(assigneeCheck.message));
      }
      desiredAssigneeIds = assigneeCheck.ids;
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
    } catch (err) {
      res.status(400);
      return next(err);
    }

    if (nextStart && nextDue && nextDue < nextStart) {
      res.status(400);
      return next(new Error('Due date cannot be earlier than start date.'));
    }

    const previousStatus = existing.status;
    const previousAssigneeIds = new Set(
      (existing.task_assignees || []).map((entry) => entry?.user?.id).filter(Boolean)
    );

    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await req.supabase
        .from('tasks')
        .update(updates)
        .eq('id', taskId)
        .eq('workspace_id', req.workspace.id);
      if (updateError) return next(updateError);
    }

    if (desiredAssigneeIds !== null) {
      await syncTaskAssignees(req.supabase, taskId, desiredAssigneeIds);
    }

    const fullRow = await fetchTaskRow(req.supabase, req.workspace.id, taskId);
    const currentAssigneeIds = (fullRow.task_assignees || [])
      .map((entry) => entry?.user?.id)
      .filter(Boolean);
    const newlyAssigned = currentAssigneeIds.filter((id) => !previousAssigneeIds.has(id));

    if (newlyAssigned.length > 0) {
      await notifyTaskAssigned({
        workspaceId: req.workspace.id,
        actorId: req.profile.id,
        actorName: req.profile.name,
        task: fullRow,
        recipientIds: newlyAssigned,
      });
    }

    if (previousStatus !== fullRow.status) {
      await notifyTaskStatusChanged({
        workspaceId: req.workspace.id,
        actorId: req.profile.id,
        actorName: req.profile.name,
        task: fullRow,
        assigneeIds: currentAssigneeIds,
        previousStatus,
        nextStatus: fullRow.status,
      });
    }

    return res.status(200).json({ status: 'success', task: serializeTask(fullRow) });
  } catch (error) {
    return next(error);
  }
};

export const updateTaskStatus = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const { status } = req.body || {};

    if (!isValidUuid(taskId)) {
      res.status(400);
      return next(new Error('Invalid task identifier.'));
    }

    if (!TASK_STATUSES.includes(status)) {
      res.status(400);
      return next(new Error('Status must be To Do, In Progress, In Review, or Completed.'));
    }

    const existing = await fetchTaskRow(req.supabase, req.workspace.id, taskId);
    if (!existing) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    const isAdmin = req.membership.role === 'ADMIN';
    if (!isAdmin && !isUserAssigned(existing, req.profile.id)) {
      res.status(403);
      return next(new Error('You can only update the status of tasks assigned to you.'));
    }

    const previousStatus = existing.status;

    const { error: updateError } = await req.supabase
      .from('tasks')
      .update({ status })
      .eq('id', taskId)
      .eq('workspace_id', req.workspace.id);

    if (updateError) return next(updateError);

    const fullRow = await fetchTaskRow(req.supabase, req.workspace.id, taskId);
    const currentAssigneeIds = (fullRow.task_assignees || [])
      .map((entry) => entry?.user?.id)
      .filter(Boolean);

    await notifyTaskStatusChanged({
      workspaceId: req.workspace.id,
      actorId: req.profile.id,
      actorName: req.profile.name,
      task: fullRow,
      assigneeIds: currentAssigneeIds,
      previousStatus,
      nextStatus: status,
    });

    return res.status(200).json({ status: 'success', task: serializeTask(fullRow) });
  } catch (error) {
    return next(error);
  }
};

export const deleteTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    if (!isValidUuid(taskId)) {
      res.status(400);
      return next(new Error('Invalid task identifier.'));
    }

    // FK ON DELETE CASCADE removes task_assignees and subtasks
    const { data: deleted, error } = await req.supabase
      .from('tasks')
      .delete()
      .eq('id', taskId)
      .eq('workspace_id', req.workspace.id)
      .select('id')
      .maybeSingle();

    if (error) return next(error);

    if (!deleted) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    return res.status(200).json({ status: 'success', message: 'Task deleted successfully.' });
  } catch (error) {
    return next(error);
  }
};

export const addSubtask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const { title } = req.body || {};

    if (!isValidUuid(taskId)) {
      res.status(400);
      return next(new Error('Invalid task identifier.'));
    }

    if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 120) {
      res.status(400);
      return next(new Error('Subtask title must be between 1 and 120 characters.'));
    }

    const existing = await fetchTaskRow(req.supabase, req.workspace.id, taskId);
    if (!existing) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    const { error: insertError } = await req.supabase.from('subtasks').insert({
      task_id: taskId,
      title: title.trim(),
      completed: false,
    });

    if (insertError) return next(insertError);

    const fullRow = await fetchTaskRow(req.supabase, req.workspace.id, taskId);
    return res.status(201).json({ status: 'success', task: serializeTask(fullRow) });
  } catch (error) {
    return next(error);
  }
};

export const updateSubtask = async (req, res, next) => {
  try {
    const { taskId, subtaskId } = req.params;
    const { completed, title } = req.body || {};

    if (!isValidUuid(taskId) || !isValidUuid(subtaskId)) {
      res.status(400);
      return next(new Error('Invalid task or subtask identifier.'));
    }

    const existing = await fetchTaskRow(req.supabase, req.workspace.id, taskId);
    if (!existing) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    const isAdmin = req.membership.role === 'ADMIN';
    if (!isAdmin && !isUserAssigned(existing, req.profile.id)) {
      res.status(403);
      return next(new Error('You can only update subtasks on tasks assigned to you.'));
    }

    const subtask = (existing.subtasks || []).find((s) => s.id === subtaskId);
    if (!subtask) {
      res.status(404);
      return next(new Error('Subtask not found.'));
    }

    const updates = {};

    if (completed !== undefined) {
      updates.completed = Boolean(completed);
    }

    if (title !== undefined) {
      if (!isAdmin) {
        res.status(403);
        return next(new Error('Only workspace admins can rename subtasks.'));
      }
      if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 120) {
        res.status(400);
        return next(new Error('Subtask title must be between 1 and 120 characters.'));
      }
      updates.title = title.trim();
    }

    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await req.supabase
        .from('subtasks')
        .update(updates)
        .eq('id', subtaskId)
        .eq('task_id', taskId);
      if (updateError) return next(updateError);
    }

    const fullRow = await fetchTaskRow(req.supabase, req.workspace.id, taskId);
    return res.status(200).json({ status: 'success', task: serializeTask(fullRow) });
  } catch (error) {
    return next(error);
  }
};

export const deleteSubtask = async (req, res, next) => {
  try {
    const { taskId, subtaskId } = req.params;

    if (!isValidUuid(taskId) || !isValidUuid(subtaskId)) {
      res.status(400);
      return next(new Error('Invalid task or subtask identifier.'));
    }

    const existing = await fetchTaskRow(req.supabase, req.workspace.id, taskId);
    if (!existing) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    const { data: deleted, error } = await req.supabase
      .from('subtasks')
      .delete()
      .eq('id', subtaskId)
      .eq('task_id', taskId)
      .select('id')
      .maybeSingle();

    if (error) return next(error);

    if (!deleted) {
      res.status(404);
      return next(new Error('Subtask not found.'));
    }

    const fullRow = await fetchTaskRow(req.supabase, req.workspace.id, taskId);
    return res.status(200).json({ status: 'success', task: serializeTask(fullRow) });
  } catch (error) {
    return next(error);
  }
};
