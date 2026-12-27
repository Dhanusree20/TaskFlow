import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  LayoutGrid,
  List,
  Calendar,
  Search,
  Loader2,
  AlertCircle,
  FolderKanban,
  ArrowUpDown,
  Building2,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { projectService } from '../services/projectService.js';
import ProjectCard from '../components/ProjectCard.jsx';
import ProjectDetailModal from '../components/ProjectDetailModal.jsx';
import ProjectFormModal from '../components/ProjectFormModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import AvatarStack from '../components/AvatarStack.jsx';
import { cn, formatShortDate } from '../utils/formatters.js';

const STATUS_FILTERS = ['All', 'Planning', 'Active', 'At Risk', 'Completed'];
const PRIORITY_FILTERS = ['All', 'High', 'Medium', 'Low'];
const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'dueDate', label: 'Due Date' },
  { value: 'priority', label: 'Priority' },
  { value: 'title', label: 'Title (A–Z)' },
];

export default function ProjectsPage() {
  const { user, workspaces, activeAuthWorkspace, switchAuthWorkspace } = useAuth();
  const workspaceId = activeAuthWorkspace?.id;
  const isAdmin = activeAuthWorkspace?.role === 'ADMIN';

  const [projects, setProjects] = useState([]);
  const [workspaceMembers, setWorkspaceMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('grid');

  const [selectedProject, setSelectedProject] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState('create');
  const [editingProject, setEditingProject] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Debounce search input before hitting backend
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const fetchProjects = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    setError('');
    try {
      const [projectList, memberList] = await Promise.all([
        projectService.list(workspaceId, {
          search: debouncedSearch.trim() || undefined,
          status: statusFilter !== 'All' ? statusFilter : undefined,
          priority: priorityFilter !== 'All' ? priorityFilter : undefined,
          sort: sortBy,
        }),
        projectService.listWorkspaceMembers(workspaceId),
      ]);
      setProjects(projectList);
      setWorkspaceMembers(memberList);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load workspace projects.');
    } finally {
      setLoading(false);
    }
  }, [workspaceId, debouncedSearch, statusFilter, priorityFilter, sortBy]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleOpenCreate = () => {
    setFormMode('create');
    setEditingProject(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (project) => {
    setSelectedProject(null);
    setFormMode('edit');
    setEditingProject(project);
    setFormOpen(true);
  };

  const handleSaveProject = async (payload) => {
    if (!workspaceId) return;
    setSubmitting(true);
    try {
      if (formMode === 'edit' && editingProject) {
        await projectService.update(workspaceId, editingProject.id, payload);
      } else {
        await projectService.create(workspaceId, payload);
      }
      setFormOpen(false);
      setEditingProject(null);
      await fetchProjects();
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!workspaceId || !deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await projectService.remove(workspaceId, deleteTarget.id);
      if (selectedProject?.id === deleteTarget.id) setSelectedProject(null);
      setDeleteTarget(null);
      await fetchProjects();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete project.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleSelectProject = async (projectId) => {
    if (!workspaceId) return;
    const local = projects.find((p) => p.id === projectId) || null;
    setSelectedProject(local);
    try {
      const fresh = await projectService.getById(workspaceId, projectId);
      setSelectedProject(fresh);
    } catch {
      // Keep local snapshot if background refresh fails
    }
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
                    setSelectedProject(null);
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
          <h1 className="text-2xl font-semibold tracking-tight text-[#1E293B]">Projects</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Real MongoDB-backed projects for {activeAuthWorkspace?.name || 'your workspace'}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-lg bg-white border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors',
                viewMode === 'grid'
                  ? 'bg-indigo-50 text-[#6366F1]'
                  : 'text-[#64748B] hover:text-[#1E293B]'
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors',
                viewMode === 'list'
                  ? 'bg-indigo-50 text-[#6366F1]'
                  : 'text-[#64748B] hover:text-[#1E293B]'
              )}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-sm font-medium text-white shadow-xs transition-colors"
            >
              <Plus className="h-4 w-4" />
              New Project
            </button>
          )}
        </div>
      </div>

      {/* Controls: search, status, priority, sort */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects by title or description..."
              aria-label="Search projects"
              className="w-full h-9 pl-9 pr-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#1E293B] placeholder:text-[#64748B] focus:outline-none focus:bg-white focus:border-[#6366F1]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#6366F1]"
            >
              {PRIORITY_FILTERS.map((p) => (
                <option key={p} value={p}>
                  {p === 'All' ? 'All Priorities' : `${p} Priority`}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
              <ArrowUpDown className="h-3.5 w-3.5 text-[#64748B]" />
              <select
                aria-label="Sort projects"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-transparent text-xs font-medium text-[#1E293B] focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Sort: {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          {STATUS_FILTERS.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={cn(
                  'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors',
                  active
                    ? 'bg-[#6366F1] text-white border-[#6366F1]'
                    : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#1E293B]'
                )}
              >
                {status}
              </button>
            );
          })}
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
            onClick={fetchProjects}
            className="text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading / Empty / Content */}
      {loading ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-[#6366F1]" />
          <p className="text-sm text-[#64748B]">Loading projects...</p>
        </div>
      ) : projects.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-[#6366F1]">
            <FolderKanban className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-[#1E293B]">
            {search || statusFilter !== 'All' || priorityFilter !== 'All'
              ? 'No projects match your filters'
              : 'No projects in this workspace yet'}
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            {isAdmin
              ? 'Create your first project to start organizing team deliverables.'
              : 'Ask a workspace administrator to create a project.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-2.5">
            {(search || statusFilter !== 'All' || priorityFilter !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('All');
                  setPriorityFilter('All');
                }}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-[#E2E8F0] text-[#1E293B] hover:bg-slate-50"
              >
                Clear filters
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-sm font-medium text-white"
              >
                <Plus className="h-4 w-4" />
                Create Project
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              members={project.members}
              onSelect={handleSelectProject}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <table className="w-full min-w-[780px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-5">Project</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4 w-40">Progress</th>
                <th className="py-3 px-4">Team</th>
                <th className="py-3 px-4">Due Date</th>
                {isAdmin && <th className="py-3 px-5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects.map((project) => (
                <tr
                  key={project.id}
                  onClick={() => handleSelectProject(project.id)}
                  className="hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-5">
                    <p className="text-sm font-semibold text-[#1E293B]">{project.title}</p>
                    <p className="text-xs text-[#64748B] truncate max-w-xs">
                      {project.manager?.name ? `Lead: ${project.manager.name}` : '—'}
                    </p>
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge label={project.status} showDot />
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge label={project.priority} />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <ProgressBar
                        value={project.progress ?? 0}
                        variant={
                          project.status === 'Completed'
                            ? 'success'
                            : project.status === 'At Risk'
                              ? 'danger'
                              : 'primary'
                        }
                      />
                      <span className="text-xs font-semibold text-[#1E293B] tabular-nums w-9 text-right">
                        {project.progress ?? 0}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <AvatarStack members={project.members} max={3} />
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] whitespace-nowrap">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {project.dueDate ? formatShortDate(project.dueDate) : '—'}
                    </span>
                  </td>
                  {isAdmin && (
                    <td
                      className="py-3.5 px-5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(project)}
                          aria-label={`Edit ${project.title}`}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#6366F1] hover:bg-indigo-50 transition-colors"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(project)}
                          aria-label={`Delete ${project.title}`}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#EF4444] hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail Slide-Over (controlled, reusing ProjectDetailModal) */}
      <ProjectDetailModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onEdit={handleOpenEdit}
        onDelete={(proj) => setDeleteTarget(proj)}
        canManage={isAdmin}
      />

      {/* Create / Edit Modal */}
      <ProjectFormModal
        open={formOpen}
        mode={formMode}
        initialProject={editingProject}
        workspaceMembers={workspaceMembers}
        currentUserId={user?.id}
        submitting={submitting}
        onClose={() => {
          if (!submitting) {
            setFormOpen(false);
            setEditingProject(null);
          }
        }}
        onSubmit={handleSaveProject}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project"
        description={
          deleteTarget
            ? `Are you sure you want to permanently delete "${deleteTarget.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Project"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
