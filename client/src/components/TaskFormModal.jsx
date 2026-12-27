import { useEffect, useState } from 'react';
import { X, Loader2, AlertCircle, Check, Plus, Trash2 } from 'lucide-react';
import { TASK_PRIORITY_OPTIONS, TASK_STATUS_OPTIONS } from './TaskFilters.jsx';
import { cn } from '../utils/formatters.js';

export default function TaskFormModal({
  open,
  mode = 'create',
  initialTask = null,
  projects = [],
  workspaceMembers = [],
  defaultStatus = 'To Do',
  submitting = false,
  onClose,
  onSubmit,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');
  const [assignedTo, setAssignedTo] = useState([]);
  const [priority, setPriority] = useState('Medium');
  const [status, setStatus] = useState(defaultStatus);
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [subtasks, setSubtasks] = useState([]);
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;

    if (mode === 'edit' && initialTask) {
      setTitle(initialTask.title || '');
      setDescription(initialTask.description || '');
      setProjectId(initialTask.project?.id || projects[0]?.id || '');
      setAssignedTo(
        Array.isArray(initialTask.assignedTo) ? initialTask.assignedTo.map((u) => u.id) : []
      );
      setPriority(initialTask.priority || 'Medium');
      setStatus(initialTask.status || 'To Do');
      setStartDate(initialTask.startDate || '');
      setDueDate(initialTask.dueDate || '');
      setSubtasks([]);
    } else {
      setTitle('');
      setDescription('');
      setProjectId(projects[0]?.id || '');
      setAssignedTo([]);
      setPriority('Medium');
      setStatus(defaultStatus || 'To Do');
      setStartDate('');
      setDueDate('');
      setSubtasks([]);
    }
    setSubtaskDraft('');
    setError('');
  }, [open, mode, initialTask, projects, defaultStatus]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose?.();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const toggleAssignee = (userId) => {
    setAssignedTo((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleAddDraftSubtask = () => {
    const trimmed = subtaskDraft.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [...prev, { title: trimmed, completed: false }]);
    setSubtaskDraft('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (title.trim().length < 2) {
      setError('Task title must be at least 2 characters.');
      return;
    }
    if (!projectId) {
      setError('Please select a project for this task.');
      return;
    }
    if (startDate && dueDate && dueDate < startDate) {
      setError('Due date cannot be earlier than start date.');
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      project: projectId,
      assignedTo,
      priority,
      status,
      startDate: startDate || null,
      dueDate: dueDate || null,
    };

    if (mode === 'create') {
      payload.subtasks = subtasks;
    }

    try {
      await onSubmit(payload);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to save task.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-form-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={() => !submitting && onClose?.()}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-xl max-h-[90vh] bg-white border border-[#E2E8F0] rounded-2xl shadow-xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 id="task-form-title" className="text-lg font-semibold text-[#1E293B]">
              {mode === 'edit' ? 'Edit Task' : 'Create New Task'}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {mode === 'edit'
                ? 'Update task details, assignees, schedule, and priority.'
                : 'Assign a task to a workspace project saved in MongoDB.'}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#1E293B] hover:bg-slate-100 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-[#EF4444]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {projects.length === 0 && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
              No projects exist in this workspace yet. Create a project first before adding tasks.
            </div>
          )}

          <div>
            <label htmlFor="task-title" className="block text-sm font-medium text-[#1E293B] mb-1.5">
              Task Title <span className="text-[#EF4444]">*</span>
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Build tenant audit log view"
              maxLength={120}
              className="w-full h-10 px-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/15"
            />
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="block text-sm font-medium text-[#1E293B] mb-1.5"
            >
              Description
            </label>
            <textarea
              id="task-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline requirements, acceptance criteria, or notes..."
              maxLength={2000}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1] resize-none"
            />
          </div>

          <div>
            <label
              htmlFor="task-project"
              className="block text-sm font-medium text-[#1E293B] mb-1.5"
            >
              Project <span className="text-[#EF4444]">*</span>
            </label>
            <select
              id="task-project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
            >
              {projects.length === 0 && <option value="">No projects available</option>}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="task-status"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Status
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              >
                {TASK_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-priority"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              >
                {TASK_PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="task-start-date"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Start Date
              </label>
              <input
                id="task-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              />
            </div>

            <div>
              <label
                htmlFor="task-due-date"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Due Date
              </label>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              />
            </div>
          </div>

          {workspaceMembers.length > 0 && (
            <div>
              <p className="block text-sm font-medium text-[#1E293B] mb-1.5">Assignees</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto p-1">
                {workspaceMembers.map((entry) => {
                  const checked = assignedTo.includes(entry.user.id);
                  return (
                    <button
                      key={entry.user.id}
                      type="button"
                      onClick={() => toggleAssignee(entry.user.id)}
                      className={cn(
                        'flex items-center gap-2.5 p-2 rounded-lg border text-left transition-colors',
                        checked
                          ? 'bg-indigo-50 border-indigo-200'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-slate-100'
                      )}
                    >
                      <span
                        className={cn(
                          'inline-flex h-4 w-4 items-center justify-center rounded border shrink-0',
                          checked
                            ? 'bg-[#6366F1] border-[#6366F1] text-white'
                            : 'bg-white border-slate-300'
                        )}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[2.5]" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-medium text-[#1E293B] truncate">
                          {entry.user.name}
                        </span>
                        <span className="block text-[11px] text-[#64748B] truncate">
                          {entry.role}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'create' && (
            <div>
              <p className="block text-sm font-medium text-[#1E293B] mb-1.5">
                Initial Subtasks (optional)
              </p>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="text"
                  value={subtaskDraft}
                  onChange={(e) => setSubtaskDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddDraftSubtask();
                    }
                  }}
                  placeholder="Enter subtask title and press Add"
                  maxLength={120}
                  className="flex-1 h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
                />
                <button
                  type="button"
                  onClick={handleAddDraftSubtask}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-white border border-[#E2E8F0] text-xs font-medium text-[#1E293B] hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
              {subtasks.length > 0 && (
                <ul className="space-y-1.5">
                  {subtasks.map((sub, idx) => (
                    <li
                      key={`${sub.title}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#1E293B]"
                    >
                      <span className="truncate">{sub.title}</span>
                      <button
                        type="button"
                        onClick={() => setSubtasks((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove subtask"
                        className="text-slate-400 hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white border border-[#E2E8F0] text-sm font-medium text-[#1E293B] hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || projects.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-sm font-medium text-white disabled:opacity-60 transition-colors"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'edit' ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
