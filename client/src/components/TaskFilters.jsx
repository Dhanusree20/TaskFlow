import { Search, ArrowUpDown, RotateCcw } from 'lucide-react';

export const TASK_STATUS_OPTIONS = ['To Do', 'In Progress', 'In Review', 'Completed'];
export const TASK_PRIORITY_OPTIONS = ['Low', 'Medium', 'High'];
export const TASK_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'dueDate', label: 'Due Date' },
  { value: 'priority', label: 'Priority' },
];

export default function TaskFilters({
  search = '',
  onSearchChange,
  projectId = 'All',
  onProjectChange,
  status = 'All',
  onStatusChange,
  priority = 'All',
  onPriorityChange,
  assignedTo = 'All',
  onAssignedToChange,
  dueDate = '',
  onDueDateChange,
  sort = 'newest',
  onSortChange,
  projects = [],
  members = [],
  showAssigneeFilter = false,
  onReset,
}) {
  const hasActiveFilters =
    Boolean(search) ||
    projectId !== 'All' ||
    status !== 'All' ||
    priority !== 'All' ||
    (showAssigneeFilter && assignedTo !== 'All') ||
    Boolean(dueDate) ||
    sort !== 'newest';

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
      <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search tasks by title or description..."
            aria-label="Search tasks"
            className="w-full h-9 pl-9 pr-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] placeholder:text-[#64748B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by project"
            value={projectId}
            onChange={(e) => onProjectChange?.(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#6366F1] max-w-[180px]"
          >
            <option value="All">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => onStatusChange?.(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#6366F1]"
          >
            <option value="All">All Statuses</option>
            {TASK_STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priority}
            onChange={(e) => onPriorityChange?.(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#6366F1]"
          >
            <option value="All">All Priorities</option>
            {TASK_PRIORITY_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          {showAssigneeFilter && (
            <select
              aria-label="Filter by assignee"
              value={assignedTo}
              onChange={(e) => onAssignedToChange?.(e.target.value)}
              className="h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#6366F1] max-w-[160px]"
            >
              <option value="All">All Assignees</option>
              {members.map((m) => (
                <option key={m.user.id} value={m.user.id}>
                  {m.user.name}
                </option>
              ))}
            </select>
          )}

          <input
            type="date"
            aria-label="Filter by due date"
            value={dueDate}
            onChange={(e) => onDueDateChange?.(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#6366F1]"
          />

          <div className="inline-flex items-center gap-1 h-9 px-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
            <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B] shrink-0" />
            <select
              aria-label="Sort tasks"
              value={sort}
              onChange={(e) => onSortChange?.(e.target.value)}
              className="bg-transparent text-xs font-medium text-[#1E293B] focus:outline-none"
            >
              {TASK_SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters && onReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#64748B] hover:text-[#1E293B] hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
