import { useEffect } from 'react';
import { X, Calendar, FolderKanban, Users, Pencil, Trash2 } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import SubtaskList from './SubtaskList.jsx';
import { TASK_STATUS_OPTIONS } from './TaskFilters.jsx';
import { cn, formatShortDate } from '../utils/formatters.js';

export default function TaskDetailModal({
  task,
  isAdmin = false,
  currentUserId,
  busy = false,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
}) {
  useEffect(() => {
    if (!task) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [task, onClose]);

  if (!task) return null;

  const isAssignedToMe = task.assignedTo?.some((u) => u.id === currentUserId);
  const canUpdateStatus = isAdmin || isAssignedToMe;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-detail-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-lg bg-white h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E2E8F0] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {task.project?.title && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#6366F1]">
                  <FolderKanban className="h-3.5 w-3.5" />
                  {task.project.title}
                </span>
              )}
              <StatusBadge label={task.priority} />
            </div>
            <h2
              id="task-detail-title"
              className="mt-2 text-xl font-semibold text-[#1E293B] break-words"
            >
              {task.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1E293B] hover:bg-slate-100 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Status control */}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Status
              </p>
              {!canUpdateStatus && (
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Read-only (assigned to other teammates)
                </p>
              )}
            </div>
            {canUpdateStatus ? (
              <select
                aria-label="Update task status"
                disabled={busy}
                value={task.status}
                onChange={(e) => onStatusChange?.(task.id, e.target.value)}
                className="h-9 px-3 rounded-lg bg-white border border-[#E2E8F0] text-sm font-medium text-[#1E293B] focus:outline-none focus:border-[#6366F1] disabled:opacity-60"
              >
                {TASK_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            ) : (
              <StatusBadge label={task.status} showDot />
            )}
          </div>

          {/* Description */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Description
            </h3>
            <p className="mt-2 text-sm text-[#1E293B] leading-relaxed whitespace-pre-line">
              {task.description || 'No description provided for this task.'}
            </p>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5 flex items-center gap-2 text-[#64748B]">
              <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
              <span>
                Start:{' '}
                <strong className="text-[#1E293B]">
                  {task.startDate ? formatShortDate(task.startDate) : 'Not set'}
                </strong>
              </span>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5 flex items-center gap-2 text-[#64748B]">
              <Calendar className="h-4 w-4 text-[#6366F1] shrink-0" />
              <span>
                Due:{' '}
                <strong className="text-[#1E293B]">
                  {task.dueDate ? formatShortDate(task.dueDate) : 'Not set'}
                </strong>
              </span>
            </div>
          </div>

          {/* Assignees */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5 mb-2.5">
              <Users className="h-3.5 w-3.5" />
              Assignees ({task.assignedTo?.length || 0})
            </h3>
            {(!task.assignedTo || task.assignedTo.length === 0) ? (
              <p className="text-xs text-[#64748B]">Unassigned</p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-[#E2E8F0]">
                {task.assignedTo.map((member) => (
                  <div key={member.id} className="flex items-center gap-3 px-3.5 py-2.5">
                    <span
                      className={cn(
                        'inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white shrink-0',
                        member.avatarColor || 'bg-[#6366F1]'
                      )}
                    >
                      {member.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1E293B] truncate">{member.name}</p>
                      <p className="text-xs text-[#64748B] truncate">{member.email}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Subtasks */}
          <SubtaskList
            subtasks={task.subtasks}
            canToggle={canUpdateStatus}
            canManage={isAdmin}
            busy={busy}
            onAdd={(title) => onAddSubtask?.(task.id, title)}
            onToggle={(subtaskId, completed) => onToggleSubtask?.(task.id, subtaskId, completed)}
            onDelete={(subtaskId) => onDeleteSubtask?.(task.id, subtaskId)}
          />
        </div>

        {/* Footer actions for ADMIN only */}
        {isAdmin && (
          <div className="px-6 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={() => onDelete?.(task)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-red-200 text-sm font-medium text-[#EF4444] hover:bg-red-50 disabled:opacity-50 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onEdit?.(task)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-sm font-medium text-white disabled:opacity-50 transition-colors"
            >
              <Pencil className="h-4 w-4" />
              Edit Task
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
