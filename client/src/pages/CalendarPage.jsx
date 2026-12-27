import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Loader2,
  AlertCircle,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { taskService } from '../services/taskService.js';
import { projectService } from '../services/projectService.js';
import TaskDetailModal from '../components/TaskDetailModal.jsx';
import TaskFormModal from '../components/TaskFormModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { cn, formatMonthYear, formatShortDate, toIsoDate } from '../utils/formatters.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PRIORITY_DOTS = {
  High: 'bg-[#EF4444]',
  Medium: 'bg-[#F59E0B]',
  Low: 'bg-[#6366F1]',
};

export default function CalendarPage() {
  const { user, workspaces, activeAuthWorkspace, switchAuthWorkspace } = useAuth();
  const workspaceId = activeAuthWorkspace?.id;
  const isAdmin = activeAuthWorkspace?.role === 'ADMIN';

  const todayIso = useMemo(() => toIsoDate(new Date()), []);
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [workspaceMembers, setWorkspaceMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [selectedTask, setSelectedTask] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCalendarData = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    setError('');
    try {
      const [taskList, projectList, memberList] = await Promise.all([
        taskService.list(workspaceId, { sort: 'dueDate' }),
        projectService.list(workspaceId),
        projectService.listWorkspaceMembers(workspaceId),
      ]);
      setTasks(taskList);
      setProjects(projectList);
      setWorkspaceMembers(memberList);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load calendar tasks.');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchCalendarData();
  }, [fetchCalendarData]);

  const syncTask = (updated) => {
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setSelectedTask((prev) => (prev?.id === updated.id ? updated : prev));
  };

  const days = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const startWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startWeekday; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(new Date(year, month, d));
    return cells;
  }, [currentMonth]);

  const tasksByDate = useMemo(() => {
    const map = {};
    tasks.forEach((task) => {
      if (!task.dueDate) return;
      if (!map[task.dueDate]) map[task.dueDate] = [];
      map[task.dueDate].push(task);
    });
    return map;
  }, [tasks]);

  const selectedDayTasks = tasksByDate[selectedDate] || [];

  const handleStatusChange = async (taskId, nextStatus) => {
    setBusy(true);
    try {
      syncTask(await taskService.updateStatus(workspaceId, taskId, nextStatus));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update task status.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTask = async (payload) => {
    setBusy(true);
    try {
      if (editingTask) {
        const updated = await taskService.update(workspaceId, editingTask.id, payload);
        syncTask(updated);
      }
      setFormOpen(false);
      setEditingTask(null);
      await fetchCalendarData();
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await taskService.remove(workspaceId, deleteTarget.id);
      if (selectedTask?.id === deleteTarget.id) setSelectedTask(null);
      setDeleteTarget(null);
      await fetchCalendarData();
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
          <h1 className="text-2xl font-semibold tracking-tight text-[#1E293B]">Calendar</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Real task due dates across {activeAuthWorkspace?.name || 'your workspace'}.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() =>
              setCurrentMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
            }
            aria-label="Previous month"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#1E293B] hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[140px] text-center text-sm font-semibold text-[#1E293B]">
            {formatMonthYear(currentMonth)}
          </span>
          <button
            type="button"
            onClick={() =>
              setCurrentMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
            }
            aria-label="Next month"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#1E293B] hover:bg-slate-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
              setSelectedDate(todayIso);
            }}
            className="px-3 h-9 rounded-lg bg-white border border-[#E2E8F0] text-xs font-medium text-[#1E293B] hover:bg-slate-50"
          >
            Today
          </button>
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
          <button
            type="button"
            onClick={fetchCalendarData}
            className="text-xs font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-[#6366F1]" />
          <p className="text-sm text-[#64748B]">Loading calendar tasks...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Calendar Grid */}
          <div className="xl:col-span-8 bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="grid grid-cols-7 gap-1 mb-2">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="text-center text-[11px] font-semibold uppercase tracking-wider text-[#64748B] py-1"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {days.map((dateObj, idx) => {
                if (!dateObj) {
                  return (
                    <div key={`empty-${idx}`} className="h-16 sm:h-24 rounded-lg bg-slate-50/40" />
                  );
                }

                const iso = toIsoDate(dateObj);
                const dayTasks = tasksByDate[iso] || [];
                const isSelected = iso === selectedDate;
                const isToday = iso === todayIso;

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedDate(iso)}
                    className={cn(
                      'h-16 sm:h-24 rounded-lg border p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors min-w-0',
                      isSelected
                        ? 'border-[#6366F1] bg-indigo-50/60'
                        : 'border-[#E2E8F0] bg-white hover:bg-slate-50'
                    )}
                  >
                    <span
                      className={cn(
                        'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                        isToday
                          ? 'bg-[#6366F1] text-white'
                          : isSelected
                            ? 'text-[#6366F1]'
                            : 'text-[#1E293B]'
                      )}
                    >
                      {dateObj.getDate()}
                    </span>

                    {dayTasks.length > 0 && (
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex sm:hidden items-center gap-1 flex-wrap">
                          {dayTasks.slice(0, 3).map((t) => (
                            <span
                              key={t.id}
                              className={cn(
                                'h-1.5 w-1.5 rounded-full',
                                PRIORITY_DOTS[t.priority] || 'bg-[#6366F1]'
                              )}
                            />
                          ))}
                        </div>
                        <div className="hidden sm:flex flex-col gap-0.5">
                          {dayTasks.slice(0, 2).map((t) => (
                            <span
                              key={t.id}
                              className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] text-[10px] font-medium text-[#1E293B] truncate"
                            >
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 rounded-full shrink-0',
                                  PRIORITY_DOTS[t.priority] || 'bg-[#6366F1]'
                                )}
                              />
                              <span className="truncate">{t.title}</span>
                            </span>
                          ))}
                          {dayTasks.length > 2 && (
                            <span className="text-[10px] font-medium text-[#64748B] pl-1">
                              +{dayTasks.length - 2} more
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Tasks */}
          <div className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
              <CalendarDays className="h-4 w-4 text-[#6366F1]" />
              <h2 className="text-sm font-semibold text-[#1E293B]">
                Due {formatShortDate(selectedDate)}
              </h2>
              <span className="ml-auto px-2 py-0.5 rounded-full bg-slate-100 text-[11px] font-semibold text-[#64748B] tabular-nums">
                {selectedDayTasks.length}
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              {selectedDayTasks.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#64748B]">
                  No tasks due on {formatShortDate(selectedDate)}.
                </p>
              ) : (
                selectedDayTasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => setSelectedTask(task)}
                    className="w-full text-left rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#6366F1]/50 p-3.5 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#1E293B] leading-snug">
                        {task.title}
                      </p>
                      <StatusBadge label={task.priority} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                      <span className="font-medium text-[#6366F1] truncate">
                        {task.project?.title || 'Project'}
                      </span>
                      <StatusBadge label={task.status} showDot />
                    </div>
                  </button>
                ))
              )}
            </div>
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
        mode="edit"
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
