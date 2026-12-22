import { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { AppText } from "../components/AppText";
import { InputField } from "../components/InputField";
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
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: 84, gap: 12 }}>
    <ScreenHeader navigation={navigation} onBack={() => item ? open() : navigation.goBack()} right={<LanguageSelector />} title={c.title} />
    {error ? <AppText accessibilityRole="alert">{c[error]}</AppText> : null}
    {!page && (error ? button(c.retry, () => open()) : <AppText>{c.loading}</AppText>)}
    {page && !item && <>
      {!page.items.length && <AppText>{c.empty}</AppText>}
      {page.items.map(row => button(narrativePreview(row.narrative) + "\n" + (c.states[row.state] || c.unassigned), () => open(row), row.id))}
    </>}
    {page && item && <>
      <AppText variant="section">{c.narrative} · {c.states[page.state] || c.unassigned}</AppText>
      {manager && controls.length > 0 && <>
        <AppText>{c.assignHelp}</AppText>
        {!page.items.length && <AppText>{c.noStaff}</AppText>}
        {page.items.map(person => button((people[person.role] === person.id ? "✓ " : "") + c[person.role] + " · " + (person.full_name || person.id),
          () => setPeople(prev => ({ ...prev, [person.role]: person.id })), person.id))}
      </>}
      {!manager && <>
        <AppText>{page.narrative}</AppText>
        {page.internal_reason && <AppText>{c.reason}: {page.internal_reason}</AppText>}
        {controls.includes("draft") ? <>
          <AppText>{c.draftHelp}</AppText>
          <InputField label={c.response} multiline maxLength={10000} value={response} onChangeText={setResponse} />
          {sources.map((s, i) => <View key={i}>
            <InputField label={c.source} maxLength={255} value={s.title} onChangeText={v => sourceField(i,"title",v)} />
            <InputField label={c.url} autoCapitalize="none" value={s.url} onChangeText={v => sourceField(i,"url",v)} />
            {button(c.remove, () => setSources(rows => rows.filter((_, n) => n !== i)))}
          </View>)}
          {sources.length < 20 && button(c.add, () => setSources(rows => [...rows, { title: "", url: "" }]))}
        </> : <>
          <AppText>{page.response}</AppText><FactCheckSources sources={page.sources} />
          {controls.includes("approved") && <>
            <AppText>{c.reviewHelp}</AppText>
            <InputField label={c.reason} multiline maxLength={2000} value={reason} onChangeText={setReason} />
          </>}
        </>}
      </>}
      {page?.resolved && <AppText>{c.resolved}</AppText>}
      {controls.map(action => button(c[action], () => act(action), action))}
    </>}
    {page?.next_offset != null && button(c.more, () => open(item, page.next_offset, true))}
    {page && offset > 0 && button(c.first, () => open(item, 0, true))}
  </ScrollView></SafeAreaView>;
}
