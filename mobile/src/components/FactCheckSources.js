import { Linking, View } from "react-native";
import { AppText } from "./AppText";
import { safeSource } from "../utils/privateFactCheck";

export function FactCheckSources({ sources, validateUrl = safeSource, onLinkError = () => {} }) {
  return (sources || []).map((source, index) => {
    const url = validateUrl(source.url);
    return <View key={index}>
      <AppText>{source.title}</AppText>
      {source.publisher ? <AppText>{source.publisher}</AppText> : null}
      {url && <AppText selectable accessibilityRole="link" onPress={() => Linking.openURL(url).catch(onLinkError)}>{url}</AppText>}
    </View>;
  });
}
