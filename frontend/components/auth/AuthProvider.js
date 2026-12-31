"use client";

import { clearAnalysis } from "../../lib/analysisDraft";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { api, clearPreferences, ApiError, getApiErrorMessage, request } from "../../lib/api";

const SESSION_KEY = "vaxinfo.web.session";
const AuthContext = createContext(null);

function readStoredSession() {
  if (typeof window === "undefined") return null;
  try {
    window.sessionStorage.removeItem("vaxinfo.analysis.text");
    window.sessionStorage.removeItem("vaxinfo.analysis.result");
    const value = window.sessionStorage.getItem(SESSION_KEY);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function saveSession(session) {
  if (typeof window === "undefined") return;
  if (session) {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ access_token: session.access_token, refresh_token: session.refresh_token }));
  } else {
    window.sessionStorage.removeItem(SESSION_KEY);
  }
}

export function AuthProvider({ children }) {
  const [session, setSessionState] = useState(null);
  const [loading, setLoading] = useState(true);
  const sessionRef = useRef(null);

  const setSession = useCallback((nextSession) => {
    clearPreferences();
    clearAnalysis();
    sessionRef.current = nextSession;
    setSessionState(nextSession);
    saveSession(nextSession);
  }, []);

  const establishSession = useCallback(
    async (tokens) => {
      const user = await api.getMe(tokens.access_token);
      setSession({ ...tokens, user });
      return user;
    },
    [setSession],
  );

  const refreshSession = useCallback(async () => {
    const current = sessionRef.current;
    if (!current?.refresh_token) throw new ApiError("Your session has ended.", 401);
    const tokens = await api.refresh(current.refresh_token);
    const next = { ...current, ...tokens };
    const user = await api.getMe(tokens.access_token);
    setSession({ ...next, user });
    return user;
  }, [setSession]);

  useEffect(() => {
    let active = true;
    const stored = readStoredSession();
    sessionRef.current = stored;

    async function restore() {
      if (!stored?.access_token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const user = await api.getMe(stored.access_token);
        if (active) setSession({ ...stored, user });
      } catch (error) {
        if (error?.status === 401 && stored.refresh_token) {
          try {
            const tokens = await api.refresh(stored.refresh_token);
            const user = await api.getMe(tokens.access_token);
            if (active) setSession({ ...stored, ...tokens, user });
          } catch {
            if (active) setSession(null);
          }
        } else if (active) {
          setSession(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    restore();
    return () => {
      active = false;
    };
  }, [setSession]);

  const login = useCallback(
    async (credentials) => establishSession(await api.login(credentials)),
    [establishSession],
  );

  const acceptInvitation = useCallback(
    async (credentials) => establishSession(await api.acceptInvitation(credentials)),
    [establishSession],
  );

  const logout = useCallback(async () => {
    const current = sessionRef.current;
    try {
      if (current?.access_token && current?.refresh_token) {
        await api.logout(current.refresh_token, current.access_token);
      }
    } finally {
      setSession(null);
    }
  }, [setSession]);

  const authorizedRequest = useCallback(
    async (path, options = {}) => {
      const current = sessionRef.current;
      if (!current?.access_token) throw new ApiError("Please sign in to continue.", 401);
      try {
        return await request(path, { ...options, token: current.access_token });
      } catch (error) {
        if (error?.status !== 401 || !current.refresh_token) throw error;
        try {
          await refreshSession();
        } catch {
          setSession(null);
          throw new ApiError("Your session has ended. Please sign in again.", 401);
        }
        const refreshed = sessionRef.current;
        return request(path, { ...options, token: refreshed.access_token });
      }
    },
    [refreshSession, setSession],
  );

  const value = useMemo(
    () => ({
      user: session?.user || null,
      token: session?.access_token || null,
      loading,
      login,
      register: api.register,
      acceptInvitation,
      verifyEmail: async (body) => {
        const tokens = await api.verifyEmail(body);
        await establishSession(tokens);
      },
      logout,
      refreshSession,
      authorizedRequest,
      updateUser: (user) => {
        const current = sessionRef.current;
        if (current) setSession({ ...current, user });
      },
      getErrorMessage: getApiErrorMessage,
    }),
    [acceptInvitation, authorizedRequest, establishSession, loading, login, logout, refreshSession, session, setSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
