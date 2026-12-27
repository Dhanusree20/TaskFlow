import Notification from '../models/Notification.js';
import Task from '../models/Task.js';

function uniqueRecipientIds(ids = [], excludeId = null) {
  const excluded = excludeId ? excludeId.toString() : null;
  const seen = new Set();
  const result = [];
  for (const raw of ids) {
    if (!raw) continue;
    const id = raw._id ? raw._id.toString() : raw.toString();
    if (id === excluded || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

export async function createNotificationSafe(payload) {
  try {
    return await Notification.create(payload);
  } catch (error) {
    // Ignore duplicate deadline notification keys safely
    if (error?.code === 11000 && payload.deadlineKey) {
      return null;
    }
    console.error('[NotificationService] Failed to create notification:', error.message);
    return null;
  }
}

export async function notifyTaskAssigned({ workspaceId, actorId, actorName, task, recipientIds }) {
  const recipients = uniqueRecipientIds(recipientIds, actorId);
  if (recipients.length === 0) return;

  await Promise.all(
    recipients.map((recipientId) =>
      createNotificationSafe({
        workspace: workspaceId,
        recipient: recipientId,
        actor: actorId,
        type: 'TASK_ASSIGNED',
        title: `Assigned: ${task.title}`,
        message: `${actorName || 'An admin'} assigned this task to you.`,
        relatedTask: task._id,
        relatedProject: task.project?._id || task.project || null,
      })
    )
  );
}

export async function notifyTaskStatusChanged({
  workspaceId,
  actorId,
  actorName,
  task,
  previousStatus,
  nextStatus,
}) {
  if (!nextStatus || previousStatus === nextStatus) return;

  const isCompleted = nextStatus === 'Completed';
  const recipients = uniqueRecipientIds(
    [...(task.assignedTo || []), task.createdBy],
    actorId
  );
  if (recipients.length === 0) return;

  await Promise.all(
    recipients.map((recipientId) =>
      createNotificationSafe({
        workspace: workspaceId,
        recipient: recipientId,
        actor: actorId,
        type: isCompleted ? 'TASK_COMPLETED' : 'TASK_STATUS_UPDATED',
        title: isCompleted ? `Completed: ${task.title}` : `Status updated: ${task.title}`,
        message: isCompleted
          ? `${actorName || 'A teammate'} marked this task completed.`
          : `${actorName || 'A teammate'} moved this task from ${previousStatus} to ${nextStatus}.`,
        relatedTask: task._id,
        relatedProject: task.project?._id || task.project || null,
      })
    )
  );
}

/**
 * Generates persistent TASK_DUE_SOON notifications for open tasks assigned
 * to the caller that are due within the next 48 hours.
 * Unique sparse deadlineKey prevents duplicate notifications for the same due date.
 */
export async function syncApproachingDeadlineNotifications({ workspaceId, userId }) {
  const now = new Date();
  const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const windowEnd = new Date(startOfToday.getTime() + 48 * 60 * 60 * 1000 + 86399999);

  const upcomingTasks = await Task.find({
    workspace: workspaceId,
    assignedTo: userId,
    status: { $ne: 'Completed' },
    dueDate: { $gte: startOfToday, $lte: windowEnd },
  }).select('_id title dueDate project');

  if (upcomingTasks.length === 0) return;

  await Promise.all(
    upcomingTasks.map((task) => {
      const dueIso = task.dueDate.toISOString().slice(0, 10);
      const deadlineKey = `${task._id.toString()}:${dueIso}:${userId.toString()}`;
      return createNotificationSafe({
        workspace: workspaceId,
        recipient: userId,
        actor: null,
        type: 'TASK_DUE_SOON',
        title: `Due soon: ${task.title}`,
        message: `This task is due on ${dueIso}.`,
        relatedTask: task._id,
        relatedProject: task.project || null,
        deadlineKey,
      });
    })
  );
}
