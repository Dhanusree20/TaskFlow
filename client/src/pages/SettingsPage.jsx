import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Lock,
  Building2,
  LogOut,
  Check,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { workspaceService } from '../services/workspaceService.js';
import { cn } from '../utils/formatters.js';

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'security', label: 'Security', icon: Lock },
  { id: 'workspace', label: 'Workspace', icon: Building2 },
  { id: 'account', label: 'Account', icon: ShieldCheck },
];

const AVATAR_COLORS = [
  { value: 'bg-indigo-600', label: 'Indigo' },
  { value: 'bg-violet-600', label: 'Violet' },
  { value: 'bg-sky-600', label: 'Sky' },
  { value: 'bg-emerald-600', label: 'Emerald' },
  { value: 'bg-amber-600', label: 'Amber' },
  { value: 'bg-rose-600', label: 'Rose' },
];

export default function SettingsPage() {
  const {
    user,
    activeAuthWorkspace,
    updateProfile,
    changePassword,
    updateWorkspaceInList,
    logout,
  } = useAuth();
  const navigate = useNavigate();

  const isAdmin = activeAuthWorkspace?.role === 'ADMIN';
  const [activeTab, setActiveTab] = useState('profile');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Profile form state
  const [profileName, setProfileName] = useState(user?.name || '');
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor || 'bg-indigo-600');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Workspace form state
  const [wsName, setWsName] = useState(activeAuthWorkspace?.name || '');
  const [wsDescription, setWsDescription] = useState(activeAuthWorkspace?.description || '');
  const [savingWs, setSavingWs] = useState(false);

  useEffect(() => {
    setProfileName(user?.name || '');
    setAvatarColor(user?.avatarColor || 'bg-indigo-600');
  }, [user?.name, user?.avatarColor]);

  useEffect(() => {
    setWsName(activeAuthWorkspace?.name || '');
    setWsDescription(activeAuthWorkspace?.description || '');
  }, [activeAuthWorkspace?.id, activeAuthWorkspace?.name, activeAuthWorkspace?.description]);

  const showMessage = (type, message) => {
    setFeedback({ type, message });
    if (type === 'success') {
      window.setTimeout(() => setFeedback({ type: '', message: '' }), 3500);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (profileName.trim().length < 2) {
      showMessage('error', 'Name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await updateProfile({ name: profileName.trim(), avatarColor });
      showMessage('success', res.message || 'Profile updated successfully.');
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      showMessage('error', 'Current password is required.');
      return;
    }
    if (newPassword.length < 8) {
      showMessage('error', 'New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showMessage('error', 'New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showMessage('success', res.message || 'Password updated successfully.');
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Unable to change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSaveWorkspace = async (e) => {
    e.preventDefault();
    if (!activeAuthWorkspace?.id) return;
    if (wsName.trim().length < 2) {
      showMessage('error', 'Workspace name must be at least 2 characters.');
      return;
    }
    setSavingWs(true);
    try {
      const res = await workspaceService.update(activeAuthWorkspace.id, {
        name: wsName.trim(),
        description: wsDescription.trim(),
      });
      if (res.workspace) updateWorkspaceInList(res.workspace);
      showMessage('success', res.message || 'Workspace updated successfully.');
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Unable to update workspace.');
    } finally {
      setSavingWs(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1E293B]">Settings</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Manage your profile, account security, and workspace configuration.
        </p>
      </div>

      {feedback.message && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={cn(
            'flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium',
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-[#16A34A]'
              : 'bg-red-50 border-red-200 text-[#EF4444]'
          )}
        >
          {feedback.type === 'success' ? (
            <Check className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setActiveTab(id);
              setFeedback({ type: '', message: '' });
            }}
            className={cn(
              'inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors',
              activeTab === id
                ? 'bg-indigo-50 text-[#6366F1]'
                : 'text-[#64748B] hover:text-[#1E293B] hover:bg-slate-100'
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="space-y-5 max-w-lg">
            <div className="flex items-center gap-4">
              <span
                className={cn(
                  'inline-flex h-14 w-14 items-center justify-center rounded-full text-lg font-semibold text-white shrink-0',
                  avatarColor
                )}
              >
                {user?.initials}
              </span>
              <div>
                <p className="text-sm font-semibold text-[#1E293B]">{user?.name}</p>
                <p className="text-xs text-[#64748B]">{user?.email}</p>
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-name"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                maxLength={80}
                className="w-full h-10 px-3.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full h-10 px-3.5 rounded-lg border border-[#E2E8F0] bg-slate-100 text-sm text-[#64748B] cursor-not-allowed"
              />
            </div>

            <div>
              <p className="block text-sm font-medium text-[#1E293B] mb-2">Avatar Accent Color</p>
              <div className="flex flex-wrap gap-2.5">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setAvatarColor(c.value)}
                    aria-label={`Select ${c.label}`}
                    className={cn(
                      'h-8 w-8 rounded-full transition-transform flex items-center justify-center text-white',
                      c.value,
                      avatarColor === c.value ? 'ring-2 ring-offset-2 ring-[#6366F1] scale-105' : ''
                    )}
                  >
                    {avatarColor === c.value && <Check className="h-4 w-4 stroke-[2.5]" />}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-60 text-sm font-medium text-white transition-colors"
            >
              {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Profile
            </button>
          </form>
        )}

        {activeTab === 'security' && (
          <form onSubmit={handleChangePassword} className="space-y-4 max-w-lg">
            <div>
              <label
                htmlFor="current-password"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Current Password
              </label>
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full h-10 px-3.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              />
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full h-10 px-3.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-new-password"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Confirm New Password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-10 px-3.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center gap-2 px-4 py-2 mt-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-60 text-sm font-medium text-white transition-colors"
            >
              {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
              Update Password
            </button>
          </form>
        )}

        {activeTab === 'workspace' && (
          <div className="space-y-5 max-w-lg">
            {isAdmin ? (
              <form onSubmit={handleSaveWorkspace} className="space-y-4">
                <div>
                  <label
                    htmlFor="ws-name"
                    className="block text-sm font-medium text-[#1E293B] mb-1.5"
                  >
                    Workspace Name
                  </label>
                  <input
                    id="ws-name"
                    type="text"
                    value={wsName}
                    onChange={(e) => setWsName(e.target.value)}
                    maxLength={80}
                    className="w-full h-10 px-3.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ws-description"
                    className="block text-sm font-medium text-[#1E293B] mb-1.5"
                  >
                    Description
                  </label>
                  <textarea
                    id="ws-description"
                    rows={3}
                    value={wsDescription}
                    onChange={(e) => setWsDescription(e.target.value)}
                    maxLength={240}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1] resize-none"
                  />
                </div>

                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5 text-xs text-[#64748B]">
                  Current Slug:{' '}
                  <strong className="text-[#1E293B] font-mono">
                    {activeAuthWorkspace?.slug}
                  </strong>
                </div>

                <button
                  type="submit"
                  disabled={savingWs}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-60 text-sm font-medium text-white transition-colors"
                >
                  {savingWs && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Workspace
                </button>
              </form>
            ) : (
              <dl className="space-y-3 text-sm">
                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-4">
                  <dt className="text-xs font-medium text-[#64748B]">Workspace Name</dt>
                  <dd className="mt-1 font-semibold text-[#1E293B]">
                    {activeAuthWorkspace?.name}
                  </dd>
                </div>
                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-4">
                  <dt className="text-xs font-medium text-[#64748B]">Description</dt>
                  <dd className="mt-1 text-[#1E293B]">
                    {activeAuthWorkspace?.description || 'No description provided.'}
                  </dd>
                </div>
                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-4">
                  <dt className="text-xs font-medium text-[#64748B]">Your Role</dt>
                  <dd className="mt-1 font-semibold text-[#1E293B]">
                    {activeAuthWorkspace?.role} (read-only settings)
                  </dd>
                </div>
              </dl>
            )}
          </div>
        )}

        {activeTab === 'account' && (
          <div className="space-y-5 max-w-lg">
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-5 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#1E293B]">Sign Out</h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Clear your active session cookie on this browser.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-red-200 text-sm font-medium text-[#EF4444] hover:bg-red-50 transition-colors shrink-0"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-[#E2E8F0] p-4 text-xs text-[#64748B] leading-relaxed">
              <strong className="text-[#1E293B]">Account deletion:</strong> Permanently deleting an
              account requires multi-tenant workspace ownership transfer safeguards and is
              intentionally deferred as future work.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
