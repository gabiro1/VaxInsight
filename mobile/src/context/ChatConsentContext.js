import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { chatPreferenceKey, loadChoice, saveChoice } from "../utils/chatConsent.cjs";
import { useAuth } from "./AuthContext";

const ChatConsent = createContext(null);
const pending = { ready: false, externalAI: false };

export function ChatConsentProvider({ children }) {
  const { user } = useAuth();
  const key = chatPreferenceKey(user);
  const [stored, setStored] = useState(pending);
  const state = stored.key === key ? stored : pending;
  const write = useRef(null);

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        await write.current;
        const choice = await loadChoice(AsyncStorage, key);
        if (active) setStored({ key, ...choice, ready: true });
      } catch {
        if (active) setStored({ key, ...pending, ready: true, error: "load" });
      }
    }
    restore();
    return () => { active = false; };
  }, [key]);

  function update(change) {
    if (!state.ready || write.current) return;
    setStored({ ...state, externalAI: false, saving: true, error: null });
    write.current = saveChoice(AsyncStorage, key, { ...state, ...change })
      .then(choice => setStored(current => current.key === key ? { key, ...choice, ready: true } : current))
      .catch(() => setStored(current => current.key === key ? { key, ...pending, ready: true, error: "save" } : current))
      .finally(() => { write.current = null; });
  }

  return <ChatConsent.Provider value={{ ...state, update }}>{children}</ChatConsent.Provider>;
}

export function useChatConsent() {
  return useContext(ChatConsent);
}
