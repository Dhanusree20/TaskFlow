import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  CheckSquare,
  Calendar,
  Loader2,
  AlertCircle,
  Building2,
  ListChecks,
  Check,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { taskService } from '../services/taskService.js';
import { projectService } from '../services/projectService.js';
import TaskFilters, { TASK_STATUS_OPTIONS } from '../components/TaskFilters.jsx';
import TaskDetailModal from '../components/TaskDetailModal.jsx';
import TaskFormModal from '../components/TaskFormModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import AvatarStack from '../components/AvatarStack.jsx';
import { cn, formatShortDate } from '../utils/formatters.js';

export default function MyTasksPage() {
  const { user, workspaces, activeAuthWorkspace, switchAuthWorkspace } = useAuth();
  const workspaceId = activeAuthWorkspace?.id;
  const isAdmin = activeAuthWorkspace?.role === 'ADMIN';

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [workspaceMembers, setWorkspaceMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Default to "Assigned to me" for My Tasks page
  const [scope, setScope] = useState('mine');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [assignedToFilter, setAssignedToFilter] = useState('All');
  const [dueDateFilter, setDueDateFilter] = useState('');
  const [sortBy, setSortBy] = useState('dueDate');

  const [selectedTask, setSelectedTask] = useState(null);
  const [busy, setBusy] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState('create');
  const [editingTask, setEditingTask] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const fetchData = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    setError('');
    try {
      const params = {
        project: projectFilter !== 'All' ? projectFilter : undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
        priority: priorityFilter !== 'All' ? priorityFilter : undefined,
        assignedTo: scope === 'all' && assignedToFilter !== 'All' ? assignedToFilter : undefined,
        dueDate: dueDateFilter || undefined,
        search: debouncedSearch.trim() || undefined,
        sort: sortBy,
      };
      const [taskList, projectList, memberList] = await Promise.all([
        scope === 'mine'
          ? taskService.listMine(workspaceId, params)
          : taskService.list(workspaceId, params),
        projectService.list(workspaceId),
        projectService.listWorkspaceMembers(workspaceId),
      ]);
      setTasks(taskList);
      setProjects(projectList);
      setWorkspaceMembers(memberList);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load tasks.');
    } finally {
      setLoading(false);
    }
  }, [
    workspaceId,
    scope,
    projectFilter,
    statusFilter,
    priorityFilter,
    assignedToFilter,
    dueDateFilter,
    debouncedSearch,
    sortBy,
  ]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const syncUpdatedTask = (updatedTask) => {
    setTasks((prev) => {
      const shouldStay =
        scope === 'all' || updatedTask.assignedTo?.some((u) => u.id === user?.id);
      if (!shouldStay) return prev.filter((t) => t.id !== updatedTask.id);
      return prev.map((t) => (t.id === updatedTask.id ? updatedTask : t));
    });
    setSelectedTask((prev) => (prev?.id === updatedTask.id ? updatedTask : prev));
  };

  const handleStatusChange = async (taskId, nextStatus) => {
    if (!workspaceId) return;
    setBusy(true);
    setError('');
    try {
      const updated = await taskService.updateStatus(workspaceId, taskId, nextStatus);
      syncUpdatedTask(updated);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update task status.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddSubtask = async (taskId, title) => {
    if (!workspaceId) return;
    setBusy(true);
    try {
      const updated = await taskService.addSubtask(workspaceId, taskId, title);
      syncUpdatedTask(updated);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to add subtask.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSubtask = async (taskId, subtaskId, completed) => {
    if (!workspaceId) return;
    setBusy(true);
    try {
      const updated = await taskService.updateSubtask(workspaceId, taskId, subtaskId, { completed });
      syncUpdatedTask(updated);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update subtask.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSubtask = async (taskId, subtaskId) => {
    if (!workspaceId) return;
    setBusy(true);
    try {
      const updated = await taskService.deleteSubtask(workspaceId, taskId, subtaskId);
      syncUpdatedTask(updated);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete subtask.');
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
        syncUpdatedTask(updated);
      } else {
        await taskService.create(workspaceId, payload);
      }
      setFormOpen(false);
      setEditingTask(null);
      await fetchData();
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!workspaceId || !deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await taskService.remove(workspaceId, deleteTarget.id);
      if (selectedTask?.id === deleteTarget.id) setSelectedTask(null);
      setDeleteTarget(null);
      await fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete task.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setProjectFilter('All');
    setStatusFilter('All');
    setPriorityFilter('All');
    setAssignedToFilter('All');
    setDueDateFilter('');
    setSortBy('dueDate');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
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
          <h1 className="text-2xl font-semibold tracking-tight text-[#1E293B]">My Tasks</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            {scope === 'mine'
              ? `Tasks assigned to you in ${activeAuthWorkspace?.name || 'this workspace'}.`
              : `All tasks in ${activeAuthWorkspace?.name || 'this workspace'}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-lg bg-white border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium transition-colors',
                scope === 'mine'
                  ? 'bg-indigo-50 text-[#6366F1]'
                  : 'text-[#64748B] hover:text-[#1E293B]'
              )}
            >
              Assigned to me
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium transition-colors',
                scope === 'all'
                  ? 'bg-indigo-50 text-[#6366F1]'
                  : 'text-[#64748B] hover:text-[#1E293B]'
              )}
            >
              All workspace
            </button>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setFormMode('create');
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

      {/* Filters */}
      <TaskFilters
        search={search}
        onSearchChange={setSearch}
        projectId={projectFilter}
        onProjectChange={setProjectFilter}
        status={statusFilter}
        onStatusChange={setStatusFilter}
        priority={priorityFilter}
        onPriorityChange={setPriorityFilter}
        assignedTo={assignedToFilter}
        onAssignedToChange={setAssignedToFilter}
        dueDate={dueDateFilter}
        onDueDateChange={setDueDateFilter}
        sort={sortBy}
        onSortChange={setSortBy}
        projects={projects}
        members={workspaceMembers}
        showAssigneeFilter={scope === 'all'}
        onReset={resetFilters}
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-[#EF4444]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={fetchData}
            className="text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Content */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-[#6366F1]" />
            <p className="text-sm text-[#64748B]">Loading tasks...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="p-12 text-center">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-[#6366F1]">
              <CheckSquare className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-[#1E293B]">
              {scope === 'mine' ? 'No tasks assigned to you' : 'No tasks found'}
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              {isAdmin
                ? 'Create a task or switch filters to see more workspace items.'
                : 'Tasks assigned to you by a workspace admin will appear here.'}
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setFormMode('create');
                  setEditingTask(null);
                  setFormOpen(true);
                }}
                className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-sm font-medium text-white"
              >
                <Plus className="h-4 w-4" />
                Create Task
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {tasks.map((task) => {
              const isDone = task.status === 'Completed';
              const isAssigned = task.assignedTo?.some((u) => u.id === user?.id);
              const canUpdateStatus = isAdmin || isAssigned;

              return (
                <div
                  key={task.id}
                  onClick={() => setSelectedTask(task)}
                  className="p-4 flex flex-col lg:flex-row lg:items-center gap-4 hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <button
                      type="button"
                      disabled={!canUpdateStatus || busy}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStatusChange(task.id, isDone ? 'In Progress' : 'Completed');
                      }}
                      aria-label={isDone ? `Reopen "${task.title}"` : `Complete "${task.title}"`}
                      className={cn(
                        'mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-md border transition-colors shrink-0',
                        isDone
                          ? 'bg-[#16A34A] border-[#16A34A] text-white'
                          : 'bg-white border-slate-300 hover:border-[#6366F1]',
                        (!canUpdateStatus || busy) && 'opacity-50 cursor-not-allowed'
                      )}
                    >
                      {isDone && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={cn(
                            'text-sm font-semibold truncate',
                            isDone ? 'line-through text-slate-400' : 'text-[#1E293B]'
                          )}
                        >
                          {task.title}
                        </p>
                        <StatusBadge label={task.priority} />
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#64748B]">
                        {task.project?.title && (
                          <span className="font-medium text-[#6366F1]">{task.project.title}</span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {task.dueDate ? formatShortDate(task.dueDate) : 'No due date'}
                        </span>
                        {task.subtaskStats?.total > 0 && (
                          <span className="inline-flex items-center gap-2 min-w-[120px]">
                            <ListChecks className="h-3.5 w-3.5 text-[#64748B]" />
                            <span className="tabular-nums">
                              {task.subtaskStats.completed}/{task.subtaskStats.total}
                            </span>
                            <ProgressBar
                              value={task.subtaskStats.percentage}
                              variant={task.subtaskStats.percentage === 100 ? 'success' : 'primary'}
                              className="w-16"
                            />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-3 pl-8 lg:pl-0 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <AvatarStack members={task.assignedTo} max={3} />

                    {canUpdateStatus ? (
                      <select
                        aria-label={`Change status for ${task.title}`}
                        disabled={busy}
                        value={task.status}
                        onChange={(e) => handleStatusChange(task.id, e.target.value)}
                        className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#6366F1]"
                      >
                        {TASK_STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <StatusBadge label={task.status} showDot />
                    )}

                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setFormMode('edit');
                            setEditingTask(task);
                            setFormOpen(true);
                          }}
                          aria-label={`Edit ${task.title}`}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#6366F1] hover:bg-indigo-50 transition-colors"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(task)}
                          aria-label={`Delete ${task.title}`}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#EF4444] hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modals */}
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
