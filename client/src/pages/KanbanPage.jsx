import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Calendar,
  ListChecks,
  Loader2,
  AlertCircle,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { taskService } from '../services/taskService.js';
import { projectService } from '../services/projectService.js';
import { TASK_STATUS_OPTIONS } from '../components/TaskFilters.jsx';
import TaskDetailModal from '../components/TaskDetailModal.jsx';
import TaskFormModal from '../components/TaskFormModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import AvatarStack from '../components/AvatarStack.jsx';
import { cn, formatShortDate } from '../utils/formatters.js';

const COLUMN_ACCENTS = {
  'To Do': 'bg-slate-400',
  'In Progress': 'bg-[#6366F1]',
  'In Review': 'bg-[#F59E0B]',
  Completed: 'bg-[#16A34A]',
};

export default function KanbanPage() {
  const { user, workspaces, activeAuthWorkspace, switchAuthWorkspace } = useAuth();
  const workspaceId = activeAuthWorkspace?.id;
  const isAdmin = activeAuthWorkspace?.role === 'ADMIN';

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [workspaceMembers, setWorkspaceMembers] = useState([]);
  const [projectFilter, setProjectFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [selectedTask, setSelectedTask] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState('create');
  const [defaultStatus, setDefaultStatus] = useState('To Do');
  const [editingTask, setEditingTask] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchBoard = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    setError('');
    try {
      const [taskList, projectList, memberList] = await Promise.all([
        taskService.list(workspaceId, {
          project: projectFilter !== 'All' ? projectFilter : undefined,
        }),
        projectService.list(workspaceId),
        projectService.listWorkspaceMembers(workspaceId),
      ]);
      setTasks(taskList);
      setProjects(projectList);
      setWorkspaceMembers(memberList);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load Kanban board.');
    } finally {
      setLoading(false);
    }
  }, [workspaceId, projectFilter]);

  useEffect(() => {
    fetchBoard();
  }, [fetchBoard]);

  const syncTask = (updated) => {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setSelectedTask((prev) => (prev?.id === updated.id ? updated : prev));
  };

  const handleStatusChange = async (taskId, nextStatus) => {
    if (!workspaceId) return;
    setBusy(true);
    setError('');
    try {
      const updated = await taskService.updateStatus(workspaceId, taskId, nextStatus);
      syncTask(updated);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to move task.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTask = async (payload) => {
    if (!workspaceId) return;
    setBusy(true);
    try {
      if (formMode === 'edit' && editingTask) {
        const updated = await taskService.update(workspaceId, editingTask.id, payload);
        syncTask(updated);
      } else {
        await taskService.create(workspaceId, payload);
      }
      setFormOpen(false);
      setEditingTask(null);
      await fetchBoard();
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!workspaceId || !deleteTarget) return;
    setDeleting(true);
    try {
      await taskService.remove(workspaceId, deleteTarget.id);
      if (selectedTask?.id === deleteTarget.id) setSelectedTask(null);
      setDeleteTarget(null);
      await fetchBoard();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete task.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleAddSubtask = async (taskId, title) => {
    setBusy(true);
    try {
      syncTask(await taskService.addSubtask(workspaceId, taskId, title));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to add subtask.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSubtask = async (taskId, subtaskId, completed) => {
    setBusy(true);
    try {
      syncTask(await taskService.updateSubtask(workspaceId, taskId, subtaskId, { completed }));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update subtask.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSubtask = async (taskId, subtaskId) => {
    setBusy(true);
    try {
      syncTask(await taskService.deleteSubtask(workspaceId, taskId, subtaskId));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete subtask.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            {workspaces.length > 1 ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#E2E8F0] text-xs font-medium text-[#1E293B]">
                <Building2 className="h-3.5 w-3.5 text-[#6366F1]" />
                <select
                  aria-label="Select workspace"
                  value={workspaceId || ''}
                  onChange={(e) => {
                    setSelectedTask(null);
                    switchAuthWorkspace(e.target.value);
                  }}
                  className="bg-transparent focus:outline-none text-xs font-medium text-[#1E293B]"
                >
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name} ({ws.role})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              activeAuthWorkspace && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-[11px] font-medium text-[#6366F1]">
                  <Building2 className="h-3 w-3" />
                  {activeAuthWorkspace.name} · {activeAuthWorkspace.role}
                </span>
              )
            )}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1E293B]">Kanban Board</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            {isAdmin
              ? 'Manage task workflow stages across your workspace.'
              : 'View workspace progress and update the status of tasks assigned to you.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter board by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-9 px-3 rounded-lg bg-white border border-[#E2E8F0] text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#6366F1]"
          >
            <option value="All">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setFormMode('create');
                setDefaultStatus('To Do');
                setEditingTask(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-sm font-medium text-white shadow-xs transition-colors"
            >
              <Plus className="h-4 w-4" />
              New Task
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#EF4444]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={fetchBoard} className="text-xs font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-[#6366F1]" />
          <p className="text-sm text-[#64748B]">Loading board...</p>
        </div>
      ) : (
        <div className="overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 min-w-[280px]">
            {TASK_STATUS_OPTIONS.map((status, colIndex) => {
              const columnTasks = tasks.filter((t) => t.status === status);
              const prevStatus = colIndex > 0 ? TASK_STATUS_OPTIONS[colIndex - 1] : null;
              const nextStatus =
                colIndex < TASK_STATUS_OPTIONS.length - 1
                  ? TASK_STATUS_OPTIONS[colIndex + 1]
                  : null;

              return (
                <section
                  key={status}
                  aria-label={`${status} column`}
                  className="bg-slate-100/70 border border-[#E2E8F0] rounded-xl p-3 flex flex-col min-h-[400px]"
                >
                  <div className="flex items-center justify-between px-1.5 pb-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'h-2.5 w-2.5 rounded-full shrink-0',
                          COLUMN_ACCENTS[status]
                        )}
                      />
                      <h2 className="text-sm font-semibold text-[#1E293B]">{status}</h2>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-xs font-semibold text-[#64748B] tabular-nums">
                        {columnTasks.length}
                      </span>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormMode('create');
                          setDefaultStatus(status);
                          setEditingTask(null);
                          setFormOpen(true);
                        }}
                        aria-label={`Add task to ${status}`}
                        className="p-1 rounded-md text-[#64748B] hover:text-[#6366F1] hover:bg-white transition-colors"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-3 flex-1">
                    {columnTasks.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-300 p-5 text-center text-xs text-[#64748B]">
                        No tasks in {status}
                      </div>
                    ) : (
                      columnTasks.map((task) => {
                        const isAssigned = task.assignedTo?.some((u) => u.id === user?.id);
                        const canMove = isAdmin || isAssigned;

                        return (
                          <article
                            key={task.id}
                            onClick={() => setSelectedTask(task)}
                            className="bg-white border border-[#E2E8F0] rounded-xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-[#6366F1]/50 cursor-pointer transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className="text-[11px] font-semibold text-[#6366F1] truncate">
                                {task.project?.title || 'Project'}
                              </span>
                              <StatusBadge label={task.priority} />
                            </div>

                            <h3 className="text-sm font-semibold text-[#1E293B] leading-snug">
                              {task.title}
                            </h3>
                            {task.description && (
                              <p className="mt-1.5 text-xs text-[#64748B] line-clamp-2 leading-relaxed">
                                {task.description}
                              </p>
                            )}

                            {task.subtaskStats?.total > 0 && (
                              <div className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-[#64748B]">
                                <ListChecks className="h-3.5 w-3.5" />
                                <span className="tabular-nums">
                                  {task.subtaskStats.completed}/{task.subtaskStats.total} subtasks
                                </span>
                              </div>
                            )}

                            <div
                              className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <AvatarStack members={task.assignedTo} max={2} size="sm" />
                                <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B] truncate">
                                  <Calendar className="h-3 w-3 text-slate-400 shrink-0" />
                                  {task.dueDate ? formatShortDate(task.dueDate) : '—'}
                                </span>
                              </div>

                              {canMove && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={!prevStatus || busy}
                                    onClick={() =>
                                      prevStatus && handleStatusChange(task.id, prevStatus)
                                    }
                                    title={prevStatus ? `Move to ${prevStatus}` : 'First stage'}
                                    aria-label={
                                      prevStatus
                                        ? `Move "${task.title}" to ${prevStatus}`
                                        : 'First stage'
                                    }
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E2E8F0] text-[#64748B] hover:text-[#1E293B] hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed"
                                  >
                                    <ChevronLeft className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!nextStatus || busy}
                                    onClick={() =>
                                      nextStatus && handleStatusChange(task.id, nextStatus)
                                    }
                                    title={nextStatus ? `Move to ${nextStatus}` : 'Final stage'}
                                    aria-label={
                                      nextStatus
                                        ? `Move "${task.title}" to ${nextStatus}`
                                        : 'Final stage'
                                    }
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E2E8F0] text-[#64748B] hover:text-[#1E293B] hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed"
                                  >
                                    <ChevronRight className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      <TaskDetailModal
        task={selectedTask}
        isAdmin={isAdmin}
        currentUserId={user?.id}
        busy={busy}
        onClose={() => setSelectedTask(null)}
        onEdit={(task) => {
          setSelectedTask(null);
          setFormMode('edit');
          setEditingTask(task);
          setFormOpen(true);
        }}
        onDelete={(task) => setDeleteTarget(task)}
        onStatusChange={handleStatusChange}
        onAddSubtask={handleAddSubtask}
        onToggleSubtask={handleToggleSubtask}
        onDeleteSubtask={handleDeleteSubtask}
      />

      <TaskFormModal
        open={formOpen}
        mode={formMode}
        initialTask={editingTask}
        projects={projects}
        workspaceMembers={workspaceMembers}
        defaultStatus={defaultStatus}
        submitting={busy}
        onClose={() => {
          if (!busy) {
            setFormOpen(false);
            setEditingTask(null);
          }
        }}
        onSubmit={handleSaveTask}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Task"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" and all of its subtasks? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Task"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
