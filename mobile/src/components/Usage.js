import { useEffect, useState } from "react";
import { AppState, Modal, ScrollView, View } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { api } from "../api/client";
import { enabled, optIn, onReturn, track } from "../utils/usage";
import { AppText } from "./AppText";
import { TextButton } from "./PrimaryButton";
import { SettingsGroup, SettingsRow } from "./SettingsGroup";

export function UsageSettings() {
  const { authenticatedRequest, isAdministrator } = useAuth();
  const [on, setOn] = useState(null);
  const [summary, setSummary] = useState("");
  useEffect(() => { enabled().then(setOn); }, []);
  async function toggle() {
    try { await optIn(!on); setOn(!on); }
    catch { setSummary("Could not save. Please try again."); }
  }
  async function load() {
    try {
      const counts = await authenticatedRequest(api.usageSummary);
      setSummary(["app_opened","signup_completed","onboarding_completed","core_action_started",
        "core_action_completed","core_action_failed","return_1","return_7","return_30",
        "screen_error","feedback_submitted","stop_confusing","stop_time","stop_slow","stop_done","stop_other"]
        .map(k => k.replaceAll("_"," ") + "  " + (counts[k] || 0)).join("\n"));
    } catch { setSummary("Could not load totals."); }
  }
  return <View style={{gap:8}}>
    <AppText>Optional usage counts on this device include first actions, errors, return days and survey choices. No messages or account IDs. Turn off to clear local tracking.</AppText>
    <SettingsGroup><SettingsRow icon="bar-chart-outline" label="Share usage counts" disabled={on === null} value={on ? "On" : "Off"} onPress={toggle} /></SettingsGroup>
    {isAdministrator && <TextButton label="Usage totals · 30 days" onPress={load} />}
    {!!summary && <AppText>{summary}</AppText>}
  </View>;
}

export function ReturnSurvey() {
  const [visible,setVisible] = useState(false);
  const { colors } = useTheme();
  useEffect(() => {
    const check = () => onReturn().then(ask => { if (ask) setVisible(true); });
    check();
    const sub = AppState.addEventListener("change", s => { if (s === "active") check(); });
    return () => sub.remove();
  }, []);
  const skip = () => setVisible(false);
  if (!visible) return null;
  return <Modal transparent visible onRequestClose={skip}>
    <View style={{flex:1,backgroundColor:"#0008",justifyContent:"center",padding:24}}>
      <ScrollView style={{maxHeight:"80%",backgroundColor:colors.background,borderRadius:20}} contentContainerStyle={{padding:22,gap:10}}>
        <AppText variant="section">What stopped you using this app?</AppText>
        {Object.entries({time:"No time",confusing:"It was confusing",slow:"It was too slow",done:"I was finished",other:"Another reason"}).map(([id,label]) =>
          <TextButton key={id} label={label} onPress={() => { skip(); track("stop_" + id); }} />)}
        <TextButton label="Skip" onPress={skip} />
      </ScrollView>
    </View>
  </Modal>;
}
