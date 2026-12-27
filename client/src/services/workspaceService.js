import api from './api.js';

export const workspaceService = {
  async create(payload) {
    const { data } = await api.post('/workspaces', payload);
    return data.workspace;
  },

  async update(workspaceId, payload) {
    const { data } = await api.patch(`/workspaces/${workspaceId}`, payload);
    return data;
  },

  async listMembers(workspaceId) {
    const { data } = await api.get(`/workspaces/${workspaceId}/members`);
    return data.members || [];
  },

  async inviteMember(workspaceId, payload) {
    const { data } = await api.post(`/workspaces/${workspaceId}/invite`, payload);
    return data;
  },

  async updateMemberRole(workspaceId, memberId, role) {
    const { data } = await api.patch(`/workspaces/${workspaceId}/members/${memberId}/role`, {
      role,
    });
    return data;
  },

  async removeMember(workspaceId, memberId) {
    const { data } = await api.delete(`/workspaces/${workspaceId}/members/${memberId}`);
    return data;
  },
};
