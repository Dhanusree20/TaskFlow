import api from './api.js';

export const projectService = {
  async list(workspaceId, params = {}) {
    const { data } = await api.get(`/workspaces/${workspaceId}/projects`, { params });
    return data.projects || [];
  },

  async getById(workspaceId, projectId) {
    const { data } = await api.get(`/workspaces/${workspaceId}/projects/${projectId}`);
    return data.project;
  },

  async create(workspaceId, payload) {
    const { data } = await api.post(`/workspaces/${workspaceId}/projects`, payload);
    return data.project;
  },

  async update(workspaceId, projectId, payload) {
    const { data } = await api.put(`/workspaces/${workspaceId}/projects/${projectId}`, payload);
    return data.project;
  },

  async remove(workspaceId, projectId) {
    const { data } = await api.delete(`/workspaces/${workspaceId}/projects/${projectId}`);
    return data;
  },

  async listWorkspaceMembers(workspaceId) {
    const { data } = await api.get(`/workspaces/${workspaceId}/members`);
    return data.members || [];
  },
};
