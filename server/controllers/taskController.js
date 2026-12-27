import Task, { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import Project from '../models/Project.js';
import WorkspaceMember from '../models/WorkspaceMember.js';
import { isValidObjectId } from '../utils/validators.js';
import {
  notifyTaskAssigned,
  notifyTaskStatusChanged,
} from '../services/notificationService.js';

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

function serializeSubtask(subtask) {
  return {
    id: subtask._id.toString(),
    title: subtask.title,
    completed: Boolean(subtask.completed),
    createdAt: subtask.createdAt,
  };
}

function serializeTask(taskDoc) {
  const subtasks = Array.isArray(taskDoc.subtasks)
    ? taskDoc.subtasks.map(serializeSubtask)
    : [];
  const totalSubtasks = subtasks.length;
  const completedSubtasks = subtasks.filter((s) => s.completed).length;

  return {
    id: taskDoc._id.toString(),
    workspaceId: taskDoc.workspace.toString(),
    project:
      taskDoc.project && taskDoc.project._id
        ? {
            id: taskDoc.project._id.toString(),
            title: taskDoc.project.title,
            status: taskDoc.project.status,
          }
        : taskDoc.project
          ? { id: taskDoc.project.toString(), title: '', status: '' }
          : null,
    title: taskDoc.title,
    description: taskDoc.description,
    assignedTo: Array.isArray(taskDoc.assignedTo)
      ? taskDoc.assignedTo
          .map((u) => (u?.toSafeObject ? u.toSafeObject() : null))
          .filter(Boolean)
      : [],
    createdBy: taskDoc.createdBy ? taskDoc.createdBy.toString() : null,
    priority: taskDoc.priority,
    status: taskDoc.status,
    startDate: formatDateOnly(taskDoc.startDate),
    dueDate: formatDateOnly(taskDoc.dueDate),
    subtasks,
    subtaskStats: {
      total: totalSubtasks,
      completed: completedSubtasks,
      percentage:
        totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0,
    },
    createdAt: taskDoc.createdAt,
    updatedAt: taskDoc.updatedAt,
  };
}

function populateTask(query) {
  return query
    .populate('project', 'title status')
    .populate('assignedTo', 'name email avatarColor createdAt');
}

async function verifyProjectInWorkspace(projectId, workspaceId) {
  if (!isValidObjectId(projectId)) {
    return { valid: false, status: 400, message: 'Invalid project identifier.' };
  }
  const project = await Project.findOne({ _id: projectId, workspace: workspaceId }).select('_id');
  if (!project) {
    return { valid: false, status: 404, message: 'Project not found in the active workspace.' };
  }
  return { valid: true, project };
}

async function validateAssigneesInWorkspace(workspaceId, userIds) {
  if (!Array.isArray(userIds)) {
    return { valid: false, status: 400, message: 'assignedTo must be an array of user IDs.' };
  }
  const uniqueIds = [...new Set(userIds.filter(Boolean).map((id) => id.toString()))];

  for (const id of uniqueIds) {
    if (!isValidObjectId(id)) {
      return { valid: false, status: 400, message: 'Invalid assignee identifier.' };
    }
  }

  if (uniqueIds.length === 0) return { valid: true, ids: [] };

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
      message: 'All assignees must be members of the active workspace.',
    };
  }

  return { valid: true, ids: uniqueIds };
}

function isUserAssigned(task, userId) {
  return task.assignedTo.some((entry) => {
    const id = entry?._id ? entry._id.toString() : entry?.toString();
    return id === userId.toString();
  });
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

async function queryTasksWithFilters(baseFilter, query) {
  const { project, status, priority, assignedTo, dueDate, search, sort = 'newest' } = query;
  const filter = { ...baseFilter };

  if (project && project !== 'All') {
    if (!isValidObjectId(project)) {
      const err = new Error('Invalid project filter identifier.');
      err.statusCode = 400;
      throw err;
    }
    filter.project = project;
  }

  if (status && status !== 'All') {
    if (!TASK_STATUSES.includes(status)) {
      const err = new Error('Invalid status filter.');
      err.statusCode = 400;
      throw err;
    }
    filter.status = status;
  }

  if (priority && priority !== 'All') {
    if (!TASK_PRIORITIES.includes(priority)) {
      const err = new Error('Invalid priority filter.');
      err.statusCode = 400;
      throw err;
    }
    filter.priority = priority;
  }

  if (assignedTo && assignedTo !== 'All') {
    if (!isValidObjectId(assignedTo)) {
      const err = new Error('Invalid assignee filter identifier.');
      err.statusCode = 400;
      throw err;
    }
    filter.assignedTo = assignedTo;
  }

  if (dueDate) {
    const start = new Date(`${dueDate}T00:00:00.000Z`);
    if (Number.isNaN(start.getTime())) {
      const err = new Error('Invalid dueDate filter.');
      err.statusCode = 400;
      throw err;
    }
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    filter.dueDate = { $gte: start, $lt: end };
  }

  if (typeof search === 'string' && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ title: regex }, { description: regex }];
  }

  const docs = await populateTask(Task.find(filter));
  const tasks = docs.map(serializeTask);
  tasks.sort(buildSortComparator(sort));
  return tasks;
}

