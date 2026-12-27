import { cn } from '../utils/formatters.js';

const ICON_TONES = {
  primary: 'bg-indigo-50 text-[#6366F1] border-indigo-100',
  success: 'bg-emerald-50 text-[#16A34A] border-emerald-100',
  warning: 'bg-amber-50 text-[#F59E0B] border-amber-100',
  danger: 'bg-red-50 text-[#EF4444] border-red-100',
};

const TREND_TONES = {
  positive: 'bg-emerald-50 text-[#16A34A]',
  neutral: 'bg-slate-100 text-[#64748B]',
  warning: 'bg-amber-50 text-amber-700',
};

export default function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'primary',
  trend,
  trendTone = 'neutral',
}) {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#64748B] truncate">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-[#1E293B] tabular-nums">
            {value}
          </p>
        </div>
        {Icon && (
          <span
            className={cn(
              'inline-flex h-10 w-10 items-center justify-center rounded-lg border shrink-0',
              ICON_TONES[tone] || ICON_TONES.primary
            )}
          >
            <Icon className="h-5 w-5" />
          </span>
        )}
      </div>

      {(sublabel || trend) && (
        <div className="mt-3.5 flex items-center justify-between gap-2">
          {sublabel && <span className="text-xs text-[#64748B] truncate">{sublabel}</span>}
          {trend && (
            <span
              className={cn(
                'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0',
                TREND_TONES[trendTone] || TREND_TONES.neutral
              )}
            >
              {trend}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
