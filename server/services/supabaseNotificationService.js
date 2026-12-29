import { getSupabaseAdminClient } from '../config/supabase.js';

function truncate(text, maxLength) {
  const str = String(text || '').trim();
  if (str.length <= maxLength) return str;
  return `${str.slice(0, maxLength - 3)}...`;
}

function uniqueRecipientIds(ids = [], excludeId = null) {
  const excluded = excludeId ? String(excludeId) : null;
  const seen = new Set();
  const result = [];
  for (const raw of ids) {
    if (!raw) continue;
    const id = String(raw);
    if (id === excluded || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

/**
 * Narrow, privileged server-side insert into public.notifications.
 * Migration 005 intentionally denies INSERT to authenticated users so clients
 * cannot forge notifications. All reads/updates/deletes remain user-scoped under RLS.
 *
 * Intentionally avoids chaining .select() so service_role needs ONLY column-level INSERT.
 */
export async function createNotificationSafe({
  workspaceId,
  recipientId,
  actorId = null,
  type,
  title,
  message = '',
  relatedTaskId = null,
  relatedProjectId = null,
  deadlineKey = null,
}) {
  try {
    const adminClient = getSupabaseAdminClient();
    const { error } = await adminClient.from('notifications').insert({
      workspace_id: workspaceId,
      recipient_id: recipientId,
      actor_id: actorId,
      type,
      title: truncate(title, 140),
      message: truncate(message, 300),
      related_task_id: relatedTaskId,
      related_project_id: relatedProjectId,
      deadline_key: deadlineKey ? truncate(deadlineKey, 200) : null,
    });

    if (error) {
      // Unique partial index violation on deadline_key is expected when deduplicating
      if (error.code === '23505' && deadlineKey) {
        return { inserted: false, duplicate: true };
      }
      console.error(
        `[SupabaseNotificationService] Insert failed (${error.code || 'unknown'}): ${error.message}`
      );
      return { inserted: false, errorCode: error.code || 'unknown' };
    }

    return { inserted: true };
  } catch (error) {
    console.error('[SupabaseNotificationService] Unexpected insert error:', error.message);
    return { inserted: false, errorCode: 'exception' };
  }
}

export async function notifyTaskAssigned({ workspaceId, actorId, actorName, task, recipientIds }) {
  const recipients = uniqueRecipientIds(recipientIds, actorId);
  if (recipients.length === 0) return;

  await Promise.all(
    recipients.map((recipientId) =>
      createNotificationSafe({
        workspaceId,
        recipientId,
        actorId,
        type: 'TASK_ASSIGNED',
        title: `Assigned: ${task.title}`,
        message: `${actorName || 'An admin'} assigned this task to you.`,
        relatedTaskId: task.id,
        relatedProjectId: task.project_id || task.project?.id || null,
      })
    )
  );
}

export async function notifyTaskStatusChanged({
  workspaceId,
  actorId,
  actorName,
  task,
  assigneeIds = [],
  previousStatus,
  nextStatus,
}) {
  if (!nextStatus || previousStatus === nextStatus) return;

  const isCompleted = nextStatus === 'Completed';
  const recipients = uniqueRecipientIds([...assigneeIds, task.created_by], actorId);
  if (recipients.length === 0) return;

  await Promise.all(
    recipients.map((recipientId) =>
      createNotificationSafe({
        workspaceId,
        recipientId,
        actorId,
        type: isCompleted ? 'TASK_COMPLETED' : 'TASK_STATUS_UPDATED',
        title: isCompleted ? `Completed: ${task.title}` : `Status updated: ${task.title}`,
        message: isCompleted
          ? `${actorName || 'A teammate'} marked this task completed.`
          : `${actorName || 'A teammate'} moved this task from ${previousStatus} to ${nextStatus}.`,
        relatedTaskId: task.id,
        relatedProjectId: task.project_id || task.project?.id || null,
      })
    )
  );
}

/**
 * Generates persistent TASK_DUE_SOON notifications for open tasks assigned
 * to the caller that are due within the next 48 hours (today .. today+2 days UTC).
 * Queries candidate tasks through the user-scoped req.supabase client under RLS.
 * Partial unique index idx_notifications_deadline_key_unique prevents duplicates.
 */
export async function syncApproachingDeadlineNotifications({ supabase, workspaceId, userId }) {
  const now = new Date();
  const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const windowEnd = new Date(startOfToday.getTime() + 2 * 24 * 60 * 60 * 1000);

  const todayStr = startOfToday.toISOString().slice(0, 10);
  const endStr = windowEnd.toISOString().slice(0, 10);

  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('id, title, due_date, project_id, status, task_assignees(user_id)')
    .eq('workspace_id', workspaceId)
    .neq('status', 'Completed')
    .gte('due_date', todayStr)
    .lte('due_date', endStr);

  if (error || !tasks || tasks.length === 0) return;

  const assignedToUser = tasks.filter((t) =>
    (t.task_assignees || []).some((entry) => entry?.user_id === userId)
  );

  if (assignedToUser.length === 0) return;

  await Promise.all(
    assignedToUser.map((task) => {
      const dueIso = String(task.due_date).slice(0, 10);
      const deadlineKey = `${task.id}:${dueIso}:${userId}`;
      return createNotificationSafe({
        workspaceId,
        recipientId: userId,
        actorId: null,
        type: 'TASK_DUE_SOON',
        title: `Due soon: ${task.title}`,
        message: `This task is due on ${dueIso}.`,
        relatedTaskId: task.id,
        relatedProjectId: task.project_id || null,
        deadlineKey,
      });
    })
  );
}
