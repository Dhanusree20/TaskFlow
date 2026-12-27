import { Calendar, ArrowUpRight } from 'lucide-react';
import AvatarStack from './AvatarStack.jsx';
import ProgressBar from './ProgressBar.jsx';
import StatusBadge from './StatusBadge.jsx';
import { formatShortDate } from '../utils/formatters.js';

function getProgressVariant(status, progress) {
  if (status === 'Completed' || progress === 100) return 'success';
  if (status === 'At Risk') return 'danger';
  if (status === 'Planning') return 'warning';
  return 'primary';
}

export default function ProjectCard({ project, members = [], onSelect }) {
  const title = project.title || project.name;
  const subtitle = project.category || (project.manager?.name ? `Lead: ${project.manager.name}` : 'Project');
  const resolvedMembers = members.length > 0 ? members : project.members || [];
  const variant = getProgressVariant(project.status, project.progress ?? 0);

  return (
    <button
      type="button"
      onClick={() => onSelect?.(project.id)}
      className="group w-full text-left bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-[#6366F1]/50 hover:shadow-sm transition-all flex flex-col justify-between"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-medium uppercase tracking-wide text-[#64748B] truncate block">
              {subtitle}
            </span>
            <h3 className="mt-1 text-base font-semibold text-[#1E293B] group-hover:text-[#6366F1] transition-colors truncate">
              {title}
            </h3>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <StatusBadge label={project.status} showDot />
            <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-[#6366F1] transition-colors" />
          </div>
        </div>

        <p className="mt-2.5 text-sm text-[#64748B] line-clamp-2 leading-relaxed">
          {project.description || 'No description provided.'}
        </p>

        {project.priority && (
          <div className="mt-3">
            <StatusBadge label={project.priority} />
          </div>
        )}
      </div>

      <div className="mt-5 space-y-4">
        <ProgressBar value={project.progress ?? 0} variant={variant} showLabel />

        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <AvatarStack members={resolvedMembers} max={3} />
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            {project.dueDate ? `Due ${formatShortDate(project.dueDate)}` : 'No due date'}
          </div>
        </div>
      </div>
    </button>
  );
}
