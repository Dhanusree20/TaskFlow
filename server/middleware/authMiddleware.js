import User from '../models/User.js';
import WorkspaceMember from '../models/WorkspaceMember.js';
import { AUTH_COOKIE_NAME, verifyAccessToken } from '../utils/jwt.js';
import { isValidObjectId, isValidUuid } from '../utils/validators.js';
import { createUserClient, getSupabaseAuthClient } from '../config/supabase.js';

function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader) return cookies;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawValue = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }

  return cookies;
}

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  const cookies = parseCookies(req.headers.cookie);
  return cookies[AUTH_COOKIE_NAME] || null;
}

export const protect = async (req, res, next) => {
  try {
    const token = extractToken(req);

    if (!token) {
      res.status(401);
      throw new Error('Authentication required. Please sign in.');
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      res.status(401);
      throw new Error('Invalid or expired authentication token.');
    }

    if (!decoded?.sub || !isValidObjectId(decoded.sub)) {
      res.status(401);
      throw new Error('Invalid authentication token payload.');
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      res.status(401);
      throw new Error('Account associated with this token no longer exists.');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

export const requireWorkspaceMember = async (req, res, next) => {
  try {
    const { workspaceId } = req.params;

    if (!isValidObjectId(workspaceId)) {
      res.status(400);
      throw new Error('Invalid workspace identifier.');
    }

    const membership = await WorkspaceMember.findOne({
      workspace: workspaceId,
      user: req.user._id,
    }).populate('workspace');

    if (!membership || !membership.workspace) {
      // Uniform 403 prevents leaking whether another tenant's workspace exists
      res.status(403);
      throw new Error('Access denied for this workspace.');
    }

    req.workspace = membership.workspace;
    req.membership = membership;
    next();
  } catch (error) {
    next(error);
  }
};

export const requireWorkspaceRole = (...allowedRoles) => (req, res, next) => {
  if (!req.membership || !allowedRoles.includes(req.membership.role)) {
    res.status(403);
    return next(new Error('You do not have permission to perform this action in this workspace.'));
  }
  return next();
};

/**
 * Phase A preparation for Supabase Auth Bearer-token verification (Phase B cutover).
 * Verifies the caller's Supabase access token and attaches a user-scoped Supabase client
 * (req.supabase) so PostgreSQL RLS and column-level write guards enforce tenant isolation.
 * Existing MongoDB `protect` / `requireWorkspaceMember` remain active until Phase B.
 */
function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

export const protectSupabase = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401);
      throw new Error('Authentication required. Please sign in.');
    }

    const authClient = getSupabaseAuthClient();
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data?.user) {
      res.status(401);
      throw new Error('Invalid or expired authentication token.');
    }

    const userClient = createUserClient(token);
    const { data: profile, error: profileError } = await userClient
      .from('profiles')
      .select('id, name, email, avatar_color, created_at, updated_at')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileError) {
      return next(profileError);
    }
    if (!profile) {
      res.status(401);
      throw new Error('Account profile not found.');
    }

    req.accessToken = token;
    req.authUser = data.user;
    req.supabase = userClient;
    req.profile = profile;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const requireSupabaseWorkspaceMember = async (req, res, next) => {
  try {
    const { workspaceId } = req.params;
    if (!isValidUuid(workspaceId)) {
      res.status(400);
      throw new Error('Invalid workspace identifier.');
    }

    if (!req.supabase || !req.profile?.id) {
      res.status(401);
      throw new Error('Authentication required. Please sign in.');
    }

    const { data: membership, error } = await req.supabase
      .from('workspace_members')
      .select('id, workspace_id, user_id, role, invited_by, created_at, workspace:workspaces(id, name, slug, description, owner_id, is_personal, created_at)')
      .eq('workspace_id', workspaceId)
      .eq('user_id', req.profile.id)
      .maybeSingle();

    if (error) {
      return next(error);
    }
    if (!membership || !membership.workspace) {
      res.status(403);
      throw new Error('Access denied for this workspace.');
    }

    req.workspace = membership.workspace;
    req.membership = membership;
    return next();
  } catch (error) {
    return next(error);
  }
};
