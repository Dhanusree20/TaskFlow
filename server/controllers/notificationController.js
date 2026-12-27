import Notification from '../models/Notification.js';
import { syncApproachingDeadlineNotifications } from '../services/notificationService.js';
import { isValidObjectId } from '../utils/validators.js';

function serializeNotification(doc) {
  return {
    id: doc._id.toString(),
    workspaceId: doc.workspace.toString(),
    type: doc.type,
    title: doc.title,
    message: doc.message,
    isRead: Boolean(doc.isRead),
    actor: doc.actor?.toSafeObject ? doc.actor.toSafeObject() : null,
    relatedTaskId: doc.relatedTask ? doc.relatedTask.toString() : null,
    relatedProjectId: doc.relatedProject ? doc.relatedProject.toString() : null,
    createdAt: doc.createdAt,
  };
}

export const listNotifications = async (req, res, next) => {
  try {
    await syncApproachingDeadlineNotifications({
      workspaceId: req.workspace._id,
      userId: req.user._id,
    });

    const parsedLimit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);

    const [docs, unreadCount] = await Promise.all([
      Notification.find({
        workspace: req.workspace._id,
        recipient: req.user._id,
      })
        .populate('actor', 'name email avatarColor createdAt')
        .sort({ createdAt: -1 })
        .limit(parsedLimit),
      Notification.countDocuments({
        workspace: req.workspace._id,
        recipient: req.user._id,
        isRead: false,
      }),
    ]);

    return res.status(200).json({
      status: 'success',
      unreadCount,
      notifications: docs.map(serializeNotification),
    });
  } catch (error) {
    return next(error);
  }
};

export const getUnreadNotificationCount = async (req, res, next) => {
  try {
    await syncApproachingDeadlineNotifications({
      workspaceId: req.workspace._id,
      userId: req.user._id,
    });

    const unreadCount = await Notification.countDocuments({
      workspace: req.workspace._id,
      recipient: req.user._id,
      isRead: false,
    });

    return res.status(200).json({
      status: 'success',
      unreadCount,
    });
  } catch (error) {
    return next(error);
  }
};

export const markNotificationRead = async (req, res, next) => {
  try {
    const { notificationId } = req.params;
    if (!isValidObjectId(notificationId)) {
      res.status(400);
      return next(new Error('Invalid notification identifier.'));
    }

    const updated = await Notification.findOneAndUpdate(
      {
        _id: notificationId,
        workspace: req.workspace._id,
        recipient: req.user._id,
      },
      { $set: { isRead: true } },
      { new: true }
    ).populate('actor', 'name email avatarColor createdAt');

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
    await Notification.updateMany(
      {
        workspace: req.workspace._id,
        recipient: req.user._id,
        isRead: false,
      },
      { $set: { isRead: true } }
    );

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
    if (!isValidObjectId(notificationId)) {
      res.status(400);
      return next(new Error('Invalid notification identifier.'));
    }

    const deleted = await Notification.findOneAndDelete({
      _id: notificationId,
      workspace: req.workspace._id,
      recipient: req.user._id,
    });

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
