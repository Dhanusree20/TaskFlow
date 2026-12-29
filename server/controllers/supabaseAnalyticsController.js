import { serializeProfile } from './supabaseAuthController.js';
import { TASK_PRIORITIES, TASK_STATUSES } from './supabaseTaskController.js';

function getTodayDateOnlyUTC() {
  return new Date().toISOString().slice(0, 10);
}

function formatDateOnly(value) {
  if (!value) return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function getLastSixMonthBuckets() {
  const now = new Date();
  const buckets = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    buckets.push({ key, month: label, created: 0, completed: 0 });
  }
  return buckets;
}

function buildMonthlyTrend(tasks) {
  const buckets = getLastSixMonthBuckets();
  const map = new Map(buckets.map((b) => [b.key, b]));

  for (const task of tasks) {
    if (task.created_at) {
      const cDate = new Date(task.created_at);
      const cKey = `${cDate.getUTCFullYear()}-${String(cDate.getUTCMonth() + 1).padStart(2, '0')}`;
      if (map.has(cKey)) map.get(cKey).created += 1;
    }
    if (task.status === 'Completed' && task.updated_at) {
      const uDate = new Date(task.updated_at);
      const uKey = `${uDate.getUTCFullYear()}-${String(uDate.getUTCMonth() + 1).padStart(2, '0')}`;
      if (map.has(uKey)) map.get(uKey).completed += 1;
    }
  }

  return buckets.map(({ month, created, completed }) => ({ month, created, completed }));
}

function computeSummaryAndBreakdowns(projects, tasks) {
  const todayStr = getTodayDateOnlyUTC();

  const totalProjects = projects.length;
  const activeProjects = projects.filter(
    (p) => p.status === 'Active' || p.status === 'At Risk'
  ).length;
  const completedProjects = projects.filter((p) => p.status === 'Completed').length;

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const pendingTasks = totalTasks - completedTasks;
  const overdueTasks = tasks.filter((t) => {
    const due = formatDateOnly(t.due_date);
    return t.status !== 'Completed' && Boolean(due) && due < todayStr;
  }).length;
  const completionPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const taskCountByProject = new Map();
  for (const task of tasks) {
    const pid = task.project_id;
    if (!pid) continue;
    if (!taskCountByProject.has(pid)) {
      taskCountByProject.set(pid, { total: 0, completed: 0 });
    }
    const entry = taskCountByProject.get(pid);
    entry.total += 1;
    if (task.status === 'Completed') entry.completed += 1;
  }

  const tasksByStatus = TASK_STATUSES.map((name) => ({
    name,
    value: tasks.filter((t) => t.status === name).length,
  }));

  const tasksByPriority = TASK_PRIORITIES.map((priority) => ({
    priority,
    count: tasks.filter((t) => t.priority === priority).length,
  }));

  const projectProgress = projects.map((p) => {
    const counts = taskCountByProject.get(p.id) || { total: 0, completed: 0 };
    const progress = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0;
    return {
      id: p.id,
      title: p.title,
      status: p.status,
      priority: p.priority,
      progress,
      completed: counts.completed,
      total: counts.total,
    };
  });

  return {
    stats: {
      totalProjects,
      activeProjects,
      completedProjects,
      totalTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
      completionPercentage,
    },
    taskCountByProject,
    tasksByStatus,
    tasksByPriority,
    projectProgress,
  };
}

