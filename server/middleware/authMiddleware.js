import User from '../models/User.js';
import WorkspaceMember from '../models/WorkspaceMember.js';
import { AUTH_COOKIE_NAME, verifyAccessToken } from '../utils/jwt.js';
import { isValidObjectId } from '../utils/validators.js';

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
