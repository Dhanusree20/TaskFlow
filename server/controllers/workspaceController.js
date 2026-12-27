import User from '../models/User.js';
import Workspace from '../models/Workspace.js';
import WorkspaceMember, { WORKSPACE_ROLES } from '../models/WorkspaceMember.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import {
  createWorkspaceSlug,
  isValidEmail,
  isValidObjectId,
  normalizeEmail,
} from '../utils/validators.js';

function serializeWorkspace(workspace, role) {
  return {
    id: workspace._id.toString(),
    name: workspace.name,
    slug: workspace.slug,
    description: workspace.description,
    isPersonal: workspace.isPersonal,
    ownerId: workspace.owner ? workspace.owner.toString() : null,
    role,
    createdAt: workspace.createdAt,
  };
}

export const listMyWorkspaces = async (req, res, next) => {
  try {
    const memberships = await WorkspaceMember.find({ user: req.user._id })
      .populate('workspace')
      .sort({ createdAt: 1 });

    const workspaces = memberships
      .filter((m) => Boolean(m.workspace))
      .map((m) => serializeWorkspace(m.workspace, m.role));

    return res.status(200).json({
      status: 'success',
      workspaces,
    });
  } catch (error) {
    return next(error);
  }
};

export const createWorkspace = async (req, res, next) => {
  let createdWorkspace = null;

  try {
    const { name, description = '' } = req.body || {};

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      res.status(400);
      return next(new Error('Workspace name must be between 2 and 80 characters.'));
    }

    const trimmedName = name.trim();
    const trimmedDescription = typeof description === 'string' ? description.trim().slice(0, 240) : '';

    createdWorkspace = await Workspace.create({
      name: trimmedName,
      slug: createWorkspaceSlug(trimmedName),
      description: trimmedDescription,
      owner: req.user._id,
      isPersonal: false,
    });

    await WorkspaceMember.create({
      workspace: createdWorkspace._id,
      user: req.user._id,
      role: 'ADMIN',
    });

    return res.status(201).json({
      status: 'success',
      workspace: serializeWorkspace(createdWorkspace, 'ADMIN'),
    });
  } catch (error) {
    if (createdWorkspace) {
      await Workspace.findByIdAndDelete(createdWorkspace._id).catch(() => {});
    }
    return next(error);
  }
};

export const getWorkspaceById = (req, res) => {
  res.status(200).json({
    status: 'success',
    workspace: serializeWorkspace(req.workspace, req.membership.role),
  });
};

export const updateWorkspace = async (req, res, next) => {
  try {
    const { name, description } = req.body || {};

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
        res.status(400);
        return next(new Error('Workspace name must be between 2 and 80 characters.'));
      }
      const trimmed = name.trim();
      if (trimmed !== req.workspace.name) {
        req.workspace.name = trimmed;
        req.workspace.slug = createWorkspaceSlug(trimmed);
      }
    }

    if (description !== undefined) {
      if (typeof description !== 'string' || description.trim().length > 240) {
        res.status(400);
        return next(new Error('Description must be at most 240 characters.'));
      }
      req.workspace.description = description.trim();
    }

    await req.workspace.save();

    return res.status(200).json({
      status: 'success',
      message: 'Workspace updated successfully.',
      workspace: serializeWorkspace(req.workspace, req.membership.role),
    });
  } catch (error) {
    return next(error);
  }
};

export const listWorkspaceMembers = async (req, res, next) => {
  try {
    const members = await WorkspaceMember.find({ workspace: req.workspace._id })
      .populate('user', 'name email avatarColor createdAt')
      .sort({ createdAt: 1 });

    const ownerId = req.workspace.owner.toString();

    const formatted = members
      .filter((m) => Boolean(m.user))
      .map((m) => ({
        id: m._id.toString(),
        role: m.role,
        isOwner: m.user._id.toString() === ownerId,
        joinedAt: m.createdAt,
        user: m.user.toSafeObject(),
      }));

    return res.status(200).json({
      status: 'success',
      members: formatted,
    });
  } catch (error) {
    return next(error);
  }
};

