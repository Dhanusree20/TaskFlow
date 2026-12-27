import Project, { PROJECT_PRIORITIES, PROJECT_STATUSES } from '../models/Project.js';
import Task from '../models/Task.js';
import WorkspaceMember from '../models/WorkspaceMember.js';
import { isValidObjectId } from '../utils/validators.js';

const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1 };

function formatDateOnly(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function parseOptionalDate(value, fieldLabel) {
  if (value === undefined) return { provided: false, value: undefined };
  if (value === null || value === '') return { provided: true, value: null };
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid ${fieldLabel}.`);
  }
  return { provided: true, value: parsed };
}

/**
 * Calculate live project progress from associated MongoDB Task documents.
 */
async function calculateProjectProgress(projectId, workspaceId) {
  const [total, completed] = await Promise.all([
    Task.countDocuments({ project: projectId, workspace: workspaceId }),
    Task.countDocuments({ project: projectId, workspace: workspaceId, status: 'Completed' }),
  ]);

  return {
    progress: total > 0 ? Math.round((completed / total) * 100) : 0,
    taskStats: {
      total,
      completed,
    },
  };
}

async function serializeProject(projectDoc) {
  const { progress, taskStats } = await calculateProjectProgress(
    projectDoc._id,
    projectDoc.workspace
  );

  return {
    id: projectDoc._id.toString(),
    workspaceId: projectDoc.workspace.toString(),
    title: projectDoc.title,
    description: projectDoc.description,
    priority: projectDoc.priority,
    status: projectDoc.status,
    startDate: formatDateOnly(projectDoc.startDate),
    dueDate: formatDateOnly(projectDoc.dueDate),
    progress,
    taskStats,
    manager: projectDoc.manager?.toSafeObject ? projectDoc.manager.toSafeObject() : null,
    members: Array.isArray(projectDoc.members)
      ? projectDoc.members.map((m) => (m?.toSafeObject ? m.toSafeObject() : null)).filter(Boolean)
      : [],
    createdBy: projectDoc.createdBy ? projectDoc.createdBy.toString() : null,
    createdAt: projectDoc.createdAt,
    updatedAt: projectDoc.updatedAt,
  };
}

async function validateWorkspaceUsers(workspaceId, userIds) {
  const uniqueIds = [...new Set(userIds.filter(Boolean).map((id) => id.toString()))];

  for (const id of uniqueIds) {
    if (!isValidObjectId(id)) {
      return { valid: false, status: 400, message: 'Invalid user identifier in project team.' };
    }
  }

  if (uniqueIds.length === 0) {
    return { valid: true, ids: [] };
  }

  const memberships = await WorkspaceMember.find({
    workspace: workspaceId,
    user: { $in: uniqueIds },
  }).select('user');

  const allowedSet = new Set(memberships.map((m) => m.user.toString()));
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

function populateProject(query) {
  return query
    .populate('manager', 'name email avatarColor createdAt')
    .populate('members', 'name email avatarColor createdAt');
}

export const listProjects = async (req, res, next) => {
  try {
    const { search, status, priority, sort = 'newest' } = req.query;
    const filter = { workspace: req.workspace._id };

    if (status && status !== 'All') {
      if (!PROJECT_STATUSES.includes(status)) {
        res.status(400);
        return next(new Error('Invalid status filter.'));
      }
      filter.status = status;
    }

    if (priority && priority !== 'All') {
      if (!PROJECT_PRIORITIES.includes(priority)) {
        res.status(400);
        return next(new Error('Invalid priority filter.'));
      }
      filter.priority = priority;
    }

    if (typeof search === 'string' && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ title: regex }, { description: regex }];
    }

    const docs = await populateProject(Project.find(filter));
    const projects = await Promise.all(docs.map((doc) => serializeProject(doc)));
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

    if (!isValidObjectId(projectId)) {
      res.status(400);
      return next(new Error('Invalid project identifier.'));
    }

    const project = await populateProject(
      Project.findOne({ _id: projectId, workspace: req.workspace._id })
    );

    if (!project) {
      res.status(404);
      return next(new Error('Project not found in this workspace.'));
    }

    return res.status(200).json({
      status: 'success',
      project: await serializeProject(project),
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

    const managerId = manager || req.user._id.toString();
    const memberInput = Array.isArray(members) ? members : [];
    const teamCheck = await validateWorkspaceUsers(req.workspace._id, [managerId, ...memberInput]);

    if (!teamCheck.valid) {
      res.status(teamCheck.status);
      return next(new Error(teamCheck.message));
    }

    const project = await Project.create({
      workspace: req.workspace._id,
      title: title.trim(),
      description: description.trim(),
      manager: managerId,
      members: teamCheck.ids,
      priority,
      status,
      startDate: parsedStart.provided ? parsedStart.value : null,
      dueDate: parsedDue.provided ? parsedDue.value : null,
      createdBy: req.user._id,
    });

    const populated = await populateProject(Project.findById(project._id));

    return res.status(201).json({
      status: 'success',
      project: await serializeProject(populated),
    });
  } catch (error) {
    return next(error);
  }
};

export const updateProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    if (!isValidObjectId(projectId)) {
      res.status(400);
      return next(new Error('Invalid project identifier.'));
    }

    const project = await Project.findOne({ _id: projectId, workspace: req.workspace._id });
    if (!project) {
      res.status(404);
      return next(new Error('Project not found in this workspace.'));
    }

    const { title, description, manager, members, priority, status, startDate, dueDate } =
      req.body || {};

    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 120) {
        res.status(400);
        return next(new Error('Project title must be between 2 and 120 characters.'));
      }
      project.title = title.trim();
    }

    if (description !== undefined) {
      if (typeof description !== 'string' || description.trim().length > 1000) {
        res.status(400);
        return next(new Error('Description must be at most 1000 characters.'));
      }
      project.description = description.trim();
    }

    if (priority !== undefined) {
      if (!PROJECT_PRIORITIES.includes(priority)) {
        res.status(400);
        return next(new Error('Priority must be Low, Medium, or High.'));
      }
      project.priority = priority;
    }

    if (status !== undefined) {
      if (!PROJECT_STATUSES.includes(status)) {
        res.status(400);
        return next(new Error('Status must be Planning, Active, At Risk, or Completed.'));
      }
      project.status = status;
    }

    let nextStart = project.startDate;
    let nextDue = project.dueDate;
    try {
      const parsedStart = parseOptionalDate(startDate, 'start date');
      const parsedDue = parseOptionalDate(dueDate, 'due date');
      if (parsedStart.provided) nextStart = parsedStart.value;
      if (parsedDue.provided) nextDue = parsedDue.value;
    } catch (dateError) {
      res.status(400);
      return next(dateError);
    }

    if (nextStart && nextDue && nextDue < nextStart) {
      res.status(400);
      return next(new Error('Due date cannot be earlier than start date.'));
    }

    project.startDate = nextStart;
    project.dueDate = nextDue;

    if (manager !== undefined || members !== undefined) {
      const nextManager = manager !== undefined ? manager : project.manager.toString();
      const nextMembers =
        members !== undefined
          ? Array.isArray(members)
            ? members
            : []
          : project.members.map((m) => m.toString());

      const teamCheck = await validateWorkspaceUsers(req.workspace._id, [
        nextManager,
        ...nextMembers,
      ]);

      if (!teamCheck.valid) {
        res.status(teamCheck.status);
        return next(new Error(teamCheck.message));
      }

      project.manager = nextManager;
      project.members = teamCheck.ids;
    }

    await project.save();
    const populated = await populateProject(Project.findById(project._id));

    return res.status(200).json({
      status: 'success',
      project: await serializeProject(populated),
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    if (!isValidObjectId(projectId)) {
      res.status(400);
      return next(new Error('Invalid project identifier.'));
    }

    const deleted = await Project.findOneAndDelete({
      _id: projectId,
      workspace: req.workspace._id,
    });

    if (!deleted) {
      res.status(404);
      return next(new Error('Project not found in this workspace.'));
    }

    await Task.deleteMany({ project: projectId, workspace: req.workspace._id });

    return res.status(200).json({
      status: 'success',
      message: 'Project deleted successfully.',
    });
  } catch (error) {
    return next(error);
  }
};
