import * as DocumentPicker from "expo-document-picker";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { SafeAreaView, ScrollView, StyleSheet, View } from "react-native";

import { api } from "../api/client";
import { AdminAccessDenied, AdminCard, AdminHeader } from "../components/AdminComponents";
import { AppText } from "../components/AppText";
import { InlineNotice } from "../components/InlineNotice";
import { PrimaryButton, SecondaryButton } from "../components/PrimaryButton";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { getErrorMessage } from "../utils/errors";
import { layout, radii, spacing } from "../theme/tokens";

const PICKER_TYPES = [
  "text/csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

function importErrorMessage(error, t) {
  const rowErrors = error?.detail?.errors;
  if (Array.isArray(rowErrors) && rowErrors.length) {
    const summary = rowErrors
      .slice(0, 5)
      .map((item) => `Row ${item.row}: ${item.message}`)
      .join("\n");
    const remaining = rowErrors.length > 5 ? `\n+${rowErrors.length - 5} more row errors` : "";
    return `${error.detail.message || t.genericError}\n${summary}${remaining}`;
  }
  return getErrorMessage(error, t);
}

export function AdminNarrativeImportScreen({ navigation }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { authenticatedRequest, user } = useAuth();
  const [file, setFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const chooseFile = async () => {
    setError("");
    setNotice("");
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
        type: PICKER_TYPES,
      });
      if (!result.canceled) setFile(result.assets[0]);
    } catch (pickerError) {
      setError(getErrorMessage(pickerError, t));
    }
  };

  const uploadFile = async () => {
    if (!file || importing) return;
    setImporting(true);
    setError("");
    setNotice("");
    try {
      const result = await authenticatedRequest((token) => api.importNarratives(token, file));
      setNotice(`${t.importNarrativesSuccess}: ${result.narratives_created}`);
      setFile(null);
    } catch (requestError) {
      setError(importErrorMessage(requestError, t));
    } finally {
      setImporting(false);
    }
  };

  if (user?.role !== "administrator") {
    return <AdminAccessDenied navigation={navigation} />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <AdminHeader
          description={t.importNarrativesIntro}
          navigation={navigation}
          title={t.importNarratives}
        />
        {error ? <InlineNotice message={error} /> : null}
        {notice ? <InlineNotice message={notice} tone="success" /> : null}
        <AdminCard>
          <View style={styles.heading}>
            <View style={styles.iconCircle}>
              <Ionicons color={colors.orange} name="cloud-upload-outline" size={24} />
            </View>
            <View style={styles.headingCopy}>
              <AppText variant="card">{t.chooseNarrativeFile}</AppText>
              <AppText style={styles.helper}>{t.importNarrativesFormat}</AppText>
            </View>
          </View>
          <SecondaryButton label={t.chooseNarrativeFile} onPress={chooseFile} />
          {file ? <AppText style={styles.fileName}>{file.name}</AppText> : null}
          <PrimaryButton
            disabled={!file}
            label={t.uploadNarratives}
            loading={importing}
            onPress={uploadFile}
          />
        </AdminCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge, gap: spacing.lg },
  heading: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  iconCircle: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: colors.orangeLight },
  headingCopy: { flex: 1, gap: spacing.xs },
  helper: { color: colors.secondaryText, lineHeight: 20 },
  fileName: { padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.accentBackground, color: colors.primaryText },
});
