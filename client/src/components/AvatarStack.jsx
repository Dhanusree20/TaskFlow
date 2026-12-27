import { cn } from '../utils/formatters.js';

export default function AvatarStack({ members = [], max = 3, size = 'sm' }) {
  const visible = members.slice(0, max);
  const remaining = Math.max(0, members.length - visible.length);
  const sizeClass = size === 'md' ? 'h-8 w-8 text-xs' : 'h-7 w-7 text-[11px]';

  return (
    <div className="flex items-center -space-x-2">
      {visible.map((member) => (
        <span
          key={member.id}
          title={`${member.name} · ${member.title || member.role}`}
          className={cn(
            'inline-flex items-center justify-center rounded-full font-semibold text-white ring-2 ring-white shrink-0',
            sizeClass,
            member.avatarColor || 'bg-[#6366F1]'
          )}
        >
          {member.initials}
        </span>
      ))}
      {remaining > 0 && (
        <span
          className={cn(
            'inline-flex items-center justify-center rounded-full font-semibold bg-slate-100 text-[#64748B] ring-2 ring-white shrink-0',
            sizeClass
          )}
        >
          +{remaining}
        </span>
      )}
    </div>
  );
}
