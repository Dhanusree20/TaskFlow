import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api.js';
import { supabase } from '../lib/supabase.js';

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

  const refreshAuth = useCallback(
    async (explicitSession = undefined) => {
      if (!supabase) {
        clearSession();
        setLoading(false);
        return null;
      }

      try {
        let session = explicitSession;
        if (session === undefined) {
          const { data } = await supabase.auth.getSession();
          session = data?.session || null;
        }

        if (!session?.access_token) {
          clearSession();
          return null;
        }

        const { data } = await api.get('/auth/me', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });
        applySession(data.user, data.workspaces || []);
        return data;
      } catch (err) {
        if (err.response?.status === 401) {
          await supabase.auth.signOut().catch(() => {});
        }
        clearSession();
        return null;
      } finally {
        setLoading(false);
      }
    },
    [applySession, clearSession]
  );

  useEffect(() => {
    let active = true;

    refreshAuth();

    if (!supabase) {
      return undefined;
    }

    const { data: subscriptionData } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      if (event === 'SIGNED_OUT' || !session?.access_token) {
        clearSession();
        setLoading(false);
        return;
      }

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        refreshAuth(session);
      }
    });

    return () => {
      active = false;
      subscriptionData?.subscription?.unsubscribe();
    };
  }, [refreshAuth, clearSession]);

  const signup = async ({ name, email, password }) => {
    if (!supabase) {
      throw new Error('Supabase authentication is not configured in client environment variables.');
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    // Email confirmation enabled: Supabase returns user without an active session.
    // Do not authenticate or navigate to protected routes until confirmed.
    if (!data?.session) {
      clearSession();
      return {
        requiresEmailConfirmation: true,
        email,
      };
    }

    const hydrated = await refreshAuth(data.session);
    return {
      requiresEmailConfirmation: false,
      ...hydrated,
    };
  };

  const login = async ({ email, password }) => {
    if (!supabase) {
      throw new Error('Supabase authentication is not configured in client environment variables.');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw new Error(error.message);
    }

    const hydrated = await refreshAuth(data.session);
    if (!hydrated) {
      throw new Error('Signed in, but failed to load your TaskFlow profile.');
    }
    return hydrated;
  };

  const logout = async () => {
    try {
      if (supabase) {
        await supabase.auth.signOut();
      }
      await api.post('/auth/logout').catch(() => {});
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
