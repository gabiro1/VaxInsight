import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Toast } from "../components/Toast";
import { getErrorMessage } from "../utils/errors";
import { subscribeToastEvents } from "../utils/toastEvents";
import { useLanguage } from "./LanguageContext";

const ToastContext = createContext(null);
const EMPTY_TOAST = Object.freeze({ showToast: () => false, dismissToast: () => {} });

const DEDUPE_MS = 1200;
const GENERIC_SUPPRESS_MS = 3000;
const MAX_RECENT_MESSAGES = 60;

// Navigation info never interrupts confirmations; screen-specific errors win
// over generic API errors, which win over generic mutation confirmations.
const PRIORITY = { navigation: 1, generic: 2, specific: 3, error: 4 };

function resolvePriority(tone, generic, explicit) {
  if (explicit !== undefined) return explicit;
  if (generic) return PRIORITY.generic;
  if (tone === "error") return PRIORITY.error;
  if (tone === "info") return PRIORITY.navigation;
  return PRIORITY.specific;
}

function ToastApiBridge() {
  const { t } = useLanguage();
  const { showToast } = useToast();

  useEffect(
    () =>
      subscribeToastEvents((event) => {
        if (event.type === "api:error") {
          showToast(getErrorMessage(event.error, t), {
            tone: "error",
            priority: PRIORITY.specific,
          });
        } else if (event.type === "api:success") {
          showToast(event.method === "POST" ? t.toastSent : t.toastSaved, {
            tone: "success",
            generic: true,
            priority: PRIORITY.generic,
          });
        }
      }),
    [showToast, t],
  );

  return null;
}

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const activeRef = useRef(null);
  const recentRef = useRef(new Map());
  const lastSpecificAtRef = useRef(0);

  const dismissToast = useCallback(() => {
    activeRef.current = null;
    setToast(null);
  }, []);

  const showToast = useCallback((message, options = {}) => {
    if (!message || typeof message !== "string") return false;

    const {
      tone = "success",
      generic = false,
      dedupe = true,
      duration,
      priority: explicitPriority,
    } = options;
    const priority = resolvePriority(tone, generic, explicitPriority);
    const active = activeRef.current;
    const activePriority = active?.priority || 0;
    const now = Date.now();

    if (priority < activePriority) return false;
    if (priority === PRIORITY.navigation && activePriority === PRIORITY.navigation) return false;
    if (generic && now - lastSpecificAtRef.current < GENERIC_SUPPRESS_MS) return false;
    if (dedupe && now - (recentRef.current.get(message) || 0) < DEDUPE_MS) return false;

    recentRef.current.set(message, now);
    if (recentRef.current.size > MAX_RECENT_MESSAGES) {
      for (const [key, at] of recentRef.current) {
        if (now - at > GENERIC_SUPPRESS_MS * 2) recentRef.current.delete(key);
      }
    }
    if (!generic) lastSpecificAtRef.current = now;

    const next = { id: `${now}-${Math.random()}`, message, tone, priority, duration };
    activeRef.current = next;
    setToast(next);
    return true;
  }, []);

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [dismissToast, showToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastApiBridge />
      {toast ? (
        <Toast
          key={toast.id}
          message={toast.message}
          tone={toast.tone}
          duration={toast.duration}
          onDismiss={dismissToast}
        />
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext) || EMPTY_TOAST;
}

export { PRIORITY as TOAST_PRIORITY };
