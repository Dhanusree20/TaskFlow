import { Check, Calendar } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import { cn, formatShortDate } from '../utils/formatters.js';

export default function TaskItem({
  task,
  projectName,
  assignee,
  onToggle,
  onSelectProject,
  showStatus = false,
  compact = false,
}) {
  const isDone = task.status === 'Completed';

  return (
    <div
      className={cn(
        'group flex items-start gap-3 rounded-lg border border-transparent hover:bg-slate-50 hover:border-[#E2E8F0] transition-colors',
        compact ? 'px-2.5 py-2.5' : 'px-3 py-3'
      )}
    >
      <button
        type="button"
        onClick={() => onToggle?.(task.id)}
        aria-label={isDone ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
        aria-pressed={isDone}
        className={cn(
          'mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-md border transition-colors shrink-0',
          isDone
            ? 'bg-[#16A34A] border-[#16A34A] text-white'
            : 'bg-white border-slate-300 hover:border-[#6366F1]'
        )}
      >
        {isDone && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            className={cn(
              'text-sm font-medium leading-snug',
              isDone ? 'line-through text-slate-400' : 'text-[#1E293B]'
            )}
          >
            {task.title}
          </p>
          <div className="flex items-center gap-1.5 shrink-0">
            {showStatus && <StatusBadge label={task.status} />}
            <StatusBadge label={task.priority} />
          </div>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
          {projectName && (
            <button
              type="button"
              onClick={() => onSelectProject?.(task.projectId)}
              className="font-medium text-[#6366F1] hover:text-[#4F46E5] transition-colors"
            >
              {projectName}
            </button>
          )}
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3 text-slate-400" />
            {formatShortDate(task.dueDate)}
          </span>
          {assignee && (
            <span className="inline-flex items-center gap-1.5 ml-auto">
              <span
                className={cn(
                  'inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold text-white',
                  assignee.avatarColor || 'bg-[#6366F1]'
                )}
                title={assignee.name}
              >
                {assignee.initials}
              </span>
              <span className="hidden sm:inline text-[#64748B]">{assignee.name}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
