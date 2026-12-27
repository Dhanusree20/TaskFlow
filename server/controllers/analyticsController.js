import Project from '../models/Project.js';
import Task, { TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import WorkspaceMember from '../models/WorkspaceMember.js';
import Notification from '../models/Notification.js';

function getStartOfTodayUTC() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function formatDateOnly(value) {
  if (!value) return null;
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
    if (task.createdAt) {
      const cDate = new Date(task.createdAt);
      const cKey = `${cDate.getUTCFullYear()}-${String(cDate.getUTCMonth() + 1).padStart(2, '0')}`;
      if (map.has(cKey)) map.get(cKey).created += 1;
    }
    if (task.status === 'Completed' && task.updatedAt) {
      const uDate = new Date(task.updatedAt);
      const uKey = `${uDate.getUTCFullYear()}-${String(uDate.getUTCMonth() + 1).padStart(2, '0')}`;
      if (map.has(uKey)) map.get(uKey).completed += 1;
    }
  }

  return buckets.map(({ month, created, completed }) => ({ month, created, completed }));
}

function computeSummaryAndBreakdowns(projects, tasks) {
  const today = getStartOfTodayUTC();

  const totalProjects = projects.length;
  const activeProjects = projects.filter(
    (p) => p.status === 'Active' || p.status === 'At Risk'
  ).length;
  const completedProjects = projects.filter((p) => p.status === 'Completed').length;

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const pendingTasks = totalTasks - completedTasks;
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) < today
  ).length;
  const completionPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const taskCountByProject = new Map();
  for (const task of tasks) {
    const pid = task.project?._id ? task.project._id.toString() : task.project?.toString();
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
    const pid = p._id.toString();
    const counts = taskCountByProject.get(pid) || { total: 0, completed: 0 };
    const progress = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0;
    return {
      id: pid,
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

  for (const task of [...tasks].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 5)) {
    const actor = task.createdBy?.toSafeObject ? task.createdBy.toSafeObject() : null;
    items.push({
      id: `task-${task._id.toString()}`,
      actor,
      action: task.status === 'Completed' ? 'completed' : `updated (${task.status})`,
      target: task.title,
      project: task.project?.title || 'Project',
      timestamp: task.updatedAt,
      tone: task.status === 'Completed' ? 'success' : task.status === 'In Review' ? 'warning' : 'primary',
    });
  }

  for (const proj of [...projects].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 3)) {
    const actor = proj.manager?.toSafeObject ? proj.manager.toSafeObject() : null;
    items.push({
      id: `proj-${proj._id.toString()}`,
      actor,
      action: 'created project',
      target: proj.title,
      project: proj.status,
      timestamp: proj.createdAt,
      tone: 'primary',
    });
  }

  for (const ntf of notifications.slice(0, 2)) {
    const actor = ntf.actor?.toSafeObject ? ntf.actor.toSafeObject() : null;
    if (actor) {
      items.push({
        id: `ntf-${ntf._id.toString()}`,
        actor,
        action: ntf.type === 'TASK_COMPLETED' ? 'completed' : 'updated',
        target: ntf.title.replace(/^(Assigned|Status updated|Completed|Due soon):\s*/i, ''),
        project: ntf.message,
        timestamp: ntf.createdAt,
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
    const workspaceId = req.workspace._id;

    const [projects, tasks, recentNotifications] = await Promise.all([
      Project.find({ workspace: workspaceId })
        .populate('manager', 'name email avatarColor createdAt')
        .populate('members', 'name email avatarColor createdAt')
        .sort({ createdAt: -1 }),
      Task.find({ workspace: workspaceId })
        .populate('project', 'title status')
        .populate('assignedTo', 'name email avatarColor createdAt')
        .populate('createdBy', 'name email avatarColor createdAt'),
      Notification.find({ workspace: workspaceId })
        .populate('actor', 'name email avatarColor createdAt')
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    const { stats, taskCountByProject, tasksByStatus, projectProgress } =
      computeSummaryAndBreakdowns(projects, tasks);

    const recentProjects = projects.slice(0, 4).map((p) => {
      const pid = p._id.toString();
      const counts = taskCountByProject.get(pid) || { total: 0, completed: 0 };
      const progress = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0;
      return {
        id: pid,
        workspaceId: p.workspace.toString(),
        title: p.title,
        description: p.description,
        status: p.status,
        priority: p.priority,
        startDate: formatDateOnly(p.startDate),
        dueDate: formatDateOnly(p.dueDate),
        progress,
        taskStats: counts,
        manager: p.manager?.toSafeObject ? p.manager.toSafeObject() : null,
        members: Array.isArray(p.members)
          ? p.members.map((m) => (m?.toSafeObject ? m.toSafeObject() : null)).filter(Boolean)
          : [],
      };
    });

    const userIdStr = req.user._id.toString();
    const myTasks = tasks
      .filter((t) =>
        (t.assignedTo || []).some((u) => (u?._id ? u._id.toString() : u?.toString()) === userIdStr)
      )
      .sort((a, b) => {
        if (a.status === 'Completed' && b.status !== 'Completed') return 1;
        if (a.status !== 'Completed' && b.status === 'Completed') return -1;
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate) - new Date(b.dueDate);
      })
      .slice(0, 5)
      .map((t) => ({
        id: t._id.toString(),
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: formatDateOnly(t.dueDate),
        project: t.project ? { id: t.project._id.toString(), title: t.project.title } : null,
        assignedTo: (t.assignedTo || [])
          .map((u) => (u?.toSafeObject ? u.toSafeObject() : null))
          .filter(Boolean),
      }));

    const upcomingDeadlines = tasks
      .filter((t) => t.status !== 'Completed' && t.dueDate)
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 5)
      .map((t) => ({
        id: t._id.toString(),
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: formatDateOnly(t.dueDate),
        project: t.project ? { id: t.project._id.toString(), title: t.project.title } : null,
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
    const workspaceId = req.workspace._id;

    const [projects, tasks, memberships] = await Promise.all([
      Project.find({ workspace: workspaceId }).select('title status priority'),
      Task.find({ workspace: workspaceId })
        .select('project assignedTo priority status dueDate createdAt updatedAt'),
      WorkspaceMember.find({ workspace: workspaceId })
        .populate('user', 'name email avatarColor createdAt')
        .sort({ createdAt: 1 }),
    ]);

    const { stats, tasksByStatus, tasksByPriority, projectProgress } =
      computeSummaryAndBreakdowns(projects, tasks);

    const completedVsPending = [
      { name: 'Completed', value: stats.completedTasks },
      { name: 'Pending', value: stats.pendingTasks },
    ];

    const teamDistribution = memberships
      .filter((m) => Boolean(m.user))
      .map((m) => {
        const uid = m.user._id.toString();
        const assignedTasks = tasks.filter((t) =>
          (t.assignedTo || []).some((id) => id.toString() === uid)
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
