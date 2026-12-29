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
} from '../controllers/supabaseWorkspaceController.js';
import {
  protectSupabase,
  requireSupabaseWorkspaceMember,
  requireWorkspaceRole,
} from '../middleware/authMiddleware.js';
import projectRoutes from './projectRoutes.js';
import taskRoutes from './taskRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import analyticsRoutes from './analyticsRoutes.js';

const router = Router();

// Phase B: Workspace & team endpoints migrated to Supabase Auth + RLS
router.get('/', protectSupabase, listMyWorkspaces);
router.post('/', protectSupabase, createWorkspace);

router.get('/:workspaceId', protectSupabase, requireSupabaseWorkspaceMember, getWorkspaceById);
router.patch(
  '/:workspaceId',
  protectSupabase,
  requireSupabaseWorkspaceMember,
  requireWorkspaceRole('ADMIN'),
  updateWorkspace
);

router.get(
  '/:workspaceId/members',
  protectSupabase,
  requireSupabaseWorkspaceMember,
  listWorkspaceMembers
);
router.post(
  '/:workspaceId/invite',
  protectSupabase,
  requireSupabaseWorkspaceMember,
  requireWorkspaceRole('ADMIN'),
  inviteUserToWorkspace
);
router.patch(
  '/:workspaceId/members/:memberId/role',
  protectSupabase,
  requireSupabaseWorkspaceMember,
  requireWorkspaceRole('ADMIN'),
  updateMemberRole
);
router.delete(
  '/:workspaceId/members/:memberId',
  protectSupabase,
  requireSupabaseWorkspaceMember,
  requireWorkspaceRole('ADMIN'),
  removeMemberFromWorkspace
);

// Phase C: Projects, Tasks & Subtasks migrated to Supabase Auth + RLS
router.use('/:workspaceId/projects', protectSupabase, projectRoutes);
router.use('/:workspaceId/tasks', protectSupabase, taskRoutes);

// Phase D: Notifications, Dashboard & Reports migrated to Supabase Auth + RLS
router.use('/:workspaceId/notifications', protectSupabase, notificationRoutes);
router.use('/:workspaceId', protectSupabase, analyticsRoutes);

export default router;
