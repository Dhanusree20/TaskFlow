import api from './api.js';

export const dashboardService = {
  async getDashboard(workspaceId) {
    const { data } = await api.get(`/workspaces/${workspaceId}/dashboard`);
    return data;
  },

  async getReports(workspaceId) {
    const { data } = await api.get(`/workspaces/${workspaceId}/reports`);
    return data;
  },
};
