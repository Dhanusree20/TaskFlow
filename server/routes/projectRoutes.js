import { Router } from 'express';
import {
  createProject,
  deleteProject,
  getProjectById,
  listProjects,
  updateProject,
} from '../controllers/supabaseProjectController.js';
import {
  requireSupabaseWorkspaceMember,
  requireWorkspaceRole,
} from '../middleware/authMiddleware.js';

const router = Router({ mergeParams: true });

// All project endpoints verify live workspace membership server-side via Supabase RLS
router.use(requireSupabaseWorkspaceMember);

router.get('/', listProjects);
router.get('/:projectId', getProjectById);

// Only workspace ADMINs can create, update, or delete projects
router.post('/', requireWorkspaceRole('ADMIN'), createProject);
router.put('/:projectId', requireWorkspaceRole('ADMIN'), updateProject);
router.patch('/:projectId', requireWorkspaceRole('ADMIN'), updateProject);
router.delete('/:projectId', requireWorkspaceRole('ADMIN'), deleteProject);

export default router;
