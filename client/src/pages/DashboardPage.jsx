import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  Activity,
  FolderCheck,
  ListTodo,
  Clock3,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  CalendarClock,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { dashboardService } from '../services/dashboardService.js';
import { taskService } from '../services/taskService.js';
import StatCard from '../components/StatCard.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import ProjectDetailModal from '../components/ProjectDetailModal.jsx';
import AnalyticsSection from '../components/AnalyticsSection.jsx';
import ActivityFeed from '../components/ActivityFeed.jsx';
import TaskItem from '../components/TaskItem.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatShortDate } from '../utils/formatters.js';

function getLocalGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage() {
  const { user, activeAuthWorkspace } = useAuth();
  const workspaceId = activeAuthWorkspace?.id;
  const isAdmin = activeAuthWorkspace?.role === 'ADMIN';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);

  const fetchDashboard = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    setError('');
    try {
      const payload = await dashboardService.getDashboard(workspaceId);
      setData(payload);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleToggleMyTask = async (taskId) => {
    if (!workspaceId || !data) return;
    const task = data.myTasks.find((t) => t.id === taskId);
    if (!task) return;
    const nextStatus = task.status === 'Completed' ? 'In Progress' : 'Completed';
    try {
      await taskService.updateStatus(workspaceId, taskId, nextStatus);
      await fetchDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update task status.');
    }
  };

  const firstName = user?.name?.split(/\s+/)[0] || '';
  const greeting = getLocalGreeting();
  const stats = data?.stats || {
    totalProjects: 0,
    activeProjects: 0,
    completedProjects: 0,
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    overdueTasks: 0,
    completionPercentage: 0,
  };

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#1E293B]">
            {greeting}{firstName ? `, ${firstName}` : ''}! Welcome back.
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Here&apos;s what&apos;s happening in{' '}
            <span className="font-medium text-[#1E293B]">
              {activeAuthWorkspace?.name || 'your workspace'}
            </span>{' '}
            today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/kanban"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#E2E8F0] text-sm font-medium text-[#1E293B] hover:bg-slate-50 transition-colors"
          >
            Open Kanban Board
          </Link>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-sm font-medium text-white shadow-xs transition-colors"
          >
            Explore Projects
            <ArrowRight className="h-4 w-4" />
          </Link>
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
          <button type="button" onClick={fetchDashboard} className="text-xs font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-[#6366F1]" />
          <p className="text-sm text-[#64748B]">Loading workspace metrics...</p>
        </div>
      ) : (
        <>
          {/* Statistics Cards (2 clean rows of 4 on xl) */}
          <section
            aria-label="Workspace statistics"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
          >
            <StatCard
              label="Total Projects"
              value={stats.totalProjects}
              sublabel="In active workspace"
              icon={FolderKanban}
              tone="primary"
            />
            <StatCard
              label="Active Projects"
              value={stats.activeProjects}
              sublabel="Active or at risk"
              icon={Activity}
              tone="warning"
            />
            <StatCard
              label="Completed Projects"
              value={stats.completedProjects}
              sublabel="Finished initiatives"
              icon={FolderCheck}
              tone="success"
            />
            <StatCard
              label="Completion Rate"
              value={`${stats.completionPercentage}%`}
              sublabel={`${stats.completedTasks} of ${stats.totalTasks} tasks`}
              icon={TrendingUp}
              tone="success"
              trendTone="positive"
            />
            <StatCard
              label="Total Tasks"
              value={stats.totalTasks}
              sublabel="Across all projects"
              icon={ListTodo}
              tone="primary"
            />
            <StatCard
              label="Completed Tasks"
              value={stats.completedTasks}
              sublabel="Marked done"
              icon={CheckCircle2}
              tone="success"
            />
            <StatCard
              label="Pending Tasks"
              value={stats.pendingTasks}
              sublabel="To do, in progress, review"
              icon={Clock3}
              tone="warning"
            />
            <StatCard
              label="Overdue Tasks"
              value={stats.overdueTasks}
              sublabel="Past due and open"
              icon={AlertTriangle}
              tone={stats.overdueTasks > 0 ? 'danger' : 'primary'}
            />
          </section>

          {/* Task Analytics (Recharts) */}
          <section aria-label="Task analytics" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#1E293B]">Task Analytics</h2>
              <Link
                to="/reports"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:text-[#4F46E5]"
              >
                Full reports
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <AnalyticsSection
              completionTrend={data?.completionTrend || []}
              tasksByStatus={data?.tasksByStatus || []}
              projects={data?.projectProgress || []}
            />
          </section>

          {/* Project Overview */}
          <section aria-label="Project overview" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#1E293B]">Project Overview</h2>
                <p className="text-xs text-[#64748B]">
                  Live progress calculated from MongoDB tasks
                </p>
              </div>
              <Link
                to="/projects"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:text-[#4F46E5]"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {(!data?.recentProjects || data.recentProjects.length === 0) ? (
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center">
                <p className="text-sm font-medium text-[#1E293B]">No projects yet</p>
                <p className="mt-1 text-xs text-[#64748B]">
                  {isAdmin
                    ? 'Create your first project to start tracking deliverables and metrics.'
                    : 'Your workspace admin has not created any projects yet.'}
                </p>
                {isAdmin && (
                  <Link
                    to="/projects"
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-xs font-medium text-white"
                  >
                    Go to Projects
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {data.recentProjects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    members={project.members}
                    onSelect={() => setSelectedProject(project)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Operational Row */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* My Tasks */}
            <div className="xl:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-base font-semibold text-[#1E293B]">My Tasks</h2>
                  <p className="text-xs text-[#64748B]">Assigned to {user?.name}</p>
                </div>
                <Link
                  to="/my-tasks"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:text-[#4F46E5]"
                >
                  View all
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {(!data?.myTasks || data.myTasks.length === 0) ? (
                  <p className="py-8 text-center text-sm text-[#64748B]">
                    No tasks assigned to you in this workspace yet.
                  </p>
                ) : (
                  data.myTasks.map((task) => (
                    <TaskItem
                      key={task.id}
                      task={task}
                      projectName={task.project?.title}
                      onToggle={handleToggleMyTask}
                      compact
                    />
                  ))
                )}
              </div>
            </div>

            {/* Upcoming Deadlines */}
            <div className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-base font-semibold text-[#1E293B]">Upcoming Deadlines</h2>
                  <p className="text-xs text-[#64748B]">Open items sorted by due date</p>
                </div>
                <Link
                  to="/calendar"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:text-[#4F46E5]"
                >
                  Calendar
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="space-y-2.5">
                {(!data?.upcomingDeadlines || data.upcomingDeadlines.length === 0) ? (
                  <p className="py-8 text-center text-sm text-[#64748B]">
                    No upcoming deadlines.
                  </p>
                ) : (
                  data.upcomingDeadlines.map((task) => (
                    <Link
                      key={task.id}
                      to="/my-tasks"
                      className="w-full text-left flex items-start justify-between gap-3 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#6366F1]/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#1E293B] truncate">{task.title}</p>
                        <div className="mt-1 flex items-center gap-2 text-xs text-[#64748B]">
                          <CalendarClock className="h-3.5 w-3.5 text-[#6366F1] shrink-0" />
                          <span>{formatShortDate(task.dueDate)}</span>
                          {task.project?.title && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{task.project.title}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <StatusBadge label={task.priority} className="shrink-0" />
                    </Link>
                  ))
                )}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="xl:col-span-3 bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-[#1E293B]">Recent Activity</h2>
                <p className="text-xs text-[#64748B]">Latest workspace updates</p>
              </div>
              <ActivityFeed activities={data?.recentActivity || []} />
            </div>
          </section>
        </>
      )}

      <ProjectDetailModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        canManage={false}
      />
    </div>
  );
}
