import { cn } from '../utils/formatters.js';

const COLOR_MAP = {
  primary: 'bg-[#6366F1]',
  success: 'bg-[#16A34A]',
  warning: 'bg-[#F59E0B]',
  danger: 'bg-[#EF4444]',
};

export default function ProgressBar({
  value = 0,
  variant = 'primary',
  showLabel = false,
  size = 'sm',
  className,
}) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const heightClass = size === 'md' ? 'h-2.5' : 'h-2';

  return (
    <div className={cn('w-full', className)}>
      {showLabel && (
        <div className="flex items-center justify-between mb-1.5 text-xs">
          <span className="text-[#64748B] font-medium">Progress</span>
          <span className="text-[#1E293B] font-semibold tabular-nums">{clamped}%</span>
        </div>
      )}
      <div
        className={cn('w-full rounded-full bg-slate-100 overflow-hidden', heightClass)}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500 ease-out',
            COLOR_MAP[variant] || COLOR_MAP.primary
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