function serializeRecentActivity(notifications, tasks, projects) {
  const items = [];

  for (const task of [...tasks]
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
    .slice(0, 5)) {
    const actor = task.creator ? serializeProfile(task.creator) : null;
    items.push({
      id: `task-${task.id}`,
      actor,
      action: task.status === 'Completed' ? 'completed' : `updated (${task.status})`,
      target: task.title,
      project: task.project?.title || 'Project',
      timestamp: task.updated_at,
      tone:
        task.status === 'Completed'
          ? 'success'
          : task.status === 'In Review'
            ? 'warning'
            : 'primary',
    });
  }

  for (const proj of [...projects]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 3)) {
    const actor = proj.manager ? serializeProfile(proj.manager) : null;
    items.push({
      id: `proj-${proj.id}`,
      actor,
      action: 'created project',
      target: proj.title,
      project: proj.status,
      timestamp: proj.created_at,
      tone: 'primary',
    });
  }

  for (const ntf of notifications.slice(0, 2)) {
    const actor = ntf.actor ? serializeProfile(ntf.actor) : null;
    if (actor) {
      items.push({
        id: `ntf-${ntf.id}`,
        actor,
        action: ntf.type === 'TASK_COMPLETED' ? 'completed' : 'updated',
        target: ntf.title.replace(/^(Assigned|Status updated|Completed|Due soon):\s*/i, ''),
        project: ntf.message,
        timestamp: ntf.created_at,
        tone: ntf.type === 'TASK_COMPLETED' ? 'success' : 'warning',
      });
    }
  }

  items.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const seen = new Set();
  const deduped = [];
  for (const item of items) {
    const key = `${item.action}:${item.target}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= 6) break;
  }

  return deduped;
}

export const getDashboard = async (req, res, next) => {
  try {
    const workspaceId = req.workspace.id;

    // All three queries run through user-scoped req.supabase under PostgreSQL RLS.
    // Notifications returned here are strictly scoped to recipient_id = auth.uid().
    const [projectsResult, tasksResult, notificationsResult] = await Promise.all([
      req.supabase
        .from('projects')
        .select(
          'id, workspace_id, title, description, status, priority, start_date, due_date, created_at, manager:profiles!projects_manager_id_fkey(id, name, email, avatar_color, created_at), project_members(user:profiles(id, name, email, avatar_color, created_at))'
        )
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false }),
      req.supabase
        .from('tasks')
        .select(
          'id, project_id, title, status, priority, due_date, created_at, updated_at, project:projects(id, title, status), task_assignees(user:profiles(id, name, email, avatar_color, created_at)), creator:profiles!tasks_created_by_fkey(id, name, email, avatar_color, created_at)'
        )
        .eq('workspace_id', workspaceId),
      req.supabase
        .from('notifications')
        .select(
          'id, type, title, message, created_at, actor:profiles!notifications_actor_id_fkey(id, name, email, avatar_color, created_at)'
        )
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    if (projectsResult.error) return next(projectsResult.error);
    if (tasksResult.error) return next(tasksResult.error);
    if (notificationsResult.error) return next(notificationsResult.error);

    const projects = projectsResult.data || [];
    const tasks = tasksResult.data || [];
    const recentNotifications = notificationsResult.data || [];

    const { stats, taskCountByProject, tasksByStatus, projectProgress } =
      computeSummaryAndBreakdowns(projects, tasks);

    const recentProjects = projects.slice(0, 4).map((p) => {
      const counts = taskCountByProject.get(p.id) || { total: 0, completed: 0 };
      const progress = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0;
      return {
        id: p.id,
        workspaceId: p.workspace_id,
        title: p.title,
        description: p.description,
        status: p.status,
        priority: p.priority,
        startDate: formatDateOnly(p.start_date),
        dueDate: formatDateOnly(p.due_date),
        progress,
        taskStats: counts,
        manager: p.manager ? serializeProfile(p.manager) : null,
        members: Array.isArray(p.project_members)
          ? p.project_members
              .map((entry) => (entry?.user ? serializeProfile(entry.user) : null))
              .filter(Boolean)
          : [],
      };
    });

    const userId = req.profile.id;
    const myTasks = tasks
      .filter((t) => (t.task_assignees || []).some((entry) => entry?.user?.id === userId))
      .sort((a, b) => {
        if (a.status === 'Completed' && b.status !== 'Completed') return 1;
        if (a.status !== 'Completed' && b.status === 'Completed') return -1;
        const aDue = formatDateOnly(a.due_date);
        const bDue = formatDateOnly(b.due_date);
        if (!aDue && !bDue) return 0;
        if (!aDue) return 1;
        if (!bDue) return -1;
        return aDue.localeCompare(bDue);
      })
      .slice(0, 5)
      .map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: formatDateOnly(t.due_date),
        project: t.project ? { id: t.project.id, title: t.project.title } : null,
        assignedTo: (t.task_assignees || [])
          .map((entry) => (entry?.user ? serializeProfile(entry.user) : null))
          .filter(Boolean),
      }));

    const upcomingDeadlines = tasks
      .filter((t) => t.status !== 'Completed' && Boolean(formatDateOnly(t.due_date)))
      .sort((a, b) => formatDateOnly(a.due_date).localeCompare(formatDateOnly(b.due_date)))
      .slice(0, 5)
      .map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: formatDateOnly(t.due_date),
        project: t.project ? { id: t.project.id, title: t.project.title } : null,
      }));

    const completionTrend = buildMonthlyTrend(tasks);
    const recentActivity = serializeRecentActivity(recentNotifications, tasks, projects);

    return res.status(200).json({
      status: 'success',
      stats,
      tasksByStatus,
      projectProgress,
      recentProjects,
      myTasks,
      upcomingDeadlines,
      completionTrend,
      recentActivity,
    });
  } catch (error) {
    return next(error);
  }
};

export const getReports = async (req, res, next) => {
  try {
    const workspaceId = req.workspace.id;

    const [projectsResult, tasksResult, membersResult] = await Promise.all([
      req.supabase
        .from('projects')
        .select('id, title, status, priority')
        .eq('workspace_id', workspaceId),
      req.supabase
        .from('tasks')
        .select(
          'id, project_id, priority, status, due_date, created_at, updated_at, task_assignees(user_id)'
        )
        .eq('workspace_id', workspaceId),
      req.supabase
        .from('workspace_members')
        .select(
          'role, created_at, user:profiles!workspace_members_user_id_fkey(id, name, email, avatar_color, created_at)'
        )
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: true }),
    ]);

    if (projectsResult.error) return next(projectsResult.error);
    if (tasksResult.error) return next(tasksResult.error);
    if (membersResult.error) return next(membersResult.error);

    const projects = projectsResult.data || [];
    const tasks = tasksResult.data || [];
    const memberships = membersResult.data || [];

    const { stats, tasksByStatus, tasksByPriority, projectProgress } =
      computeSummaryAndBreakdowns(projects, tasks);

    const completedVsPending = [
      { name: 'Completed', value: stats.completedTasks },
      { name: 'Pending', value: stats.pendingTasks },
    ];

    const teamDistribution = memberships
      .filter((m) => Boolean(m.user))
      .map((m) => {
        const uid = m.user.id;
        const assignedTasks = tasks.filter((t) =>
          (t.task_assignees || []).some((entry) => entry?.user_id === uid)
        );
        const completed = assignedTasks.filter((t) => t.status === 'Completed').length;
        return {
          userId: uid,
          name: m.user.name,
          role: m.role,
          assigned: assignedTasks.length,
          completed,
          pending: assignedTasks.length - completed,
        };
      });

    const monthlyTrend = buildMonthlyTrend(tasks);

    return res.status(200).json({
      status: 'success',
      stats,
      tasksByStatus,
      tasksByPriority,
      completedVsPending,
      projectProgress,
      teamDistribution,
      monthlyTrend,
    });
  } catch (error) {
    return next(error);
  }
};
