import { useEffect, useRef, useState } from 'react';
import { Building2, Loader2, AlertCircle, X } from 'lucide-react';

export default function CreateWorkspaceModal({ open, onClose, onCreate }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setDescription('');
    setError('');
    setSubmitting(false);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose?.();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();

    if (trimmedName.length < 2) {
      setError('Workspace name must be at least 2 characters.');
      return;
    }
    if (trimmedName.length > 80) {
      setError('Workspace name must be at most 80 characters.');
      return;
    }
    if (trimmedDescription.length > 240) {
      setError('Description must be at most 240 characters.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onCreate({ name: trimmedName, description: trimmedDescription });
      onClose?.();
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Unable to create workspace. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-workspace-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={() => !submitting && onClose?.()}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl shadow-xl p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 border border-indigo-100 text-[#6366F1] shrink-0">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <h2 id="create-workspace-title" className="text-base font-semibold text-[#1E293B]">
                Create New Workspace
              </h2>
              <p className="text-xs text-[#64748B]">
                Start a separate tenant-isolated workspace for your team.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-lg text-[#64748B] hover:text-[#1E293B] hover:bg-slate-100 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2.5 text-sm text-[#EF4444]"
          >
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="new-workspace-name"
              className="block text-sm font-medium text-[#1E293B] mb-1.5"
            >
              Workspace name <span className="text-[#EF4444]">*</span>
            </label>
            <input
              ref={inputRef}
              id="new-workspace-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={submitting}
              placeholder="e.g., Acme Product Team"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25 focus:border-[#6366F1] disabled:bg-slate-50"
            />
          </div>

          <div>
            <label
              htmlFor="new-workspace-description"
              className="block text-sm font-medium text-[#1E293B] mb-1.5"
            >
              Description <span className="text-xs font-normal text-[#64748B]">(optional)</span>
            </label>
            <textarea
              id="new-workspace-description"
              rows={2}
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={submitting}
              placeholder="Brief note about what this workspace manages"
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25 focus:border-[#6366F1] resize-none disabled:bg-slate-50"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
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
            disabled={submitting || name.trim().length < 2}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-sm font-medium text-white shadow-xs disabled:opacity-60 transition-colors"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Create
          </button>
        </div>
      </form>
    </div>
  );
}
