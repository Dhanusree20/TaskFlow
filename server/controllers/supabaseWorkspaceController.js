import { getSupabaseAdminClient } from '../config/supabase.js';
import {
  createWorkspaceSlug,
  isValidEmail,
  isValidUuid,
  normalizeEmail,
} from '../utils/validators.js';
import { serializeProfile, serializeWorkspace } from './supabaseAuthController.js';

const WORKSPACE_ROLES = ['ADMIN', 'USER'];

export const listMyWorkspaces = async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('workspace_members')
      .select(
        'role, created_at, workspace:workspaces(id, name, slug, description, owner_id, is_personal, created_at)'
      )
      .eq('user_id', req.profile.id)
      .order('created_at', { ascending: true });

    if (error) return next(error);

    const workspaces = (data || [])
      .filter((entry) => Boolean(entry.workspace))
      .map((entry) => serializeWorkspace(entry.workspace, entry.role));

    return res.status(200).json({
      status: 'success',
      workspaces,
    });
  } catch (error) {
    return next(error);
  }
};

export const createWorkspace = async (req, res, next) => {
  try {
    const { name, description = '' } = req.body || {};

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      res.status(400);
      return next(new Error('Workspace name must be between 2 and 80 characters.'));
    }

    const trimmedName = name.trim();
    const trimmedDescription =
      typeof description === 'string' ? description.trim().slice(0, 240) : '';

    // Runs through user-scoped client (RLS enforces owner_id = auth.uid() AND is_personal = false;
    // DB trigger trg_workspaces_add_owner_admin automatically inserts ADMIN membership)
    const { data: workspace, error } = await req.supabase
      .from('workspaces')
      .insert({
        name: trimmedName,
        slug: createWorkspaceSlug(trimmedName),
        description: trimmedDescription,
        owner_id: req.profile.id,
        is_personal: false,
      })
      .select('id, name, slug, description, owner_id, is_personal, created_at')
      .single();

    if (error) return next(error);

    return res.status(201).json({
      status: 'success',
      workspace: serializeWorkspace(workspace, 'ADMIN'),
    });
  } catch (error) {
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
    const updates = {};

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
        res.status(400);
        return next(new Error('Workspace name must be between 2 and 80 characters.'));
      }
      const trimmed = name.trim();
      if (trimmed !== req.workspace.name) {
        updates.name = trimmed;
        updates.slug = createWorkspaceSlug(trimmed);
      }
    }

    if (description !== undefined) {
      if (typeof description !== 'string' || description.trim().length > 240) {
        res.status(400);
        return next(new Error('Description must be at most 240 characters.'));
      }
      updates.description = description.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(200).json({
        status: 'success',
        message: 'Workspace updated successfully.',
        workspace: serializeWorkspace(req.workspace, req.membership.role),
      });
    }

    const { data: updated, error } = await req.supabase
      .from('workspaces')
      .update(updates)
      .eq('id', req.workspace.id)
      .select('id, name, slug, description, owner_id, is_personal, created_at')
      .single();

    if (error) return next(error);

    return res.status(200).json({
      status: 'success',
      message: 'Workspace updated successfully.',
      workspace: serializeWorkspace(updated, req.membership.role),
    });
  } catch (error) {
    return next(error);
  }
};

export const listWorkspaceMembers = async (req, res, next) => {
  try {
    const { data, error } = await req.supabase
      .from('workspace_members')
      .select(
        'id, role, created_at, user:profiles!workspace_members_user_id_fkey(id, name, email, avatar_color, created_at)'
      )
      .eq('workspace_id', req.workspace.id)
      .order('created_at', { ascending: true });

    if (error) return next(error);

    const members = (data || [])
      .filter((entry) => Boolean(entry.user))
      .map((entry) => ({
        id: entry.id,
        role: entry.role,
        isOwner: entry.user.id === req.workspace.owner_id,
        joinedAt: entry.created_at,
        user: serializeProfile(entry.user),
      }));

    return res.status(200).json({
      status: 'success',
      members,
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

    // Narrow privileged use of service-role client: profiles RLS intentionally prevents
    // browsing non-member users directly to avoid email enumeration from clients.
    const adminClient = getSupabaseAdminClient();
    const { data: targetProfile, error: lookupError } = await adminClient
      .from('profiles')
      .select('id, name, email, avatar_color, created_at')
      .ilike('email', normalizedEmail)
      .maybeSingle();

    if (lookupError) return next(lookupError);

    if (!targetProfile) {
      res.status(404);
      return next(new Error('No registered TaskFlow user found with that email address.'));
    }

    // Actual membership INSERT runs through user-scoped req.supabase so RLS enforces
    // is_workspace_admin() and invited_by = auth.uid().
    const { data: membership, error: insertError } = await req.supabase
      .from('workspace_members')
      .insert({
        workspace_id: req.workspace.id,
        user_id: targetProfile.id,
        role: normalizedRole,
        invited_by: req.profile.id,
      })
      .select('id, role, created_at')
      .single();

    if (insertError) {
      if (insertError.code === '23505') {
        res.status(409);
        return next(new Error('This user is already a member of the workspace.'));
      }
      return next(insertError);
    }

    return res.status(201).json({
      status: 'success',
      message: `${targetProfile.name} was added to ${req.workspace.name}.`,
      member: {
        id: membership.id,
        role: membership.role,
        isOwner: false,
        joinedAt: membership.created_at,
        user: serializeProfile(targetProfile),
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

    if (!isValidUuid(memberId)) {
      res.status(400);
      return next(new Error('Invalid member identifier.'));
    }

    const normalizedRole = typeof role === 'string' ? role.trim().toUpperCase() : '';
    if (!WORKSPACE_ROLES.includes(normalizedRole)) {
      res.status(400);
      return next(new Error('Role must be either ADMIN or USER.'));
    }

    // Runs through user-scoped client; DB trigger protect_workspace_owner_and_last_admin()
    // serializes via FOR UPDATE and enforces owner + last-ADMIN safeguards.
    const { data: updated, error } = await req.supabase
      .from('workspace_members')
      .update({ role: normalizedRole })
      .eq('id', memberId)
      .eq('workspace_id', req.workspace.id)
      .select(
        'id, role, created_at, user:profiles!workspace_members_user_id_fkey(id, name, email, avatar_color, created_at)'
      )
      .maybeSingle();

    if (error) return next(error);

    if (!updated || !updated.user) {
      res.status(404);
      return next(new Error('Workspace member not found.'));
    }

    return res.status(200).json({
      status: 'success',
      message: `${updated.user.name}'s role updated to ${normalizedRole}.`,
      member: {
        id: updated.id,
        role: updated.role,
        isOwner: updated.user.id === req.workspace.owner_id,
        joinedAt: updated.created_at,
        user: serializeProfile(updated.user),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const removeMemberFromWorkspace = async (req, res, next) => {
  try {
    const { memberId } = req.params;

    if (!isValidUuid(memberId)) {
      res.status(400);
      return next(new Error('Invalid member identifier.'));
    }

    // DB trigger protects owner, last ADMIN, and active project managers,
    // and automatically cleans up project_members / task_assignees in this workspace.
    const { data: deleted, error } = await req.supabase
      .from('workspace_members')
      .delete()
      .eq('id', memberId)
      .eq('workspace_id', req.workspace.id)
      .select('id')
      .maybeSingle();

    if (error) return next(error);

    if (!deleted) {
      res.status(404);
      return next(new Error('Workspace member not found.'));
    }

    return res.status(200).json({
      status: 'success',
      message: 'Member removed from workspace.',
    });
  } catch (error) {
    return next(error);
  }
};
