import { useState } from 'react';
import { Check, Plus, Trash2, Loader2 } from 'lucide-react';
import ProgressBar from './ProgressBar.jsx';
import { cn } from '../utils/formatters.js';

export default function SubtaskList({
  subtasks = [],
  canToggle = false,
  canManage = false,
  busy = false,
  onAdd,
  onToggle,
  onDelete,
}) {
  const [newTitle, setNewTitle] = useState('');

  const total = subtasks.length;
  const completed = subtasks.filter((s) => s.completed).length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  const handleAdd = async (e) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed || !onAdd) return;
    await onAdd(trimmed);
    setNewTitle('');
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
          Subtasks ({completed}/{total})
        </h3>
        <span className="text-xs font-semibold text-[#1E293B] tabular-nums">{percentage}%</span>
      </div>

      {total > 0 && (
        <ProgressBar
          value={percentage}
          variant={percentage === 100 ? 'success' : 'primary'}
          size="sm"
        />
      )}

      {total === 0 ? (
        <p className="text-xs text-[#64748B] py-2">No subtasks added yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-xl border border-[#E2E8F0] overflow-hidden">
          {subtasks.map((sub) => (
            <li
              key={sub.id}
              className="flex items-center gap-3 px-3 py-2.5 bg-white hover:bg-slate-50 transition-colors"
            >
              <button
                type="button"
                disabled={!canToggle || busy}
                onClick={() => onToggle?.(sub.id, !sub.completed)}
                aria-label={
                  sub.completed
                    ? `Mark subtask "${sub.title}" incomplete`
                    : `Mark subtask "${sub.title}" complete`
                }
                aria-pressed={sub.completed}
                className={cn(
                  'inline-flex h-4.5 w-4.5 items-center justify-center rounded border transition-colors shrink-0',
                  sub.completed
                    ? 'bg-[#16A34A] border-[#16A34A] text-white'
                    : 'bg-white border-slate-300 hover:border-[#6366F1]',
                  (!canToggle || busy) && 'opacity-60 cursor-not-allowed'
                )}
              >
                {sub.completed && <Check className="h-3 w-3 stroke-[2.5]" />}
              </button>

              <span
                className={cn(
                  'text-sm flex-1 min-w-0 break-words',
                  sub.completed ? 'line-through text-slate-400' : 'text-[#1E293B]'
                )}
              >
                {sub.title}
              </span>

              {canManage && onDelete && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDelete(sub.id)}
                  aria-label={`Delete subtask "${sub.title}"`}
                  className="p-1 rounded text-slate-400 hover:text-[#EF4444] hover:bg-red-50 disabled:opacity-50 transition-colors shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canManage && onAdd && (
        <form onSubmit={handleAdd} className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add a subtask..."
            maxLength={120}
            aria-label="New subtask title"
            className="flex-1 h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] placeholder:text-[#64748B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
          />
          <button
            type="submit"
            disabled={busy || !newTitle.trim()}
            className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-50 text-xs font-medium text-white transition-colors shrink-0"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Add
          </button>
        </form>
      )}
    </div>
  );
}
