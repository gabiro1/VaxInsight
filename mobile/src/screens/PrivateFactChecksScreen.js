import { Skeleton } from "../components/Skeleton";
import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { AppText } from "../components/AppText";
import { NarrativeCard, narrativeCardStyle } from "../components/NarrativeCard";
import { StatusPill } from "../components/StatusPill";
import { InlineNotice } from "../components/InlineNotice";
import { layout, radii, spacing } from "../theme/tokens";
import { InputField, MultilineField } from "../components/InputField";
import { LanguageSelector } from "../components/LanguageSelector";
import { SecondaryButton } from "../components/PrimaryButton";
import { FactCheckSources } from "../components/FactCheckSources";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { actions, privateCopy, safeSource, staffRole } from "../utils/privateFactCheck";

export function PrivateFactChecksScreen({ navigation }) {
  const { user, authenticatedRequest } = useAuth();
  const { language } = useLanguage();
  const role = staffRole(user);
  return role ? <Workspace key={user.id + role} role={role} request={authenticatedRequest}
    c={privateCopy(language)} navigation={navigation} /> : null;
}

function Workspace({ role, request, c, navigation }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [selection, select] = useState({ item: null, offset: 0 });
  const [page, setPage] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [response, setResponse] = useState("");
  const [sources, setSources] = useState([]);
  const [reason, setReason] = useState("");
  const [people, setPeople] = useState({});
  const lock = useRef(false);
  const generation = useRef(0);
  const requestRef = useRef(request);
  requestRef.current = request;
  const { item, offset } = selection;
  const manager = role === "administrator";

  function open(nextItem = null, nextOffset = 0, keepPeople = false) {
    generation.current++;
    setPage(null);
    setError("");
    if (!keepPeople) setPeople({});
    select({ item: nextItem, offset: nextOffset });
  }

  useEffect(() => {
    let active = true;
    const read = token => !item ? api.factCheckQueue(token, offset)
      : manager ? api.factCheckStaff(token, item.id, offset) : api.factCheckDetail(token, item.id);
    requestRef.current(read).then(data => {
      if (!active) return;
      setResponse(data.response || "");
      setSources(data.sources || []);
      setReason("");
      setPage(data);
    }).catch(e => {
      if (active) setError([403,404,409].includes(e.status) ? "changed" : "failed");
    });
    return () => { active = false; };
  }, [selection, manager]);

  async function act(action) {
    if (lock.current || !page || !actions(role, page.state, page.can_resolve).includes(action)) return;
    let operation = action;
    const body = { expected_version: page.version };
    if (manager) {
      if (!people.chw || !people.reviewer) return setError("choose");
      Object.assign(body, { chw_id: people.chw, expert_id: people.reviewer });
    } else if (role === "chw") {
      if (!response.trim() || sources.some(s => !s.title.trim() || !safeSource(s.url))) return setError("invalid");
      Object.assign(body, { response: response.trim(), sources });
    } else if (action !== "resolve") {
      operation = "decision";
      Object.assign(body, { state: action, internal_reason: reason.trim() || null });
    }
    const current = generation.current;
    lock.current = true;
    setBusy(true);
    try {
      await request(token => api.factCheckAction(token, item.id, operation, body));
      if (current === generation.current) open();
    } catch (e) {
      if (current === generation.current) {
        setPage(null);
        setError([403,404,409].includes(e.status) ? "changed" : "failed");
      }
    } finally { lock.current = false; setBusy(false); }
  }

  function sourceField(index, field, value) {
    setSources(rows => rows.map((row, i) => i === index ? { ...row, [field]: value } : row));
  }
  function narrativePreview(value) {
    const text = String(value || "").trim().replace(/\s+/g, " ");
    if (!text) return c.narrative;
    return text.length > 180 ? `${text.slice(0, 177)}…` : text;
  }
  const button = (label, fn, key = label) => <SecondaryButton key={key} label={label} disabled={busy} onPress={fn} />;
  const controls = item && page ? actions(role, page.state, page.can_resolve) : [];
  return <SafeAreaView style={styles.safeArea}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
    <ScreenHeader navigation={navigation} showBack={Boolean(item) || navigation.canGoBack()} onBack={() => item ? open() : navigation.goBack()} right={<LanguageSelector />} title={c.title} />
    {error ? <InlineNotice message={c[error]} /> : null}
    {!page && (error ? button(c.retry, () => open()) : <Skeleton label={c.loading} variant={item ? "detail" : "list"} />)}
    {page && !item && <View style={styles.list}>
      {!page.items.length && <AppText accessibilityLiveRegion="polite" style={{ textAlign: "center", paddingVertical: spacing.lg }}>{c.empty}</AppText>}
      {page.items.map(row => (
        <NarrativeCard
          key={row.id}
          content={narrativePreview(row.narrative)}
          status={c.states[row.state] || c.unassigned}
          tone={statusTone(row.state)}
          onPress={() => open(row)}
        />
      ))}
    </View>}
    {page && item && <>
      <View style={styles.section}>
        <StatusPill label={c.states[page.state] || c.unassigned} tone={statusTone(page.state)} />
        <AppText variant="section">{c.narrative}</AppText>
        <AppText style={styles.content}>{page.narrative || item.narrative}</AppText>
        {page.internal_reason && <AppText style={styles.note}>{c.reason}, {page.internal_reason}</AppText>}
      </View>
      <View style={styles.section}>
      {manager && controls.length > 0 && <>
        <AppText>{c.assignHelp}</AppText>
        {!page.items.length && <AppText>{c.noStaff}</AppText>}
        {page.items.map(person => button((people[person.role] === person.id ? "✓ " : "") + c[person.role] + ", " + (person.full_name || person.id),
          () => setPeople(prev => ({ ...prev, [person.role]: person.id })), person.id))}
      </>}
      {!manager && <>
        {controls.includes("draft") ? <>
          <AppText>{c.draftHelp}</AppText>
          <MultilineField label={c.response} maxLength={10000} value={response} onChangeText={setResponse} />
          {sources.map((s, i) => <View key={i} style={styles.source}>
            <InputField label={c.source} maxLength={255} value={s.title} onChangeText={v => sourceField(i,"title",v)} />
            <InputField label={c.url} autoCapitalize="none" value={s.url} onChangeText={v => sourceField(i,"url",v)} />
            {button(c.remove, () => setSources(rows => rows.filter((_, n) => n !== i)))}
          </View>)}
          {sources.length < 20 && button(c.add, () => setSources(rows => [...rows, { title: "", url: "" }]))}
        </> : <>
          <AppText variant="section">{c.response}</AppText>
          <AppText style={styles.content}>{page.response}</AppText>
          {!!page.sources?.length && <View style={styles.source}><FactCheckSources sources={page.sources} /></View>}
          {controls.includes("approved") && <>
            <AppText>{c.reviewHelp}</AppText>
            <MultilineField label={c.reason} maxLength={2000} value={reason} onChangeText={setReason} />
          </>}
        </>}
      </>}
      {page?.resolved && <AppText>{c.resolved}</AppText>}
      {controls.map(action => button(c[action], () => act(action), action))}
      </View>
    </>}
    {page?.next_offset != null && button(c.more, () => open(item, page.next_offset, true))}
    {page && offset > 0 && button(c.first, () => open(item, 0, true))}
  </ScrollView></SafeAreaView>;
}

function statusTone(state) {
  if (state === "approved") return "success";
  if (state === "returned" || state === "rejected") return "warning";
  return "neutral";
}

const createStyles = colors => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.creamLight },
  scroll: { flexGrow: 1, padding: layout.gutter, paddingBottom: spacing.huge + 88, gap: spacing.lg },
  list: { gap: spacing.md },
  section: narrativeCardStyle(colors, true),
  content: { color: colors.ink, fontSize: 17, lineHeight: 27 },
  note: { color: colors.secondaryText, fontSize: 14, lineHeight: 21 },
  source: { padding: spacing.md, gap: spacing.md, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border },
});