export const listTasks = async (req, res, next) => {
  try {
    const tasks = await queryTasksWithFilters({ workspace: req.workspace._id }, req.query);
    return res.status(200).json({ status: 'success', tasks });
  } catch (error) {
    if (error.statusCode) res.status(error.statusCode);
    return next(error);
  }
};

export const listMyTasks = async (req, res, next) => {
  try {
    const tasks = await queryTasksWithFilters(
      { workspace: req.workspace._id, assignedTo: req.user._id },
      req.query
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
    if (!isValidObjectId(taskId)) {
      res.status(400);
      return next(new Error('Invalid task identifier.'));
    }

    const task = await populateTask(Task.findOne({ _id: taskId, workspace: req.workspace._id }));
    if (!task) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    return res.status(200).json({ status: 'success', task: serializeTask(task) });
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

    const projectCheck = await verifyProjectInWorkspace(project, req.workspace._id);
    if (!projectCheck.valid) {
      res.status(projectCheck.status);
      return next(new Error(projectCheck.message));
    }

    const assigneeCheck = await validateAssigneesInWorkspace(req.workspace._id, assignedTo);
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

    const created = await Task.create({
      title: title.trim(),
      description: description.trim(),
      workspace: req.workspace._id,
      project: projectCheck.project._id,
      assignedTo: assigneeCheck.ids,
      createdBy: req.user._id,
      priority,
      status,
      startDate: parsedStart.provided ? parsedStart.value : null,
      dueDate: parsedDue.provided ? parsedDue.value : null,
      subtasks: cleanedSubtasks,
    });

    const populated = await populateTask(Task.findById(created._id));

    await notifyTaskAssigned({
      workspaceId: req.workspace._id,
      actorId: req.user._id,
      actorName: req.user.name,
      task: created,
      recipientIds: assigneeCheck.ids,
    });

    return res.status(201).json({ status: 'success', task: serializeTask(populated) });
  } catch (error) {
    return next(error);
  }
};

export const updateTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    if (!isValidObjectId(taskId)) {
      res.status(400);
      return next(new Error('Invalid task identifier.'));
    }

    const task = await Task.findOne({ _id: taskId, workspace: req.workspace._id });
    if (!task) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    const { title, description, project, assignedTo, priority, status, startDate, dueDate } =
      req.body || {};

    const previousStatus = task.status;
    const previousAssigneeIds = new Set(task.assignedTo.map((id) => id.toString()));

    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 120) {
        res.status(400);
        return next(new Error('Task title must be between 2 and 120 characters.'));
      }
      task.title = title.trim();
    }

    if (description !== undefined) {
      if (typeof description !== 'string' || description.trim().length > 2000) {
        res.status(400);
        return next(new Error('Description must be at most 2000 characters.'));
      }
      task.description = description.trim();
    }

    if (priority !== undefined) {
      if (!TASK_PRIORITIES.includes(priority)) {
        res.status(400);
        return next(new Error('Priority must be Low, Medium, or High.'));
      }
      task.priority = priority;
    }

    if (status !== undefined) {
      if (!TASK_STATUSES.includes(status)) {
        res.status(400);
        return next(new Error('Status must be To Do, In Progress, In Review, or Completed.'));
      }
      task.status = status;
    }

    if (project !== undefined) {
      const projectCheck = await verifyProjectInWorkspace(project, req.workspace._id);
      if (!projectCheck.valid) {
        res.status(projectCheck.status);
        return next(new Error(projectCheck.message));
      }
      task.project = projectCheck.project._id;
    }

    if (assignedTo !== undefined) {
      const assigneeCheck = await validateAssigneesInWorkspace(req.workspace._id, assignedTo);
      if (!assigneeCheck.valid) {
        res.status(assigneeCheck.status);
        return next(new Error(assigneeCheck.message));
      }
      task.assignedTo = assigneeCheck.ids;
    }

    let nextStart = task.startDate;
    let nextDue = task.dueDate;
    try {
      const parsedStart = parseOptionalDate(startDate, 'start date');
      const parsedDue = parseOptionalDate(dueDate, 'due date');
      if (parsedStart.provided) nextStart = parsedStart.value;
      if (parsedDue.provided) nextDue = parsedDue.value;
    } catch (err) {
      res.status(400);
      return next(err);
    }

    if (nextStart && nextDue && nextDue < nextStart) {
      res.status(400);
      return next(new Error('Due date cannot be earlier than start date.'));
    }

    task.startDate = nextStart;
    task.dueDate = nextDue;

    await task.save();

    const newlyAssigned = task.assignedTo
      .map((id) => id.toString())
      .filter((id) => !previousAssigneeIds.has(id));

    if (newlyAssigned.length > 0) {
      await notifyTaskAssigned({
        workspaceId: req.workspace._id,
        actorId: req.user._id,
        actorName: req.user.name,
        task,
        recipientIds: newlyAssigned,
      });
    }

    if (previousStatus !== task.status) {
      await notifyTaskStatusChanged({
        workspaceId: req.workspace._id,
        actorId: req.user._id,
        actorName: req.user.name,
        task,
        previousStatus,
        nextStatus: task.status,
      });
    }

    const populated = await populateTask(Task.findById(task._id));
    return res.status(200).json({ status: 'success', task: serializeTask(populated) });
  } catch (error) {
    return next(error);
  }
};

