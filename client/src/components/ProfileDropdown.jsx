import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, CheckSquare, Settings, Building2, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { cn } from '../utils/formatters.js';

export default function ProfileDropdown() {
  const { user, activeAuthWorkspace, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  if (!user) return null;

  const roleLabel = activeAuthWorkspace?.role || 'USER';

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setOpen(false);
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Open profile menu"
        className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-slate-100 transition-colors"
      >
        <span
          className={cn(
            'inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white shrink-0',
            user.avatarColor || 'bg-[#6366F1]'
          )}
        >
          {user.initials}
        </span>
        <span className="hidden md:flex flex-col items-start leading-tight">
          <span className="text-xs font-semibold text-[#1E293B]">{user.name}</span>
          <span className="text-[11px] text-[#64748B]">{roleLabel}</span>
        </span>
        <ChevronDown className="hidden md:block h-3.5 w-3.5 text-[#64748B]" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 bg-white border border-[#E2E8F0] rounded-xl shadow-lg z-40 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0]">
            <p className="text-sm font-semibold text-[#1E293B] truncate">{user.name}</p>
            <p className="text-xs text-[#64748B] truncate">{user.email}</p>
            {activeAuthWorkspace && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-medium text-[#64748B]">
                  <Building2 className="h-3 w-3 text-[#6366F1]" />
                  {activeAuthWorkspace.name}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-100 text-[11px] font-medium text-[#6366F1]">
                  <ShieldCheck className="h-3 w-3" />
                  {roleLabel}
                </span>
              </div>
            )}
          </div>

          <div className="p-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => {
                navigate('/my-tasks');
                setOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-[#1E293B] hover:bg-slate-50 transition-colors"
            >
              <CheckSquare className="h-4 w-4 text-[#64748B]" />
              My Tasks
            </button>
            <button
              type="button"
              onClick={() => {
                navigate('/settings');
                setOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-[#1E293B] hover:bg-slate-50 transition-colors"
            >
              <Settings className="h-4 w-4 text-[#64748B]" />
              Workspace Settings
            </button>
          </div>

          <div className="p-1.5 border-t border-[#E2E8F0]">
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#EF4444] hover:bg-red-50 disabled:opacity-60 transition-colors"
            >
              <LogOut className="h-4 w-4" />
              {loggingOut ? 'Signing out...' : 'Sign out'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
