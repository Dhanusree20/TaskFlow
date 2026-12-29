import { createClient } from '@supabase/supabase-js';
import { getSupabaseAdminClient } from '../config/supabase.js';

const ALLOWED_AVATAR_COLORS = new Set([
  'bg-indigo-600',
  'bg-violet-600',
  'bg-sky-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-rose-600',
]);

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function serializeProfile(profile) {
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    initials: getInitials(profile.name),
    avatarColor: profile.avatar_color,
    createdAt: profile.created_at,
  };
}

export function serializeWorkspace(workspace, role) {
  return {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
    description: workspace.description,
    isPersonal: Boolean(workspace.is_personal),
    ownerId: workspace.owner_id,
    role,
    createdAt: workspace.created_at,
  };
}

async function getUserWorkspaces(supabase, userId) {
  const { data, error } = await supabase
    .from('workspace_members')
    .select(
      'role, created_at, workspace:workspaces(id, name, slug, description, owner_id, is_personal, created_at)'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) throw error;

  return (data || [])
    .filter((entry) => Boolean(entry.workspace))
    .map((entry) => serializeWorkspace(entry.workspace, entry.role));
}

export const getMe = async (req, res, next) => {
  try {
    const workspaces = await getUserWorkspaces(req.supabase, req.profile.id);

    return res.status(200).json({
      status: 'success',
      user: serializeProfile(req.profile),
      workspaces,
    });
  } catch (error) {
    return next(error);
  }
};

export const logout = (req, res) => {
  // Clear legacy Phase 3 cookie if present; active Supabase sessions are revoked client-side.
  res.clearCookie('taskflow_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });

  return res.status(200).json({
    status: 'success',
    message: 'Logged out successfully.',
  });
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, avatarColor } = req.body || {};
    const updates = {};

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
        res.status(400);
        return next(new Error('Name must be between 2 and 80 characters.'));
      }
      updates.name = name.trim();
    }

    if (avatarColor !== undefined) {
      if (!ALLOWED_AVATAR_COLORS.has(avatarColor)) {
        res.status(400);
        return next(new Error('Invalid avatar color selection.'));
      }
      updates.avatar_color = avatarColor;
    }

    if (Object.keys(updates).length === 0) {
      res.status(400);
      return next(new Error('No valid profile fields provided for update.'));
    }

    // Runs through user-scoped client so RLS and column-level grants/triggers enforce
    const { data: updated, error } = await req.supabase
      .from('profiles')
      .update(updates)
      .eq('id', req.profile.id)
      .select('id, name, email, avatar_color, created_at, updated_at')
      .single();

    if (error) return next(error);

    return res.status(200).json({
      status: 'success',
      message: 'Profile updated successfully.',
      user: serializeProfile(updated),
    });
  } catch (error) {
    return next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
      res.status(400);
      return next(new Error('Current password is required.'));
    }

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400);
      return next(new Error('New password must be at least 8 characters long.'));
    }

    if (newPassword.length > 128) {
      res.status(400);
      return next(new Error('New password must be at most 128 characters long.'));
    }

    if (currentPassword === newPassword) {
      res.status(400);
      return next(new Error('New password must be different from your current password.'));
    }

    const url = process.env.SUPABASE_URL?.trim();
    const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
    if (!url || !anonKey) {
      res.status(500);
      return next(new Error('Supabase authentication configuration is missing.'));
    }

    // Verify current password using an isolated non-persistent anon client
    const verifier = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    const { error: verifyError } = await verifier.auth.signInWithPassword({
      email: req.profile.email,
      password: currentPassword,
    });

    if (verifyError) {
      res.status(401);
      return next(new Error('Current password is incorrect.'));
    }

    // Update auth.users password using isolated server-only admin client
    const adminClient = getSupabaseAdminClient();
    const { error: updateError } = await adminClient.auth.admin.updateUserById(req.profile.id, {
      password: newPassword,
    });

    if (updateError) return next(updateError);

    return res.status(200).json({
      status: 'success',
      message: 'Password updated successfully.',
    });
  } catch (error) {
    return next(error);
  }
};