export const updateTaskStatus = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const { status } = req.body || {};

    if (!isValidObjectId(taskId)) {
      res.status(400);
      return next(new Error('Invalid task identifier.'));
    }

    if (!TASK_STATUSES.includes(status)) {
      res.status(400);
      return next(new Error('Status must be To Do, In Progress, In Review, or Completed.'));
    }

    const task = await Task.findOne({ _id: taskId, workspace: req.workspace._id });
    if (!task) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    const isAdmin = req.membership.role === 'ADMIN';
    if (!isAdmin && !isUserAssigned(task, req.user._id)) {
      res.status(403);
      return next(new Error('You can only update the status of tasks assigned to you.'));
    }

    const previousStatus = task.status;
    task.status = status;
    await task.save();

    await notifyTaskStatusChanged({
      workspaceId: req.workspace._id,
      actorId: req.user._id,
      actorName: req.user.name,
      task,
      previousStatus,
      nextStatus: status,
    });

    const populated = await populateTask(Task.findById(task._id));
    return res.status(200).json({ status: 'success', task: serializeTask(populated) });
  } catch (error) {
    return next(error);
  }
};

export const deleteTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    if (!isValidObjectId(taskId)) {
      res.status(400);
      return next(new Error('Invalid task identifier.'));
    }

    const deleted = await Task.findOneAndDelete({ _id: taskId, workspace: req.workspace._id });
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

    if (!isValidObjectId(taskId)) {
      res.status(400);
      return next(new Error('Invalid task identifier.'));
    }

    if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 120) {
      res.status(400);
      return next(new Error('Subtask title must be between 1 and 120 characters.'));
    }

    const task = await Task.findOne({ _id: taskId, workspace: req.workspace._id });
    if (!task) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    task.subtasks.push({ title: title.trim(), completed: false });
    await task.save();

    const populated = await populateTask(Task.findById(task._id));
    return res.status(201).json({ status: 'success', task: serializeTask(populated) });
  } catch (error) {
    return next(error);
  }
};

export const updateSubtask = async (req, res, next) => {
  try {
    const { taskId, subtaskId } = req.params;
    const { completed, title } = req.body || {};

    if (!isValidObjectId(taskId) || !isValidObjectId(subtaskId)) {
      res.status(400);
      return next(new Error('Invalid task or subtask identifier.'));
    }

    const task = await Task.findOne({ _id: taskId, workspace: req.workspace._id });
    if (!task) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    const isAdmin = req.membership.role === 'ADMIN';
    if (!isAdmin && !isUserAssigned(task, req.user._id)) {
      res.status(403);
      return next(new Error('You can only update subtasks on tasks assigned to you.'));
    }

    const subtask = task.subtasks.id(subtaskId);
    if (!subtask) {
      res.status(404);
      return next(new Error('Subtask not found.'));
    }

    if (completed !== undefined) {
      subtask.completed = Boolean(completed);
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
      subtask.title = title.trim();
    }

    await task.save();
    const populated = await populateTask(Task.findById(task._id));
    return res.status(200).json({ status: 'success', task: serializeTask(populated) });
  } catch (error) {
    return next(error);
  }
};

export const deleteSubtask = async (req, res, next) => {
  try {
    const { taskId, subtaskId } = req.params;

    if (!isValidObjectId(taskId) || !isValidObjectId(subtaskId)) {
      res.status(400);
      return next(new Error('Invalid task or subtask identifier.'));
    }

    const task = await Task.findOne({ _id: taskId, workspace: req.workspace._id });
    if (!task) {
      res.status(404);
      return next(new Error('Task not found in this workspace.'));
    }

    const subtask = task.subtasks.id(subtaskId);
    if (!subtask) {
      res.status(404);
      return next(new Error('Subtask not found.'));
    }

    subtask.deleteOne();
    await task.save();

    const populated = await populateTask(Task.findById(task._id));
    return res.status(200).json({ status: 'success', task: serializeTask(populated) });
  } catch (error) {
    return next(error);
  }
};
