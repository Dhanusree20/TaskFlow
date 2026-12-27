import { useCallback, useEffect, useState } from 'react';
import {
  UserPlus,
  Mail,
  Shield,
  Trash2,
  Loader2,
  AlertCircle,
  Check,
  Crown,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { workspaceService } from '../services/workspaceService.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { cn } from '../utils/formatters.js';

function formatJoinDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function TeamPage() {
  const { activeAuthWorkspace, refreshAuth } = useAuth();
  const workspaceId = activeAuthWorkspace?.id;
  const isAdmin = activeAuthWorkspace?.role === 'ADMIN';

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('USER');
  const [inviting, setInviting] = useState(false);

  const [busyMemberId, setBusyMemberId] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const showSuccess = (msg) => {
    setSuccess(msg);
    setError('');
    window.setTimeout(() => setSuccess(''), 3500);
  };

  const fetchMembers = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    setError('');
    try {
      const list = await workspaceService.listMembers(workspaceId);
      setMembers(list);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load workspace members.');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!workspaceId || !inviteEmail.trim()) return;
    setInviting(true);
    setError('');
    try {
      const res = await workspaceService.inviteMember(workspaceId, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setInviteEmail('');
      setInviteRole('USER');
      showSuccess(res.message || 'Member invited successfully.');
      await fetchMembers();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to invite user.');
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (member, nextRole) => {
    if (!workspaceId || member.role === nextRole) return;
    setBusyMemberId(member.id);
    setError('');
    try {
      const res = await workspaceService.updateMemberRole(workspaceId, member.id, nextRole);
      showSuccess(res.message || 'Member role updated.');
      await fetchMembers();
      await refreshAuth();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update member role.');
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleConfirmRemove = async () => {
    if (!workspaceId || !removeTarget) return;
    setRemoving(true);
    setError('');
    try {
      await workspaceService.removeMember(workspaceId, removeTarget.id);
      setRemoveTarget(null);
      showSuccess(`${removeTarget.user.name} was removed from the workspace.`);
      await fetchMembers();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to remove member.');
      setRemoveTarget(null);
    } finally {
      setRemoving(false);
    }
  };

  const adminCount = members.filter((m) => m.role === 'ADMIN').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1E293B]">Team Members</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          {members.length} member{members.length === 1 ? '' : 's'} in{' '}
          {activeAuthWorkspace?.name || 'your workspace'}.
        </p>
      </div>

      {success && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-[#16A34A]"
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#EF4444]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={() => setError('')} className="text-xs font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* ADMIN-only Invite Form */}
      {isAdmin && (
        <form
          onSubmit={handleInvite}
          className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          <div className="flex items-center gap-2 mb-3">
            <UserPlus className="h-4 w-4 text-[#6366F1]" />
            <h2 className="text-sm font-semibold text-[#1E293B]">Invite Existing User</h2>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@company.com (must be registered)"
                aria-label="Member email address"
                className="w-full h-10 pl-9 pr-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              />
            </div>

            <select
              aria-label="Member role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-medium text-[#1E293B] focus:outline-none focus:border-[#6366F1]"
            >
              <option value="USER">USER</option>
              <option value="ADMIN">ADMIN</option>
            </select>

            <button
              type="submit"
              disabled={inviting || !inviteEmail.trim()}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-60 text-sm font-medium text-white shrink-0 transition-colors"
            >
              {inviting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              Invite Member
            </button>
          </div>
        </form>
      )}

      {/* Members Directory */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-[#6366F1]" />
            <p className="text-sm text-[#64748B]">Loading workspace members...</p>
          </div>
        ) : members.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#64748B]">No members found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3 px-5">Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Joined</th>
                  {isAdmin && <th className="py-3 px-5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member) => {
                  const isLastAdmin = member.role === 'ADMIN' && adminCount <= 1;
                  const canModify = isAdmin && !member.isOwner && !isLastAdmin;

                  return (
                    <tr key={member.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={cn(
                              'inline-flex h-10 w-10 items-center justify-center rounded-full text-xs font-semibold text-white shrink-0',
                              member.user.avatarColor || 'bg-[#6366F1]'
                            )}
                          >
                            {member.user.initials}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold text-[#1E293B] truncate">
                                {member.user.name}
                              </p>
                              {member.isOwner && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-700">
                                  <Crown className="h-3 w-3" />
                                  Owner
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#64748B] truncate">{member.user.email}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {isAdmin && !member.isOwner ? (
                          <select
                            aria-label={`Change role for ${member.user.name}`}
                            disabled={busyMemberId === member.id || isLastAdmin}
                            value={member.role}
                            onChange={(e) => handleRoleChange(member, e.target.value)}
                            title={
                              isLastAdmin ? 'Cannot demote the last ADMIN in this workspace' : undefined
                            }
                            className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#6366F1] disabled:opacity-60"
                          >
                            <option value="ADMIN">ADMIN</option>
                            <option value="USER">USER</option>
                          </select>
                        ) : (
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border',
                              member.role === 'ADMIN'
                                ? 'bg-indigo-50 text-[#6366F1] border-indigo-200'
                                : 'bg-slate-100 text-[#64748B] border-slate-200'
                            )}
                          >
                            <Shield className="h-3 w-3" />
                            {member.role}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {formatJoinDate(member.joinedAt)}
                        </span>
                      </td>

                      {isAdmin && (
                        <td className="py-3.5 px-5 text-right">
                          {canModify ? (
                            <button
                              type="button"
                              disabled={busyMemberId === member.id}
                              onClick={() => setRemoveTarget(member)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#EF4444] hover:bg-red-50 disabled:opacity-50 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#64748B]">
                              {member.isOwner ? 'Protected owner' : 'Last admin'}
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove Workspace Member"
        description={
          removeTarget
            ? `Remove ${removeTarget.user.name} (${removeTarget.user.email}) from ${activeAuthWorkspace?.name}? They will lose access to this workspace's projects and tasks.`
            : ''
        }
        confirmLabel="Remove Member"
        loading={removing}
        onConfirm={handleConfirmRemove}
        onClose={() => !removing && setRemoveTarget(null)}
      />
    </div>
  );
}
