import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

import {
  isValidFontSizePreference,
  loadFontSizePreference,
  resolveFontScale,
  saveFontSizePreference,
} from "../theme/fontSizePreference";

const FontSizeContext = createContext(null);

export function FontSizeProvider({ children }) {
  const [preference, setPreferenceState] = useState("default");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    loadFontSizePreference(AsyncStorage)
      .then((storedPreference) => {
        if (active) setPreferenceState(storedPreference);
      })
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const setPreference = async (nextPreference) => {
    if (!isValidFontSizePreference(nextPreference)) return;
    setPreferenceState(nextPreference);
    await saveFontSizePreference(AsyncStorage, nextPreference);
  };

  const value = useMemo(
    () => ({
      preference,
      setPreference,
      fontScale: resolveFontScale(preference),
      ready,
    }),
    [preference, ready],
  );

  return <FontSizeContext.Provider value={value}>{children}</FontSizeContext.Provider>;
}

export function useFontSize() {
  const context = useContext(FontSizeContext);
  if (!context) throw new Error("useFontSize must be used inside FontSizeProvider");
  return context;
}
