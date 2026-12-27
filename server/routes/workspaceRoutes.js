import { Router } from 'express';
import {
  createWorkspace,
  getWorkspaceById,
  inviteUserToWorkspace,
  listMyWorkspaces,
  listWorkspaceMembers,
  removeMemberFromWorkspace,
  updateMemberRole,
  updateWorkspace,
} from '../controllers/workspaceController.js';
import {
  protect,
  requireWorkspaceMember,
  requireWorkspaceRole,
} from '../middleware/authMiddleware.js';
import projectRoutes from './projectRoutes.js';
import taskRoutes from './taskRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import analyticsRoutes from './analyticsRoutes.js';

const router = Router();

// Every workspace endpoint requires authentication
router.use(protect);

router.get('/', listMyWorkspaces);
router.post('/', createWorkspace);

// Tenant-isolated routes (membership verified server-side on every call)
router.get('/:workspaceId', requireWorkspaceMember, getWorkspaceById);
router.patch(
  '/:workspaceId',
  requireWorkspaceMember,
  requireWorkspaceRole('ADMIN'),
  updateWorkspace
);

// Team / membership management
router.get('/:workspaceId/members', requireWorkspaceMember, listWorkspaceMembers);
router.post(
  '/:workspaceId/invite',
  requireWorkspaceMember,
  requireWorkspaceRole('ADMIN'),
  inviteUserToWorkspace
);
router.patch(
  '/:workspaceId/members/:memberId/role',
  requireWorkspaceMember,
  requireWorkspaceRole('ADMIN'),
  updateMemberRole
);
router.delete(
  '/:workspaceId/members/:memberId',
  requireWorkspaceMember,
  requireWorkspaceRole('ADMIN'),
  removeMemberFromWorkspace
);

// Scoped modules
router.use('/:workspaceId/projects', projectRoutes);
router.use('/:workspaceId/tasks', taskRoutes);
router.use('/:workspaceId/notifications', notificationRoutes);
router.use('/:workspaceId', analyticsRoutes);

export default router;
