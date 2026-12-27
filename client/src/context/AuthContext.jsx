import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [workspaces, setWorkspaces] = useState([]);
  const [activeAuthWorkspaceId, setActiveAuthWorkspaceId] = useState(null);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback((nextUser, nextWorkspaces = []) => {
    setUser(nextUser);
    setWorkspaces(nextWorkspaces);
    setActiveAuthWorkspaceId((prev) => {
      if (prev && nextWorkspaces.some((w) => w.id === prev)) return prev;
      return nextWorkspaces[0]?.id || null;
    });
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
    setWorkspaces([]);
    setActiveAuthWorkspaceId(null);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      applySession(data.user, data.workspaces || []);
      return data;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [applySession, clearSession]);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const signup = async ({ name, email, password }) => {
    const { data } = await api.post('/auth/signup', { name, email, password });
    applySession(data.user, data.workspaces || []);
    return data;
  };

  const login = async ({ email, password }) => {
    const { data } = await api.post('/auth/login', { email, password });
    applySession(data.user, data.workspaces || []);
    return data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      clearSession();
    }
  };

  const updateProfile = async (payload) => {
    const { data } = await api.patch('/auth/profile', payload);
    setUser(data.user);
    return data;
  };

  const changePassword = async (payload) => {
    const { data } = await api.patch('/auth/password', payload);
    return data;
  };

  const updateWorkspaceInList = useCallback((updatedWorkspace) => {
    if (!updatedWorkspace?.id) return;
    setWorkspaces((prev) =>
      prev.map((ws) => (ws.id === updatedWorkspace.id ? { ...ws, ...updatedWorkspace } : ws))
    );
  }, []);

  const activeAuthWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeAuthWorkspaceId) || workspaces[0] || null,
    [workspaces, activeAuthWorkspaceId]
  );

  const value = {
    user,
    workspaces,
    activeAuthWorkspace,
    loading,
    isAuthenticated: Boolean(user),
    signup,
    login,
    logout,
    refreshAuth,
    updateProfile,
    changePassword,
    updateWorkspaceInList,
    switchAuthWorkspace: setActiveAuthWorkspaceId,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
