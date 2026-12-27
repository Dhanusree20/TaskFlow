import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Calendar, ArrowRight, Users, Pencil, Trash2, UserCheck } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import StatusBadge from './StatusBadge.jsx';
import ProgressBar from './ProgressBar.jsx';
import AvatarStack from './AvatarStack.jsx';
import TaskItem from './TaskItem.jsx';
import { cn, formatShortDate } from '../utils/formatters.js';

export default function ProjectDetailModal({
  project: projectProp,
  onClose,
  onEdit,
  onDelete,
  canManage = false,
}) {
  const {
    selectedProject,
    setSelectedProjectId,
    workspaceTasks,
    getMemberById,
    toggleTaskCompletion,
  } = useWorkspace();

  const navigate = useNavigate();
  const isControlled = projectProp !== undefined;
  const activeProject = isControlled ? projectProp : selectedProject;
  const handleClose = isControlled ? onClose : () => setSelectedProjectId(null);

  useEffect(() => {
    if (!activeProject) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') handleClose?.();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [activeProject, handleClose]);

  if (!activeProject) return null;

  const isRealProject = isControlled;
  const title = activeProject.title || activeProject.name;
  const members = isRealProject
    ? activeProject.members || []
    : (activeProject.memberIds || []).map((id) => getMemberById(id));

  const relatedTasks = isRealProject
    ? []
    : workspaceTasks.filter((t) => t.projectId === activeProject.id);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-detail-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
        onClick={handleClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-lg bg-white h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E2E8F0] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {activeProject.category && (
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  {activeProject.category}
                </span>
              )}
              <StatusBadge label={activeProject.status} showDot />
              {activeProject.priority && <StatusBadge label={activeProject.priority} />}
            </div>
            <h2
              id="project-detail-title"
              className="mt-2 text-xl font-semibold text-[#1E293B] break-words"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close project details"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1E293B] hover:bg-slate-100 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Overview
            </h3>
            <p className="mt-2 text-sm text-[#1E293B] leading-relaxed whitespace-pre-line">
              {activeProject.description || 'No description provided for this project.'}
            </p>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-4">
            <ProgressBar
              value={activeProject.progress ?? 0}
              variant={
                activeProject.status === 'Completed'
                  ? 'success'
                  : activeProject.status === 'At Risk'
                    ? 'danger'
                    : 'primary'
              }
              showLabel
              size="md"
            />
            {isRealProject && (
              <p className="text-[11px] text-[#64748B]">
                Progress is calculated automatically from associated tasks once task management is
                connected ({activeProject.taskStats?.completed ?? 0}/
                {activeProject.taskStats?.total ?? 0} tasks completed).
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#E2E8F0] text-xs text-[#64748B]">
              {isRealProject && (
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>
                    Start:{' '}
                    <strong className="text-[#1E293B]">
                      {activeProject.startDate ? formatShortDate(activeProject.startDate) : 'Not set'}
                    </strong>
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#6366F1] shrink-0" />
                <span>
                  Due:{' '}
                  <strong className="text-[#1E293B]">
                    {activeProject.dueDate ? formatShortDate(activeProject.dueDate) : 'Not set'}
                  </strong>
                </span>
              </div>
              {activeProject.manager && (
                <div className="sm:col-span-2 flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-[#16A34A] shrink-0" />
                  <span>
                    Manager:{' '}
                    <strong className="text-[#1E293B]">{activeProject.manager.name}</strong>
                  </span>
                </div>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" />
                Team Members ({members.length})
              </h3>
              <AvatarStack members={members} max={4} size="sm" />
            </div>

            {isRealProject && (
              <div className="divide-y divide-slate-100 rounded-xl border border-[#E2E8F0]">
                {members.length === 0 ? (
                  <p className="p-4 text-sm text-[#64748B] text-center">No members assigned.</p>
                ) : (
                  members.map((member) => (
                    <div key={member.id} className="flex items-center gap-3 px-3.5 py-2.5">
                      <span
                        className={cn(
                          'inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold text-white shrink-0',
                          member.avatarColor || 'bg-[#6366F1]'
                        )}
                      >
                        {member.initials}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#1E293B] truncate">{member.name}</p>
                        <p className="text-xs text-[#64748B] truncate">{member.email}</p>
                      </div>
                      {activeProject.manager?.id === member.id && (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[#6366F1] text-[10px] font-semibold">
                          Manager
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {!isRealProject && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Project Tasks ({relatedTasks.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    handleClose?.();
                    navigate('/kanban');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:text-[#4F46E5]"
                >
                  Open Board
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="divide-y divide-slate-100 rounded-xl border border-[#E2E8F0]">
                {relatedTasks.length === 0 ? (
                  <p className="p-4 text-sm text-[#64748B] text-center">
                    No tasks linked in preview data.
                  </p>
                ) : (
                  relatedTasks.map((task) => (
                    <TaskItem
                      key={task.id}
                      task={task}
                      assignee={getMemberById(task.assigneeId)}
                      onToggle={toggleTaskCompletion}
                      showStatus
                      compact
                    />
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions for real projects when ADMIN */}
        {isRealProject && canManage && (
          <div className="px-6 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onDelete?.(activeProject)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-red-200 text-sm font-medium text-[#EF4444] hover:bg-red-50 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
            <button
              type="button"
              onClick={() => onEdit?.(activeProject)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-sm font-medium text-white transition-colors"
            >
              <Pencil className="h-4 w-4" />
              Edit Project
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
