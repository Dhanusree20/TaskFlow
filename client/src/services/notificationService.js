import api from './api.js';

export const notificationService = {
  async list(workspaceId, limit = 30) {
    const { data } = await api.get(`/workspaces/${workspaceId}/notifications`, {
      params: { limit },
    });
    return data;
  },

  async getUnreadCount(workspaceId) {
    const { data } = await api.get(`/workspaces/${workspaceId}/notifications/unread-count`);
    return data.unreadCount || 0;
  },

  async markRead(workspaceId, notificationId) {
    const { data } = await api.patch(
      `/workspaces/${workspaceId}/notifications/${notificationId}/read`
    );
    return data.notification;
  },

  async markAllRead(workspaceId) {
    const { data } = await api.patch(`/workspaces/${workspaceId}/notifications/read-all`);
    return data;
  },

  async remove(workspaceId, notificationId) {
    const { data } = await api.delete(`/workspaces/${workspaceId}/notifications/${notificationId}`);
    return data;
  },
};
