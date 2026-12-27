import { cn } from '../utils/formatters.js';

const VARIANT_STYLES = {
  // Project statuses
  Active: 'bg-indigo-50 text-[#6366F1] border-indigo-200/70',
  Completed: 'bg-emerald-50 text-[#16A34A] border-emerald-200/70',
  'At Risk': 'bg-red-50 text-[#EF4444] border-red-200/70',
  Planning: 'bg-slate-100 text-[#64748B] border-slate-200',
  // Task statuses
  'To Do': 'bg-slate-100 text-[#64748B] border-slate-200',
  'In Progress': 'bg-indigo-50 text-[#6366F1] border-indigo-200/70',
  'In Review': 'bg-amber-50 text-amber-700 border-amber-200/70',
  // Priorities
  High: 'bg-red-50 text-[#EF4444] border-red-200/70',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200/70',
  Low: 'bg-slate-100 text-[#64748B] border-slate-200',
};

const DOT_STYLES = {
  Active: 'bg-[#6366F1]',
  Completed: 'bg-[#16A34A]',
  'At Risk': 'bg-[#EF4444]',
  Planning: 'bg-slate-400',
  'To Do': 'bg-slate-400',
  'In Progress': 'bg-[#6366F1]',
  'In Review': 'bg-[#F59E0B]',
  High: 'bg-[#EF4444]',
  Medium: 'bg-[#F59E0B]',
  Low: 'bg-slate-400',
};

export default function StatusBadge({ label, showDot = false, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap',
        VARIANT_STYLES[label] || 'bg-slate-100 text-[#64748B] border-slate-200',
        className
      )}
    >
      {showDot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full shrink-0', DOT_STYLES[label] || 'bg-slate-400')}
        />
      )}
      {label}
    </span>
  );
}
