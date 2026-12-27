import api from './api.js';

export const taskService = {
  async list(workspaceId, params = {}) {
    const { data } = await api.get(`/workspaces/${workspaceId}/tasks`, { params });
    return data.tasks || [];
  },

  async listMine(workspaceId, params = {}) {
    const { data } = await api.get(`/workspaces/${workspaceId}/tasks/mine`, { params });
    return data.tasks || [];
  },

  async getById(workspaceId, taskId) {
    const { data } = await api.get(`/workspaces/${workspaceId}/tasks/${taskId}`);
    return data.task;
  },

  async create(workspaceId, payload) {
    const { data } = await api.post(`/workspaces/${workspaceId}/tasks`, payload);
    return data.task;
  },

  async update(workspaceId, taskId, payload) {
    const { data } = await api.put(`/workspaces/${workspaceId}/tasks/${taskId}`, payload);
    return data.task;
  },

  async updateStatus(workspaceId, taskId, status) {
    const { data } = await api.patch(`/workspaces/${workspaceId}/tasks/${taskId}/status`, { status });
    return data.task;
  },

  async remove(workspaceId, taskId) {
    const { data } = await api.delete(`/workspaces/${workspaceId}/tasks/${taskId}`);
    return data;
  },

  async addSubtask(workspaceId, taskId, title) {
    const { data } = await api.post(`/workspaces/${workspaceId}/tasks/${taskId}/subtasks`, { title });
    return data.task;
  },

  async updateSubtask(workspaceId, taskId, subtaskId, payload) {
    const { data } = await api.patch(
      `/workspaces/${workspaceId}/tasks/${taskId}/subtasks/${subtaskId}`,
      payload
    );
    return data.task;
  },

  async deleteSubtask(workspaceId, taskId, subtaskId) {
    const { data } = await api.delete(
      `/workspaces/${workspaceId}/tasks/${taskId}/subtasks/${subtaskId}`
    );
    return data.task;
  },
};
