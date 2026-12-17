import React from "react";
import { Text, View } from "react-native";
import { assistantSections } from "../utils/assistantSections";

export function AssistantSections({answer, style}) {
  const sections = assistantSections(answer);
  if (!sections) return <Text style={style}>{answer}</Text>;
  return <View>{sections.map(({title, body}) => <View key={title}><Text accessibilityRole="header" style={[style,{fontWeight:"bold"}]}>{title}</Text><Text style={style}>{body}</Text></View>)}</View>;
}