export const inviteUserToWorkspace = async (req, res, next) => {
  try {
    const { email, role = 'USER' } = req.body || {};

    if (!isValidEmail(email)) {
      res.status(400);
      return next(new Error('Please provide a valid email address.'));
    }

    const normalizedRole = typeof role === 'string' ? role.trim().toUpperCase() : 'USER';
    if (!WORKSPACE_ROLES.includes(normalizedRole)) {
      res.status(400);
      return next(new Error('Role must be either ADMIN or USER.'));
    }

    const normalizedEmail = normalizeEmail(email);
    const targetUser = await User.findOne({ email: normalizedEmail });

    if (!targetUser) {
      res.status(404);
      return next(new Error('No registered TaskFlow user found with that email address.'));
    }

    const existingMembership = await WorkspaceMember.findOne({
      workspace: req.workspace._id,
      user: targetUser._id,
    });

    if (existingMembership) {
      res.status(409);
      return next(new Error('This user is already a member of the workspace.'));
    }

    const membership = await WorkspaceMember.create({
      workspace: req.workspace._id,
      user: targetUser._id,
      role: normalizedRole,
      invitedBy: req.user._id,
    });

    return res.status(201).json({
      status: 'success',
      message: `${targetUser.name} was added to ${req.workspace.name}.`,
      member: {
        id: membership._id.toString(),
        role: membership.role,
        isOwner: false,
        joinedAt: membership.createdAt,
        user: targetUser.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const updateMemberRole = async (req, res, next) => {
  try {
    const { memberId } = req.params;
    const { role } = req.body || {};

    if (!isValidObjectId(memberId)) {
      res.status(400);
      return next(new Error('Invalid member identifier.'));
    }

    const normalizedRole = typeof role === 'string' ? role.trim().toUpperCase() : '';
    if (!WORKSPACE_ROLES.includes(normalizedRole)) {
      res.status(400);
      return next(new Error('Role must be either ADMIN or USER.'));
    }

    const membership = await WorkspaceMember.findOne({
      _id: memberId,
      workspace: req.workspace._id,
    }).populate('user', 'name email avatarColor createdAt');

    if (!membership || !membership.user) {
      res.status(404);
      return next(new Error('Workspace member not found.'));
    }

    const isOwner = membership.user._id.toString() === req.workspace.owner.toString();
    if (isOwner && normalizedRole !== 'ADMIN') {
      res.status(400);
      return next(new Error('The workspace owner must remain an ADMIN.'));
    }

    if (membership.role === 'ADMIN' && normalizedRole !== 'ADMIN') {
      const adminCount = await WorkspaceMember.countDocuments({
        workspace: req.workspace._id,
        role: 'ADMIN',
      });
      if (adminCount <= 1) {
        res.status(400);
        return next(new Error('Cannot demote the last ADMIN of the workspace.'));
      }
    }

    membership.role = normalizedRole;
    await membership.save();

    return res.status(200).json({
      status: 'success',
      message: `${membership.user.name}'s role updated to ${normalizedRole}.`,
      member: {
        id: membership._id.toString(),
        role: membership.role,
        isOwner,
        joinedAt: membership.createdAt,
        user: membership.user.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const removeMemberFromWorkspace = async (req, res, next) => {
  try {
    const { memberId } = req.params;

    if (!isValidObjectId(memberId)) {
      res.status(400);
      return next(new Error('Invalid member identifier.'));
    }

    const membership = await WorkspaceMember.findOne({
      _id: memberId,
      workspace: req.workspace._id,
    });

    if (!membership) {
      res.status(404);
      return next(new Error('Workspace member not found.'));
    }

    if (membership.user.toString() === req.workspace.owner.toString()) {
      res.status(400);
      return next(new Error('The workspace owner cannot be removed.'));
    }

    if (membership.role === 'ADMIN') {
      const adminCount = await WorkspaceMember.countDocuments({
        workspace: req.workspace._id,
        role: 'ADMIN',
      });
      if (adminCount <= 1) {
        res.status(400);
        return next(new Error('Cannot remove the last ADMIN of the workspace.'));
      }
    }

    const removedUserId = membership.user;
    await membership.deleteOne();

    // Clean up stale assignments inside this workspace only
    await Promise.all([
      Project.updateMany(
        { workspace: req.workspace._id },
        { $pull: { members: removedUserId } }
      ),
      Task.updateMany(
        { workspace: req.workspace._id },
        { $pull: { assignedTo: removedUserId } }
      ),
    ]);

    return res.status(200).json({
      status: 'success',
      message: 'Member removed from workspace.',
    });
  } catch (error) {
    return next(error);
  }
};
