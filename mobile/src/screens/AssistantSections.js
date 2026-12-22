import React from "react";
import { Text, View } from "react-native";
import { assistantSections, hideSourceReferences } from "../utils/assistantSections";

export function AssistantSections({answer, style, hideSources = true}) {
  const sections = assistantSections(answer);
  if (!sections) return <Text style={style}>{hideSourceReferences(answer)}</Text>;
  const visibleSections = hideSources ? sections.slice(0, -1) : sections;
  return <View>{visibleSections.map(({title, body}) => <View key={title}><Text accessibilityRole="header" style={[style,{fontWeight:"bold"}]}>{title}</Text><Text style={style}>{hideSourceReferences(body)}</Text></View>)}</View>;
}
