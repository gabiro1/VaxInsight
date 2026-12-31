import { View } from "react-native";
import { useChatConsent } from "../context/ChatConsentContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { ConsentField } from "../screens/PolicyScreen";
import { AppText } from "./AppText";
import { InlineNotice } from "./InlineNotice";
import { SettingsGroup } from "./SettingsGroup";
import { TextButton } from "./PrimaryButton";

export function ChatPreferences({ guest = false, embedded = false, navigation }) {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const { ready, saving, externalAI, update, error } = useChatConsent();
  const content = (
    <View style={{ padding: 16, gap: 10 }}>
      <AppText style={{ color: colors.secondaryText }}>
        {guest ? "These choices apply to anyone using guest mode on this device." :
          "These choices are saved for your account on this device."}
      </AppText>
      {error && <InlineNotice message={error === "load"
        ? "Could not load your preference. External AI is off."
        : "Could not save your preference. External AI is off for now. Please retry."} />}
      {!ready ? <AppText>{t.loading}</AppText> : <>
        <ConsentField kind="external" checked={externalAI} disabled={saving}
          onChange={value => update({ externalAI: value })} />
      </>}
      {guest && <View style={{ flexDirection: "row", gap: 20, flexWrap: "wrap" }}>
        <TextButton label={t.privacyPolicy} onPress={() => navigation.navigate("Policy", { section: "privacy" })} />
        <TextButton label="Terms and conditions" onPress={() => navigation.navigate("Policy", { section: "terms" })} />
      </View>}
    </View>
  );
  return embedded ? content : <SettingsGroup label="Vaccine chat">{content}</SettingsGroup>;
}
