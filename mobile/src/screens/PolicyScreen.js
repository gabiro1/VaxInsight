import { Linking, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppText } from "../components/AppText";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { TextButton } from "../components/PrimaryButton";
import { useTheme } from "../context/ThemeContext";
import { OPERATOR_NAME, OPERATOR_ADDRESS, SUPPORT_EMAIL } from "../config";
import policies from "../policies.json";

export function PolicyScreen({ navigation, route }) {
  const { colors } = useTheme();
  const section = route.params?.section || "privacy";
  const [title, sections] = policies[section] || policies.privacy;
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 108, gap: 20 }}>
      <ScreenHeader navigation={navigation} title={title} />
      {sections.map(([heading, text]) => <View key={heading} style={{ gap: 8 }}>
        <AppText accessibilityRole="header" variant="section">{heading}</AppText>
        <AppText>{text}</AppText>
      </View>)}
      <AppText accessibilityRole="header" variant="section">Operator and contact</AppText>
      <AppText>{OPERATOR_NAME}</AppText>
      <AppText>{OPERATOR_ADDRESS}</AppText>
      <TextButton label={SUPPORT_EMAIL} onPress={() => Linking.openURL("mailto:" + SUPPORT_EMAIL)} />
      {Object.entries(policies).filter(([key]) => section !== key).map(([key, [label]]) =>
        <TextButton key={key} label={label} onPress={() => navigation.replace("Policy", { section: key })} />)}
    </ScrollView>
  </SafeAreaView>;
}

const consent = {
  account: "I agree to the terms and the use of my details to manage my account.",
  external: "Allow an external AI provider to explain my chat questions in more detail (optional).",
  narrative: "I consent to storage and review. Approved narratives may be public.",
  expert: "I consent to storing my question for expert review and a reply.",
};

export function ConsentField({ navigation, kind, checked, onChange, disabled = false }) {
  const { colors } = useTheme();
  return <View style={{ gap: 4 }}>
    <Pressable accessibilityRole="checkbox" disabled={disabled} accessibilityState={{ checked, disabled }}
      accessibilityLabel={consent[kind]} onPress={() => onChange(!checked)}
      style={{ opacity: disabled ? 0.55 : 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ width: 24, height: 24, alignItems: "center", justifyContent: "center",
        borderWidth: 2, borderRadius: 6, borderColor: colors.primaryAccent,
        backgroundColor: checked ? colors.primaryAccent : colors.surface }}>
        {checked && <AppText style={{ color: colors.primaryButtonText }}>✓</AppText>}
      </View>
      <AppText style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{consent[kind]}</AppText>
    </Pressable>
    {navigation && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 20 }}>
      {["privacy", "terms"].map(section => <TextButton key={section} label={policies[section][0]}
        onPress={() => navigation.navigate("Policy", { section })} />)}
    </View>}
  </View>;
}
