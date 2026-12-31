import { useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppText } from "./AppText";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { outcomeLabel } from "../utils/errors";

const OUTCOMES = [
  "needs_further_review",
  "evidence_supports_claim",
  "evidence_does_not_support_claim",
  "insufficient_evidence",
];

export function Disclosure({ label, open, onPress, framed = false }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
      onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 8,
        minHeight: 48, paddingHorizontal: framed ? 12 : 0, borderRadius: 12,
        borderWidth: framed ? 1 : 0, borderColor: colors.border }}>
      <AppText style={{ flex: 1, color: colors.ink }}>{label}</AppText>
      <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.ink} />
    </Pressable>
  );
}

export function ReviewOutcome({ value, onChange }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Disclosure framed open={open} onPress={() => setOpen(!open)}
        label={value ? outcomeLabel(value, t) : t.reviewOutcome} />
      {open && OUTCOMES.map(item => (
        <Pressable key={item} accessibilityRole="radio" accessibilityState={{ checked: value === item }}
          style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 12 }}
          onPress={() => { onChange(item); setOpen(false); }}>
          <AppText>{outcomeLabel(item, t)}</AppText>
        </Pressable>
      ))}
    </View>
  );
}
