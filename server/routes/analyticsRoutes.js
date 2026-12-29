import { Router } from 'express';
import { getDashboard, getReports } from '../controllers/supabaseAnalyticsController.js';
import { requireSupabaseWorkspaceMember } from '../middleware/authMiddleware.js';

const router = Router({ mergeParams: true });

router.use(requireSupabaseWorkspaceMember);

router.get('/dashboard', getDashboard);
router.get('/reports', getReports);

export default router;
