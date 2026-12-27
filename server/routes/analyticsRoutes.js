import { Router } from 'express';
import { getDashboard, getReports } from '../controllers/analyticsController.js';
import { requireWorkspaceMember } from '../middleware/authMiddleware.js';

const router = Router({ mergeParams: true });

router.use(requireWorkspaceMember);

router.get('/dashboard', getDashboard);
router.get('/reports', getReports);

export default router;
