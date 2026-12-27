import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, FolderKanban, CheckSquare, Users, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { projectService } from '../services/projectService.js';
import { taskService } from '../services/taskService.js';

export default function SearchBar() {
  const { activeAuthWorkspace } = useAuth();
  const workspaceId = activeAuthWorkspace?.id;

  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);

  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setFocused(false);
      }
    };
    const handleKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setFocused(true);
      } else if (e.key === 'Escape') {
        setFocused(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || !workspaceId) {
      setResults(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const [projects, tasks, members] = await Promise.all([
          projectService.list(workspaceId, { search: trimmed }),
          taskService.list(workspaceId, { search: trimmed }),
          projectService.listWorkspaceMembers(workspaceId),
        ]);
        if (cancelled) return;
        const lower = trimmed.toLowerCase();
        setResults({
          projects: projects.slice(0, 4),
          tasks: tasks.slice(0, 5),
          members: members
            .filter(
              (m) =>
                m.user.name.toLowerCase().includes(lower) ||
                m.user.email.toLowerCase().includes(lower)
            )
            .slice(0, 4),
        });
      } catch {
        if (!cancelled) setResults({ projects: [], tasks: [], members: [] });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, workspaceId]);

  const totalResults = results
    ? results.projects.length + results.tasks.length + results.members.length
    : 0;

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#64748B]" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          placeholder="Search projects, tasks, people..."
          aria-label="Global search"
          className="w-full h-9 pl-9 pr-14 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] placeholder:text-[#64748B] focus:outline-none focus:bg-white focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/15 transition-all"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults(null);
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-2.5 p-0.5 rounded text-slate-400 hover:text-[#1E293B]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center absolute right-2.5 px-1.5 py-0.5 text-[10px] font-medium text-[#64748B] bg-white border border-[#E2E8F0] rounded">
            Ctrl K
          </kbd>
        )}
      </div>

      {focused && query.trim() && (
        <div className="absolute left-0 right-0 mt-2 bg-white border border-[#E2E8F0] rounded-xl shadow-lg z-40 overflow-hidden max-h-96 overflow-y-auto">
          {loading ? (
            <div className="px-4 py-6 flex items-center justify-center gap-2 text-xs text-[#64748B]">
              <Loader2 className="h-4 w-4 animate-spin text-[#6366F1]" />
              Searching workspace...
            </div>
          ) : totalResults === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-[#64748B]">
              No matches found for &ldquo;{query}&rdquo;
            </div>
          ) : (
            <div className="py-2 divide-y divide-slate-100">
              {results?.projects.length > 0 && (
                <div className="px-2 pb-2">
                  <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Projects
                  </p>
                  {results.projects.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setFocused(false);
                        navigate('/projects');
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-slate-50 transition-colors"
                    >
                      <FolderKanban className="h-4 w-4 text-[#6366F1] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#1E293B] truncate">{p.title}</p>
                        <p className="text-xs text-[#64748B] truncate">
                          {p.status} · {p.priority}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results?.tasks.length > 0 && (
                <div className="px-2 py-2">
                  <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Tasks
                  </p>
                  {results.tasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setFocused(false);
                        navigate('/my-tasks');
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-slate-50 transition-colors"
                    >
                      <CheckSquare className="h-4 w-4 text-[#16A34A] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#1E293B] truncate">{t.title}</p>
                        <p className="text-xs text-[#64748B] truncate">
                          {t.status} · {t.priority}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results?.members.length > 0 && (
                <div className="px-2 pt-2">
                  <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Team Members
                  </p>
                  {results.members.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setFocused(false);
                        navigate('/team');
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-slate-50 transition-colors"
                    >
                      <Users className="h-4 w-4 text-[#F59E0B] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#1E293B] truncate">
                          {m.user.name}
                        </p>
                        <p className="text-xs text-[#64748B] truncate">
                          {m.user.email} · {m.role}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
