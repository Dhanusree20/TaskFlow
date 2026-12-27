import { createContext, useContext, useMemo, useState } from 'react';
import {
  DEMO_ACTIVITIES,
  DEMO_COMPLETION_TREND,
  DEMO_CURRENT_USER,
  DEMO_MEMBERS,
  DEMO_NOTIFICATIONS,
  DEMO_PROJECTS,
  DEMO_TASKS,
  DEMO_WORKSPACES,
  TASK_STATUSES,
} from '../data/demoData.js';

const WorkspaceContext = createContext(null);

const DEFAULT_SETTINGS = {
  emailDigest: true,
  deadlineReminders: true,
  mentionAlerts: true,
  compactMode: false,
  defaultView: 'dashboard',
};

export function WorkspaceProvider({ children }) {
  const [workspaces, setWorkspaces] = useState(DEMO_WORKSPACES);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(DEMO_WORKSPACES[0].id);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [tasks, setTasks] = useState(DEMO_TASKS);
  const [notifications, setNotifications] = useState(DEMO_NOTIFICATIONS);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0],
    [workspaces, activeWorkspaceId]
  );

  const workspaceMembers = useMemo(
    () => DEMO_MEMBERS.filter((m) => m.workspaceIds.includes(activeWorkspaceId)),
    [activeWorkspaceId]
  );

  const workspaceProjects = useMemo(
    () => DEMO_PROJECTS.filter((p) => p.workspaceId === activeWorkspaceId),
    [activeWorkspaceId]
  );

  const workspaceTasks = useMemo(
    () => tasks.filter((t) => t.workspaceId === activeWorkspaceId),
    [tasks, activeWorkspaceId]
  );

  const workspaceActivities = useMemo(
    () => DEMO_ACTIVITIES.filter((a) => a.workspaceId === activeWorkspaceId),
    [activeWorkspaceId]
  );

  const workspaceNotifications = useMemo(
    () => notifications.filter((n) => n.workspaceId === activeWorkspaceId),
    [notifications, activeWorkspaceId]
  );

  const unreadCount = useMemo(
    () => workspaceNotifications.filter((n) => !n.read).length,
    [workspaceNotifications]
  );

  const selectedProject = useMemo(
    () => DEMO_PROJECTS.find((p) => p.id === selectedProjectId) || null,
    [selectedProjectId]
  );

  const completionTrend = useMemo(
    () => DEMO_COMPLETION_TREND[activeWorkspaceId] || [],
    [activeWorkspaceId]
  );

  const stats = useMemo(() => {
    const totalProjects = workspaceProjects.length;
    const activeProjects = workspaceProjects.filter(
      (p) => p.status === 'Active' || p.status === 'At Risk'
    ).length;
    const tasksInProgress = workspaceTasks.filter(
      (t) => t.status === 'In Progress' || t.status === 'In Review'
    ).length;
    const completedTasks = workspaceTasks.filter((t) => t.status === 'Completed').length;

    return {
      totalProjects,
      activeProjects,
      tasksInProgress,
      completedTasks,
    };
  }, [workspaceProjects, workspaceTasks]);

  const tasksByStatus = useMemo(() => {
    return TASK_STATUSES.map((status) => ({
      name: status,
      value: workspaceTasks.filter((t) => t.status === status).length,
    }));
  }, [workspaceTasks]);

  const getMemberById = (memberId) =>
    DEMO_MEMBERS.find((m) => m.id === memberId) || DEMO_CURRENT_USER;

  const getProjectById = (projectId) =>
    DEMO_PROJECTS.find((p) => p.id === projectId) || null;

  const switchWorkspace = (workspaceId) => {
    setActiveWorkspaceId(workspaceId);
    setSelectedProjectId(null);
    setSearchQuery('');
  };

  const updateWorkspaceName = (newName) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setWorkspaces((prev) =>
      prev.map((w) =>
        w.id === activeWorkspaceId
          ? {
              ...w,
              name: trimmed,
              initials: trimmed
                .split(/\s+/)
                .slice(0, 2)
                .map((word) => word[0]?.toUpperCase() || '')
                .join(''),
            }
          : w
      )
    );
  };

  const toggleTaskCompletion = (taskId) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          status: t.status === 'Completed' ? 'In Progress' : 'Completed',
        };
      })
    );
  };

  const moveTaskStatus = (taskId, nextStatus) => {
    if (!TASK_STATUSES.includes(nextStatus)) return;
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)));
  };

  const markNotificationRead = (notificationId) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) =>
      prev.map((n) => (n.workspaceId === activeWorkspaceId ? { ...n, read: true } : n))
    );
  };

  const updateSettings = (patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const resetPreviewData = () => {
    setWorkspaces(DEMO_WORKSPACES);
    setTasks(DEMO_TASKS);
    setNotifications(DEMO_NOTIFICATIONS);
    setSettings(DEFAULT_SETTINGS);
  };

  const value = {
    currentUser: DEMO_CURRENT_USER,
    workspaces,
    activeWorkspace,
    activeWorkspaceId,
    switchWorkspace,
    updateWorkspaceName,
    sidebarCollapsed,
    toggleSidebar: () => setSidebarCollapsed((c) => !c),
    mobileMenuOpen,
    setMobileMenuOpen,
    searchQuery,
    setSearchQuery,
    workspaceMembers,
    workspaceProjects,
    workspaceTasks,
    workspaceActivities,
    workspaceNotifications,
    unreadCount,
    completionTrend,
    stats,
    tasksByStatus,
    selectedProject,
    setSelectedProjectId,
    getMemberById,
    getProjectById,
    toggleTaskCompletion,
    moveTaskStatus,
    markNotificationRead,
    markAllNotificationsRead,
    settings,
    updateSettings,
    resetPreviewData,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside a WorkspaceProvider');
  }
  return ctx;
}
