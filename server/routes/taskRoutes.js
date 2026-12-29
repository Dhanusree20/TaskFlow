import { Router } from 'express';
import {
  addSubtask,
  createTask,
  deleteSubtask,
  deleteTask,
  getTaskById,
  listMyTasks,
  listTasks,
  updateSubtask,
  updateTask,
  updateTaskStatus,
} from '../controllers/supabaseTaskController.js';
import {
  requireSupabaseWorkspaceMember,
  requireWorkspaceRole,
} from '../middleware/authMiddleware.js';

const router = Router({ mergeParams: true });

// Every task endpoint verifies live workspace membership server-side via Supabase RLS
router.use(requireSupabaseWorkspaceMember);

// Static route MUST precede /:taskId
router.get('/mine', listMyTasks);

router.get('/', listTasks);
router.get('/:taskId', getTaskById);

// ADMIN only: create, full edit, delete tasks
router.post('/', requireWorkspaceRole('ADMIN'), createTask);
router.put('/:taskId', requireWorkspaceRole('ADMIN'), updateTask);
router.patch('/:taskId', requireWorkspaceRole('ADMIN'), updateTask);
router.delete('/:taskId', requireWorkspaceRole('ADMIN'), deleteTask);

// Status update: ADMIN for any workspace task; USER only for assigned tasks (checked in controller)
router.patch('/:taskId/status', updateTaskStatus);

// Subtasks
router.post('/:taskId/subtasks', requireWorkspaceRole('ADMIN'), addSubtask);
router.patch('/:taskId/subtasks/:subtaskId', updateSubtask);
router.delete('/:taskId/subtasks/:subtaskId', requireWorkspaceRole('ADMIN'), deleteSubtask);

export default router;
