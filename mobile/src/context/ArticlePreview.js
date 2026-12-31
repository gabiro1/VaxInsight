import { createContext, useContext, useEffect, useState } from "react";
import { AppState, View } from "react-native";
import { api } from "../api/client";
import { AppText } from "../components/AppText";
import { InputField } from "../components/InputField";
import { PrimaryButton, TextButton } from "../components/PrimaryButton";
import { useTheme } from "./ThemeContext";
import { useAuth } from "./AuthContext";

const Preview = createContext(null);
export const useArticlePreview = () => useContext(Preview);

export function ArticlePreviewProvider({ children }) {
  const { user } = useAuth();
  const owner = user?.id || "guest";
  const [bundle, setBundle] = useState(null);
  useEffect(() => { setBundle(null); }, [owner]);
  useEffect(() => {
    if (!bundle) return;
    const remaining = () => bundle.expires_at * 1000 - Date.now();
    const timer = setTimeout(() => setBundle(null), Math.max(0, remaining()));
    const subscription = AppState.addEventListener("change", () => {
      if (remaining() <= 0) setBundle(null);
    });
    return () => { clearTimeout(timer); subscription.remove(); };
  }, [bundle]);
  const articles = bundle?.owner === owner ? bundle.articles : null;
  return <Preview.Provider value={{ articles, unlock: data => setBundle({ ...data, owner }), close: () => setBundle(null) }}>
    {children}
  </Preview.Provider>;
}

export function PreviewControl() {
  const { articles, unlock, close } = useArticlePreview();
  const { colors } = useTheme();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function open() {
    setBusy(true);
    setError("");
    try {
      const data = await api.previewArticles(code.trim().toUpperCase());
      if (!data?.articles?.length || !data.expires_at) throw new Error();
      unlock(data);
      setCode("");
    } catch (e) {
      setError(e.status === 403 ? "Invalid or expired preview code." :
        "Preview unavailable. Check the local development API and preview code.");
    } finally {
      setBusy(false);
    }
  }
  if (articles) return <View>
    <AppText variant="card" style={{color: colors.accentText}}>Private preview · {articles.length} English drafts</AppText>
    <AppText>Medical review pending. For editorial review only.</AppText>
    <TextButton label="Exit preview" onPress={close} />
  </View>;
  return <View style={{gap: 10}}>
    <AppText variant="card">Private article preview</AppText>
    <InputField label="Local review code" value={code} onChangeText={setCode} error={error}
      autoCapitalize="characters" autoCorrect={false} secureTextEntry onSubmitEditing={open} />
    <PrimaryButton label="Preview vaccine articles" disabled={!code.trim()} loading={busy} onPress={open} />
  </View>;
}
