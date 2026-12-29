import { isValidUuid } from '../utils/validators.js';
import { serializeProfile } from './supabaseAuthController.js';
import { syncApproachingDeadlineNotifications } from '../services/supabaseNotificationService.js';

const NOTIFICATION_SELECT = [
  'id',
  'workspace_id',
  'type',
  'title',
  'message',
  'is_read',
  'related_task_id',
  'related_project_id',
  'created_at',
  'actor:profiles!notifications_actor_id_fkey(id, name, email, avatar_color, created_at)',
].join(', ');

function serializeNotification(row) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    type: row.type,
    title: row.title,
    message: row.message,
    isRead: Boolean(row.is_read),
    actor: row.actor ? serializeProfile(row.actor) : null,
    relatedTaskId: row.related_task_id || null,
    relatedProjectId: row.related_project_id || null,
    createdAt: row.created_at,
  };
}

export const listNotifications = async (req, res, next) => {
  try {
    await syncApproachingDeadlineNotifications({
      supabase: req.supabase,
      workspaceId: req.workspace.id,
      userId: req.profile.id,
    });

    const parsedLimit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);

    const [listResult, countResult] = await Promise.all([
      req.supabase
        .from('notifications')
        .select(NOTIFICATION_SELECT)
        .eq('workspace_id', req.workspace.id)
        .eq('recipient_id', req.profile.id)
        .order('created_at', { ascending: false })
        .limit(parsedLimit),
      req.supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', req.workspace.id)
        .eq('recipient_id', req.profile.id)
        .eq('is_read', false),
    ]);

    if (listResult.error) return next(listResult.error);
    if (countResult.error) return next(countResult.error);

    return res.status(200).json({
      status: 'success',
      unreadCount: countResult.count || 0,
      notifications: (listResult.data || []).map(serializeNotification),
    });
  } catch (error) {
    return next(error);
  }
};

export const getUnreadNotificationCount = async (req, res, next) => {
  try {
    await syncApproachingDeadlineNotifications({
      supabase: req.supabase,
      workspaceId: req.workspace.id,
      userId: req.profile.id,
    });

    const { count, error } = await req.supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('workspace_id', req.workspace.id)
      .eq('recipient_id', req.profile.id)
      .eq('is_read', false);

    if (error) return next(error);

    return res.status(200).json({
      status: 'success',
      unreadCount: count || 0,
    });
  } catch (error) {
    return next(error);
  }
};

export const markNotificationRead = async (req, res, next) => {
  try {
    const { notificationId } = req.params;
    if (!isValidUuid(notificationId)) {
      res.status(400);
      return next(new Error('Invalid notification identifier.'));
    }

    const { data: updated, error } = await req.supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)
      .eq('workspace_id', req.workspace.id)
      .eq('recipient_id', req.profile.id)
      .select(NOTIFICATION_SELECT)
      .maybeSingle();

    if (error) return next(error);

    if (!updated) {
      res.status(404);
      return next(new Error('Notification not found.'));
    }

    return res.status(200).json({
      status: 'success',
      notification: serializeNotification(updated),
    });
  } catch (error) {
    return next(error);
  }
};

export const markAllNotificationsRead = async (req, res, next) => {
  try {
    const { error } = await req.supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('workspace_id', req.workspace.id)
      .eq('recipient_id', req.profile.id)
      .eq('is_read', false);

    if (error) return next(error);

    return res.status(200).json({
      status: 'success',
      message: 'All notifications marked as read.',
      unreadCount: 0,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteNotification = async (req, res, next) => {
  try {
    const { notificationId } = req.params;
    if (!isValidUuid(notificationId)) {
      res.status(400);
      return next(new Error('Invalid notification identifier.'));
    }

    const { data: deleted, error } = await req.supabase
      .from('notifications')
      .delete()
      .eq('id', notificationId)
      .eq('workspace_id', req.workspace.id)
      .eq('recipient_id', req.profile.id)
      .select('id')
      .maybeSingle();

    if (error) return next(error);

    if (!deleted) {
      res.status(404);
      return next(new Error('Notification not found.'));
    }

    return res.status(200).json({
      status: 'success',
      message: 'Notification deleted.',
    });
  } catch (error) {
    return next(error);
  }
};
