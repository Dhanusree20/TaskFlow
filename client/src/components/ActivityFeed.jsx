import { cn } from '../utils/formatters.js';

const TONE_DOTS = {
  success: 'bg-[#16A34A] ring-emerald-100',
  warning: 'bg-[#F59E0B] ring-amber-100',
  danger: 'bg-[#EF4444] ring-red-100',
  primary: 'bg-[#6366F1] ring-indigo-100',
};

function formatRelativeTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function ActivityFeed({ activities = [], getMember }) {
  if (activities.length === 0) {
    return (
      <p className="text-sm text-[#64748B] py-6 text-center">
        No activity yet. Create a project or task to get started.
      </p>
    );
  }

  return (
    <ol className="relative space-y-5">
      {activities.map((item, idx) => {
        const actor = item.actor || getMember?.(item.actorId);
        const isLast = idx === activities.length - 1;

        return (
          <li key={item.id} className="relative flex gap-3.5">
            {!isLast && (
              <span
                aria-hidden="true"
                className="absolute left-[11px] top-7 bottom-[-16px] w-px bg-[#E2E8F0]"
              />
            )}
            <span
              className={cn(
                'relative z-10 mt-1 inline-flex h-6 w-6 items-center justify-center rounded-full ring-4 shrink-0 text-[10px] font-semibold text-white',
                TONE_DOTS[item.tone] || TONE_DOTS.primary
              )}
            >
              {actor?.initials || 'TF'}
            </span>
            <div className="min-w-0 flex-1 pb-0.5">
              <p className="text-sm text-[#1E293B] leading-snug break-words">
                <span className="font-semibold">{actor?.name || 'System'}</span>{' '}
                <span className="text-[#64748B]">{item.action}</span>{' '}
                <span className="font-medium text-[#1E293B]">{item.target}</span>
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                {item.project && <span className="font-medium truncate">{item.project}</span>}
                {item.project && item.timestamp && <span aria-hidden="true">·</span>}
                {item.timestamp && <span>{formatRelativeTime(item.timestamp)}</span>}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
