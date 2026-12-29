import { Router } from 'express';
import {
  changePassword,
  getMe,
  logout,
  updateProfile,
} from '../controllers/supabaseAuthController.js';
import { protectSupabase } from '../middleware/authMiddleware.js';

const router = Router();

// Active authentication flow uses Supabase Auth + Bearer token verification.
// Legacy MongoDB authController.js remains intact on disk as fallback.
router.post('/signup', (_req, res) => {
  res.status(410).json({
    status: 'error',
    message: 'Signup is handled directly via Supabase Auth.',
  });
});

router.post('/login', (_req, res) => {
  res.status(410).json({
    status: 'error',
    message: 'Login is handled directly via Supabase Auth.',
  });
});

router.post('/logout', logout);
router.get('/me', protectSupabase, getMe);
router.patch('/profile', protectSupabase, updateProfile);
router.patch('/password', protectSupabase, changePassword);

export default router;
