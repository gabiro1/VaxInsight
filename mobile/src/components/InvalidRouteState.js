import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ErrorState } from "./StateView";
import { TextButton } from "./PrimaryButton";
import { BrandMark } from "./BrandMark";
import { AppText } from "./AppText";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { layout, spacing } from "../theme/tokens";

export function InvalidRouteState({ navigation, title }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate("Home");
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <TextButton label={t.back} onPress={goBack} />
          <BrandMark compact />
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.content}>
          <AppText accessibilityRole="header" variant="title">{title}</AppText>
          <ErrorState
            actionLabel={t.back}
            description={t.invalidRouteDescription}
            onRetry={goBack}
            title={t.invalidRouteTitle}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, padding: layout.gutter },
  header: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerSpacer: { width: 44 },
  content: { flex: 1, marginTop: spacing.xl },
});
