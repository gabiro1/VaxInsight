import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform } from "react-native";

import { endAllSessions } from "../utils/endAllSessions";
import { api } from "../api/client";
import { notificationDeviceStorageKey } from "../utils/notificationDevice";
import { formatErrorForLog } from "../utils/errors";

const ACCESS_TOKEN_KEY = "VaxInfo.access_token";
const REFRESH_TOKEN_KEY = "VaxInfo.refresh_token";
const PENDING_EMAIL_VERIFICATION_KEY = "VaxInfo.pending_email_verification";

const AuthContext = createContext(null);

// SecureStore has no browser implementation, so Expo web uses its local storage adapter.
const authStorage =
  Platform.OS === "web"
    ? {
        getItemAsync: (key) => AsyncStorage.getItem(key),
        setItemAsync: (key, value) => AsyncStorage.setItem(key, value),
        deleteItemAsync: (key) => AsyncStorage.removeItem(key),
      }
    : SecureStore;

async function clearStoredTokens() {
  await Promise.all([
    authStorage.deleteItemAsync(ACCESS_TOKEN_KEY),
    authStorage.deleteItemAsync(REFRESH_TOKEN_KEY),
  ]);
}

async function clearRegisteredNotificationDevice(currentSession) {
  const userId = currentSession?.user?.id;
  if (!userId) return;

  const storageKey = notificationDeviceStorageKey(userId);
  try {
    const deviceId = await AsyncStorage.getItem(storageKey);
    if (deviceId && currentSession.accessToken) {
      try {
        await api.deleteNotificationDevice(
          currentSession.accessToken,
          deviceId,
        );
      } catch (error) {
        console.warn(
          formatErrorForLog(
            error,
            "[VaxInfo] Notification-device cleanup failed:",
          ),
        );
        // Local sign-out must still remove the device association when the session expired.
      }
    }
    await AsyncStorage.removeItem(storageKey);
  } catch (error) {
    console.warn(
      formatErrorForLog(error, "[VaxInfo] Notification cleanup failed:"),
    );
    // Notification cleanup must not prevent local sign-out.
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [initializationError, setInitializationError] = useState(null);
  const [initializationAttempt, setInitializationAttempt] = useState(0);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [pendingEmailVerification, setPendingEmailVerification] =
    useState(null);
  const [pendingAuthDestination, setPendingAuthDestination] = useState(null);
  const sessionRef = useRef(null);
  const refreshPromiseRef = useRef(null);
  const sessionVersionRef = useRef(0);

  const setActiveSession = useCallback((nextSession) => {
    sessionVersionRef.current += 1;
    sessionRef.current = nextSession;
    setSession(nextSession);
  }, []);

  const persistPendingEmailVerification = useCallback(async (email) => {
    setPendingEmailVerification(email);
    if (email) {
      await authStorage.setItemAsync(PENDING_EMAIL_VERIFICATION_KEY, email);
    } else {
      await authStorage.deleteItemAsync(PENDING_EMAIL_VERIFICATION_KEY);
    }
  }, []);

  const storeTokens = useCallback(async (tokens) => {
    await Promise.all([
      authStorage.setItemAsync(ACCESS_TOKEN_KEY, tokens.access_token),
      tokens.refresh_token
        ? authStorage.setItemAsync(REFRESH_TOKEN_KEY, tokens.refresh_token)
        : Promise.resolve(),
    ]);
  }, []);

  const loadProfile = useCallback(
    async (accessToken, refreshToken) => {
      try {
        const user = await api.getMe(accessToken);
        return { accessToken, refreshToken, user };
      } catch (error) {
        if (error.status !== 401 || !refreshToken) throw error;
        const refreshed = await api.refresh(refreshToken);
        await storeTokens(refreshed);
        const user = await api.getMe(refreshed.access_token);
        return {
          accessToken: refreshed.access_token,
          refreshToken: refreshed.refresh_token || refreshToken,
          user,
        };
      }
    },
    [storeTokens],
  );

  const establishSession = useCallback(
    async (tokens) => {
      await storeTokens(tokens);
      try {
        const user = await api.getMe(tokens.access_token);
        setActiveSession({
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          user,
        });
        setSessionExpired(false);
        await persistPendingEmailVerification(null);
      } catch (error) {
        await clearStoredTokens();
        setActiveSession(null);
        throw error;
      }
    },
    [persistPendingEmailVerification, setActiveSession, storeTokens],
  );

  useEffect(() => {
    let active = true;
    setInitializationError(null);

    Promise.all([
      authStorage.getItemAsync(ACCESS_TOKEN_KEY),
      authStorage.getItemAsync(REFRESH_TOKEN_KEY),
      authStorage.getItemAsync(PENDING_EMAIL_VERIFICATION_KEY),
    ])
      .then(async ([accessToken, refreshToken, pendingEmail]) => {
        if (!accessToken) {
          if (active && pendingEmail) setPendingEmailVerification(pendingEmail);
          return;
        }
        try {
          const nextSession = await loadProfile(accessToken, refreshToken);
          if (active) {
            setActiveSession(nextSession);
            if (pendingEmail) await persistPendingEmailVerification(null);
          }
        } catch (error) {
          console.error(
            formatErrorForLog(
              error,
              "[VaxInfo] Stored session restore failed:",
            ),
          );
          await clearStoredTokens();
          if (active && error?.status !== 401) setInitializationError(error);
          if (active && pendingEmail) setPendingEmailVerification(pendingEmail);
        }
      })
      .catch((error) => {
        if (!active) return;
        console.error(
          formatErrorForLog(error, "[VaxInfo] App initialization failed:"),
        );
        setInitializationError(error);
      })
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, [
    initializationAttempt,
    loadProfile,
    persistPendingEmailVerification,
    setActiveSession,
  ]);

  const signIn = useCallback(
    async (credentials) => {
      const tokens = await api.login(credentials);
      await establishSession(tokens);
    },
    [establishSession],
  );

  const register = useCallback((details) => api.register(details), []);

  const beginAuthentication = useCallback((destination) => {
    if (!destination?.name) return;
    setPendingAuthDestination({
      name: destination.name,
      params: destination.params || undefined,
    });
  }, []);

  const clearPendingAuthentication = useCallback(() => {
    setPendingAuthDestination(null);
  }, []);

  const retryInitialization = useCallback(() => {
    setReady(false);
    setInitializationError(null);
    setInitializationAttempt((current) => current + 1);
  }, []);

  const consumePendingAuthentication = useCallback(() => {
    const destination = pendingAuthDestination;
    setPendingAuthDestination(null);
    return destination;
  }, [pendingAuthDestination]);

  const verifyEmail = useCallback(
    async (details) => {
      const tokens = await api.verifyEmail(details);
      await establishSession(tokens);
    },
    [establishSession],
  );

  const refreshSession = useCallback(async () => {
    const currentSession = sessionRef.current;
    if (!currentSession?.refreshToken) throw new Error("No refresh token");
    const sessionVersion = sessionVersionRef.current;

    if (!refreshPromiseRef.current) {
      refreshPromiseRef.current = (async () => {
        const tokens = await api.refresh(currentSession.refreshToken);
        if (
          sessionVersion !== sessionVersionRef.current ||
          !sessionRef.current
        ) {
          throw new Error("Session changed while refreshing");
        }
        await storeTokens(tokens);
        if (
          sessionVersion !== sessionVersionRef.current ||
          !sessionRef.current
        ) {
          if (!sessionRef.current) await clearStoredTokens();
          throw new Error("Session changed while refreshing");
        }
        const nextSession = {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token || currentSession.refreshToken,
          user: currentSession.user,
        };
        setActiveSession(nextSession);
        setSessionExpired(false);
        return nextSession.accessToken;
      })().finally(() => {
        refreshPromiseRef.current = null;
      });
    }

    return refreshPromiseRef.current;
  }, [setActiveSession, storeTokens]);

  const authenticatedRequest = useCallback(
    async (operation) => {
      const currentSession = sessionRef.current;
      if (!currentSession?.accessToken) throw new Error("No active session");

      try {
        return await operation(currentSession.accessToken);
      } catch (error) {
        if (error.status !== 401) throw error;
        if (!currentSession.refreshToken) {
          setSessionExpired(true);
          throw error;
        }

        try {
          const accessToken = await refreshSession();
          try {
            return await operation(accessToken);
          } catch (retryError) {
            if (retryError.status === 401) setSessionExpired(true);
            throw retryError;
          }
        } catch (refreshError) {
          if (refreshError.status === 401) setSessionExpired(true);
          throw refreshError;
        }
      }
    },
    [refreshSession],
  );

  const acceptInvitation = useCallback(
    async (details) => {
      const tokens = await api.acceptInvitation(details);
      await establishSession(tokens);
    },
    [establishSession],
  );

  const refreshProfile = useCallback(async () => {
    if (!sessionRef.current?.accessToken) return;
    const user = await authenticatedRequest((token) => api.getMe(token));
    const currentSession = sessionRef.current;
    if (currentSession) setActiveSession({ ...currentSession, user });
    return user;
  }, [authenticatedRequest, setActiveSession]);

  const changePassword = useCallback(
    async (details) => {
      const result = await authenticatedRequest((token) =>
        api.changePassword(token, details),
      );
      await clearStoredTokens();
      setActiveSession(null);
      setSessionExpired(false);
      return result;
    },
    [authenticatedRequest, setActiveSession],
  );

  const updateProfile = useCallback(
    async (details) => {
      const currentSession = sessionRef.current;
      const currentEmail = currentSession?.user?.email?.trim().toLowerCase();
      const nextEmail = details.email?.trim().toLowerCase();
      const user = await authenticatedRequest((token) =>
        api.updateProfile(token, details),
      );

      if (nextEmail && nextEmail !== currentEmail) {
        await clearStoredTokens();
        setActiveSession(null);
        setSessionExpired(false);
        await persistPendingEmailVerification(nextEmail);
      } else if (currentSession) {
        setActiveSession({ ...currentSession, user });
      }

      return user;
    },
    [authenticatedRequest, persistPendingEmailVerification, setActiveSession],
  );

  const deleteAccount = useCallback(async () => {
    const result = await authenticatedRequest((token) =>
      api.deleteAccount(token),
    );
    await clearStoredTokens();
    setActiveSession(null);
    setSessionExpired(false);
    await persistPendingEmailVerification(null);
    return result;
  }, [authenticatedRequest, persistPendingEmailVerification, setActiveSession]);

  const finishSignOut = useCallback(async () => {
    await clearStoredTokens();
    setActiveSession(null);
    setSessionExpired(false);
    setPendingAuthDestination(null);
    await persistPendingEmailVerification(null);
  }, [persistPendingEmailVerification, setActiveSession]);

  const signOutAll = useCallback(async () => {
    const owner = sessionRef.current?.user?.id;
    await endAllSessions(() => authenticatedRequest(token => api.logoutAll(token)), async () => {
      if (sessionRef.current?.user?.id !== owner) return;
      await clearRegisteredNotificationDevice(sessionRef.current);
      if (sessionRef.current?.user?.id === owner) await finishSignOut();
    });
  }, [authenticatedRequest, finishSignOut]);

  const signOut = useCallback(async () => {
    const currentSession = sessionRef.current;
    await clearRegisteredNotificationDevice(currentSession);
    if (currentSession?.refreshToken && currentSession?.accessToken) {
      try {
        await api.logout(
          currentSession.refreshToken,
          currentSession.accessToken,
        );
      } catch (error) {
        console.warn(
          formatErrorForLog(error, "[VaxInfo] Server sign-out failed:"),
        );
        // Local sign-out must still complete if the server session has expired.
      }
    }
    await finishSignOut();
  }, [finishSignOut]);

  const value = useMemo(
    () => ({
      session,
      user: session?.user || null,
      isAdministrator: session?.user?.role === "administrator",
      ready,
      initializationError,
      retryInitialization,
      sessionExpired,
      pendingAuthDestination,
      pendingEmailVerification,
      authenticatedRequest,
      beginAuthentication,
      clearPendingAuthentication,
      consumePendingAuthentication,
      signIn,
      register,
      verifyEmail,
      acceptInvitation,
      refreshProfile,
      changePassword,
      updateProfile,
      deleteAccount,
      signOutAll,
      signOut,
    }),
    [
      acceptInvitation,
      authenticatedRequest,
      beginAuthentication,
      changePassword,
      clearPendingAuthentication,
      consumePendingAuthentication,
      deleteAccount,
      initializationError,
      pendingAuthDestination,
      pendingEmailVerification,
      ready,
      refreshProfile,
      register,
      retryInitialization,
      session,
      sessionExpired,
      signIn,
      signOutAll,
      signOut,
      updateProfile,
      verifyEmail,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
