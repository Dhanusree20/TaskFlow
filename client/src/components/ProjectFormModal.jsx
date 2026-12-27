import { useEffect, useState } from 'react';
import { X, Loader2, AlertCircle, Check } from 'lucide-react';
import { cn } from '../utils/formatters.js';

const STATUS_OPTIONS = ['Planning', 'Active', 'At Risk', 'Completed'];
const PRIORITY_OPTIONS = ['Low', 'Medium', 'High'];

export default function ProjectFormModal({
  open,
  mode = 'create',
  initialProject = null,
  workspaceMembers = [],
  currentUserId,
  submitting = false,
  onClose,
  onSubmit,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('Planning');
  const [priority, setPriority] = useState('Medium');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [managerId, setManagerId] = useState('');
  const [memberIds, setMemberIds] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;

    if (mode === 'edit' && initialProject) {
      setTitle(initialProject.title || '');
      setDescription(initialProject.description || '');
      setStatus(initialProject.status || 'Planning');
      setPriority(initialProject.priority || 'Medium');
      setStartDate(initialProject.startDate || '');
      setDueDate(initialProject.dueDate || '');
      setManagerId(initialProject.manager?.id || currentUserId || '');
      setMemberIds(
        Array.isArray(initialProject.members)
          ? initialProject.members.map((m) => m.id)
          : []
      );
    } else {
      const defaultManager = currentUserId || workspaceMembers[0]?.user?.id || '';
      setTitle('');
      setDescription('');
      setStatus('Planning');
      setPriority('Medium');
      setStartDate('');
      setDueDate('');
      setManagerId(defaultManager);
      setMemberIds(defaultManager ? [defaultManager] : []);
    }
    setError('');
  }, [open, mode, initialProject, currentUserId, workspaceMembers]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose?.();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const toggleMember = (userId) => {
    if (userId === managerId) return; // Manager is always included
    setMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleManagerChange = (nextManagerId) => {
    setManagerId(nextManagerId);
    setMemberIds((prev) =>
      prev.includes(nextManagerId) ? prev : [...prev, nextManagerId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (title.trim().length < 2) {
      setError('Project title must be at least 2 characters.');
      return;
    }
    if (startDate && dueDate && dueDate < startDate) {
      setError('Due date cannot be earlier than start date.');
      return;
    }

    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        startDate: startDate || null,
        dueDate: dueDate || null,
        manager: managerId || undefined,
        members: [...new Set([managerId, ...memberIds].filter(Boolean))],
      });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to save project.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-form-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={() => !submitting && onClose?.()}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-xl max-h-[90vh] bg-white border border-[#E2E8F0] rounded-2xl shadow-xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 id="project-form-title" className="text-lg font-semibold text-[#1E293B]">
              {mode === 'edit' ? 'Edit Project' : 'Create New Project'}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {mode === 'edit'
                ? 'Update project details, team assignment, and schedule.'
                : 'Add a new workspace project saved directly to MongoDB.'}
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

          <div>
            <label
              htmlFor="project-title"
              className="block text-sm font-medium text-[#1E293B] mb-1.5"
            >
              Project Title <span className="text-[#EF4444]">*</span>
            </label>
            <input
              id="project-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Customer Onboarding Portal"
              maxLength={120}
              className="w-full h-10 px-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/15"
            />
          </div>

          <div>
            <label
              htmlFor="project-description"
              className="block text-sm font-medium text-[#1E293B] mb-1.5"
            >
              Description
            </label>
            <textarea
              id="project-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the project goals, scope, and deliverables..."
              maxLength={1000}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/15 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="project-status"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Status
              </label>
              <select
                id="project-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="project-priority"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Priority
              </label>
              <select
                id="project-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              >
                {PRIORITY_OPTIONS.map((opt) => (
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
                htmlFor="project-start-date"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Start Date
              </label>
              <input
                id="project-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              />
            </div>

            <div>
              <label
                htmlFor="project-due-date"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Due Date
              </label>
              <input
                id="project-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
              />
            </div>
          </div>

          {workspaceMembers.length > 0 && (
            <>
              <div>
                <label
                  htmlFor="project-manager"
                  className="block text-sm font-medium text-[#1E293B] mb-1.5"
                >
                  Project Manager
                </label>
                <select
                  id="project-manager"
                  value={managerId}
                  onChange={(e) => handleManagerChange(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
                >
                  {workspaceMembers.map((entry) => (
                    <option key={entry.user.id} value={entry.user.id}>
                      {entry.user.name} ({entry.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <p className="block text-sm font-medium text-[#1E293B] mb-1.5">
                  Project Members
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-1">
                  {workspaceMembers.map((entry) => {
                    const isManager = entry.user.id === managerId;
                    const checked = isManager || memberIds.includes(entry.user.id);
                    return (
                      <button
                        key={entry.user.id}
                        type="button"
                        disabled={isManager}
                        onClick={() => toggleMember(entry.user.id)}
                        className={cn(
                          'flex items-center gap-2.5 p-2 rounded-lg border text-left transition-colors',
                          checked
                            ? 'bg-indigo-50 border-indigo-200'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-slate-100',
                          isManager && 'cursor-default opacity-90'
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
                            {isManager ? 'Manager' : entry.role}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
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
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-sm font-medium text-white disabled:opacity-60 transition-colors"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'edit' ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
