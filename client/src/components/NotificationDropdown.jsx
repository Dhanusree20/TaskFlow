import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { notificationService } from '../services/notificationService.js';
import { cn } from '../utils/formatters.js';

function formatTimeAgo(dateValue) {
  if (!dateValue) return '';
  const diffSec = Math.floor((Date.now() - new Date(dateValue).getTime()) / 1000);
  if (diffSec < 60) return 'now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

export default function NotificationDropdown() {
  const { activeAuthWorkspace } = useAuth();
  const workspaceId = activeAuthWorkspace?.id;

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const ref = useRef(null);
  const navigate = useNavigate();

  const fetchUnreadCount = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const count = await notificationService.getUnreadCount(workspaceId);
      setUnreadCount(count);
    } catch {
      // Non-blocking background count refresh
    }
  }, [workspaceId]);

  const fetchNotifications = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    try {
      const data = await notificationService.list(workspaceId, 20);
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchUnreadCount();
  }, [fetchUnreadCount]);

  useEffect(() => {
    if (open) fetchNotifications();
  }, [open, fetchNotifications]);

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

  const handleMarkRead = async (item) => {
    if (!workspaceId) return;
    if (!item.isRead) {
      try {
        await notificationService.markRead(workspaceId, item.id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore transient failure
      }
    }
    setOpen(false);
    if (item.relatedTaskId) {
      navigate('/my-tasks');
    } else if (item.relatedProjectId) {
      navigate('/projects');
    }
  };

  const handleMarkAllRead = async () => {
    if (!workspaceId) return;
    try {
      await notificationService.markAllRead(workspaceId);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore transient failure
    }
  };

  const handleDelete = async (e, item) => {
    e.stopPropagation();
    if (!workspaceId) return;
    try {
      await notificationService.remove(workspaceId, item.id);
      setNotifications((prev) => prev.filter((n) => n.id !== item.id));
      if (!item.isRead) setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // Ignore transient failure
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-[#64748B] hover:text-[#1E293B] hover:bg-slate-100 transition-colors"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center rounded-full bg-[#EF4444] text-[10px] font-semibold text-white ring-2 ring-white tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-white border border-[#E2E8F0] rounded-xl shadow-lg z-40 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[#1E293B]">Notifications</h3>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-indigo-50 text-[#6366F1] tabular-nums">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:text-[#4F46E5]"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {loading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#64748B]">
                <Loader2 className="h-4 w-4 animate-spin text-[#6366F1]" />
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-[#64748B]">
                You are all caught up.
              </p>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleMarkRead(item)}
                  className={cn(
                    'w-full px-4 py-3 text-left hover:bg-slate-50 cursor-pointer transition-colors flex gap-3 group',
                    !item.isRead && 'bg-indigo-50/40'
                  )}
                >
                  <span
                    className={cn(
                      'mt-1.5 h-2 w-2 rounded-full shrink-0',
                      item.isRead ? 'bg-slate-200' : 'bg-[#6366F1]'
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-[#1E293B] leading-snug break-words">
                        {item.title}
                      </p>
                      <span className="text-[11px] text-[#64748B] shrink-0">
                        {formatTimeAgo(item.createdAt)}
                      </span>
                    </div>
                    {item.message && (
                      <p className="mt-0.5 text-xs text-[#64748B] leading-relaxed">
                        {item.message}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, item)}
                    aria-label="Delete notification"
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-slate-400 hover:text-[#EF4444] self-start shrink-0 transition-opacity"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
