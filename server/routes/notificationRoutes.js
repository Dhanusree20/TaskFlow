import { Router } from 'express';
import {
  deleteNotification,
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../controllers/supabaseNotificationController.js';
import { requireSupabaseWorkspaceMember } from '../middleware/authMiddleware.js';

const router = Router({ mergeParams: true });

router.use(requireSupabaseWorkspaceMember);

router.get('/unread-count', getUnreadNotificationCount);
router.patch('/read-all', markAllNotificationsRead);

router.get('/', listNotifications);
router.patch('/:notificationId/read', markNotificationRead);
router.delete('/:notificationId', deleteNotification);

export default router;
