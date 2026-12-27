import User from '../models/User.js';
import Workspace from '../models/Workspace.js';
import WorkspaceMember from '../models/WorkspaceMember.js';
import { setAuthCookie, clearAuthCookie, signAccessToken } from '../utils/jwt.js';
import {
  createWorkspaceSlug,
  normalizeEmail,
  validateLoginInput,
  validateSignupInput,
} from '../utils/validators.js';

const ALLOWED_AVATAR_COLORS = new Set([
  'bg-indigo-600',
  'bg-violet-600',
  'bg-sky-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-rose-600',
]);

async function getUserWorkspaces(userId) {
  const memberships = await WorkspaceMember.find({ user: userId })
    .populate('workspace')
    .sort({ createdAt: 1 });

  return memberships
    .filter((m) => Boolean(m.workspace))
    .map((m) => ({
      id: m.workspace._id.toString(),
      name: m.workspace.name,
      slug: m.workspace.slug,
      description: m.workspace.description,
      isPersonal: m.workspace.isPersonal,
      ownerId: m.workspace.owner ? m.workspace.owner.toString() : null,
      role: m.role,
      createdAt: m.workspace.createdAt,
    }));
}

export const signup = async (req, res, next) => {
  let createdUser = null;
  let createdWorkspace = null;

  try {
    const { name, email, password } = req.body || {};
    const errors = validateSignupInput({ name, email, password });

    if (errors.length > 0) {
      res.status(400);
      return next(new Error(errors[0]));
    }

    const normalizedEmail = normalizeEmail(email);
    const trimmedName = name.trim();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      res.status(409);
      return next(new Error('An account with this email already exists.'));
    }

    createdUser = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      password,
    });

    const firstName = trimmedName.split(/\s+/)[0] || 'My';
    const personalWorkspaceName = `${firstName}'s Workspace`;

    createdWorkspace = await Workspace.create({
      name: personalWorkspaceName,
      slug: createWorkspaceSlug(personalWorkspaceName),
      description: 'Personal workspace created automatically at signup.',
      owner: createdUser._id,
      isPersonal: true,
    });

    await WorkspaceMember.create({
      workspace: createdWorkspace._id,
      user: createdUser._id,
      role: 'ADMIN',
    });

    const token = signAccessToken(createdUser._id);
    setAuthCookie(res, token);

    const workspaces = await getUserWorkspaces(createdUser._id);

    return res.status(201).json({
      status: 'success',
      user: createdUser.toSafeObject(),
      workspaces,
    });
  } catch (error) {
    // Clean rollback if workspace/membership creation fails after user creation
    if (createdWorkspace) {
      await WorkspaceMember.deleteMany({ workspace: createdWorkspace._id }).catch(() => {});
      await Workspace.findByIdAndDelete(createdWorkspace._id).catch(() => {});
    }
    if (createdUser) {
      await User.findByIdAndDelete(createdUser._id).catch(() => {});
    }
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const errors = validateLoginInput({ email, password });

    if (errors.length > 0) {
      res.status(400);
      return next(new Error(errors[0]));
    }

    const normalizedEmail = normalizeEmail(email);
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      res.status(401);
      return next(new Error('Invalid email or password.'));
    }

    const token = signAccessToken(user._id);
    setAuthCookie(res, token);

    const workspaces = await getUserWorkspaces(user._id);

    return res.status(200).json({
      status: 'success',
      user: user.toSafeObject(),
      workspaces,
    });
  } catch (error) {
    return next(error);
  }
};

export const logout = (req, res) => {
  clearAuthCookie(res);
  res.status(200).json({
    status: 'success',
    message: 'Logged out successfully.',
  });
};

export const getMe = async (req, res, next) => {
  try {
    const workspaces = await getUserWorkspaces(req.user._id);

    return res.status(200).json({
      status: 'success',
      user: req.user.toSafeObject(),
      workspaces,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, avatarColor } = req.body || {};

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
        res.status(400);
        return next(new Error('Name must be between 2 and 80 characters.'));
      }
      req.user.name = name.trim();
    }

    if (avatarColor !== undefined) {
      if (!ALLOWED_AVATAR_COLORS.has(avatarColor)) {
        res.status(400);
        return next(new Error('Invalid avatar color selection.'));
      }
      req.user.avatarColor = avatarColor;
    }

    await req.user.save();

    return res.status(200).json({
      status: 'success',
      message: 'Profile updated successfully.',
      user: req.user.toSafeObject(),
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

    const userWithPassword = await User.findById(req.user._id).select('+password');
    if (!userWithPassword || !(await userWithPassword.comparePassword(currentPassword))) {
      res.status(401);
      return next(new Error('Current password is incorrect.'));
    }

    userWithPassword.password = newPassword;
    await userWithPassword.save();

    return res.status(200).json({
      status: 'success',
      message: 'Password updated successfully.',
    });
  } catch (error) {
    return next(error);
  }
};
