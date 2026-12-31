import { ConsentField } from "./PolicyScreen";
import { InlineNotice } from "../components/InlineNotice";
import { Skeleton } from "../components/Skeleton";
import { useCallback, useRef, useState } from "react";
import { ChoiceChip } from "../components/AdminComponents";
import { translations } from "../i18n/translations";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { AppText } from "../components/AppText";
import { LanguageSelector } from "../components/LanguageSelector";
import { privateCopy } from "../utils/privateFactCheck";
import { answerLabels, buildPrivateAnswer, categories } from "../utils/privateQuestionAnswer";
import { InputField, MultilineField } from "../components/InputField";
import { PrimaryButton, SecondaryButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { workflowError } from "../utils/errors";
import { guestQuestionCopy } from "../utils/guestQuestion";
import { humanCopy, sendHumanQuestion } from "../utils/humanQuestions";

function Page({ navigation, title, children }) {
  const { colors } = useTheme();
  return <SafeAreaView style={{flex:1,backgroundColor:colors.background}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,paddingBottom:84,gap:14}}>
    <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={title} />
    {children}
  </ScrollView></SafeAreaView>;
}

export function AskHumanScreen({ navigation }) {
  const { authenticatedRequest } = useAuth();
  const { language, t } = useLanguage();
  const c = humanCopy(language);
  const [consented, setConsented] = useState(false);
  const [questionLanguage, setQuestionLanguage] = useState(language === "rw" ? "rw" : "en");
  const [question, setQuestion] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function submit() {
    if (lock.current || !consented || !question.trim()) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const destination = await authenticatedRequest(token => sendHumanQuestion(api, token, question, questionLanguage));
      navigation.replace(destination.name, destination.params);
    } catch (e) { setError(workflowError(e,t)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <Page navigation={navigation} title={c.ask}>
    <AppText>{c.help}</AppText>
    <AppText>{t.questionLanguageLabel}</AppText>
    {["rw", "en"].map(code => <ChoiceChip key={code} label={translations[code].languageName}
      selected={questionLanguage === code} onPress={() => setQuestionLanguage(code)} />)}
    <MultilineField label={t.questionContent} value={question} onChangeText={setQuestion} maxLength={10000} />
    {error ? <InlineNotice message={error} /> : null}
    <ConsentField navigation={navigation} kind="expert" checked={consented} onChange={setConsented} />
    <PrimaryButton label={t.submitQuestion} loading={busy} disabled={!consented || !question.trim()} onPress={submit} />
    <SecondaryButton label={t.myQuestions} onPress={() => navigation.navigate("QuestionList")} />
  </Page>;
}

export function HumanQueueScreen({ navigation }) {
  const { authenticatedRequest, user } = useAuth();
  return <Queue key={user?.id} request={authenticatedRequest} navigation={navigation} />;
}

function Queue({ navigation, request }) {
  const { t, language } = useLanguage();
  const c = humanCopy(language);
  const labels = answerLabels(language);
  const sourceCopy = privateCopy(language);
  const [citations, setCitations] = useState([]);
  const [correction, setCorrection] = useState(null);
  const [formError, setFormError] = useState("");
  const [items, setItems] = useState(null);
  const [selected, setSelected] = useState(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [reload, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    setSelected(null);
    setItems(null);
    setError("");
    request(token => api.humanQueue(token)).then(rows => { if (active) setItems(rows); })
      .catch(e => { if (active) setError(workflowError(e,t)); });
    return () => { active = false; };
  }, [request,reload,t]));
  async function send() {
    if (lock.current || !selected || !text.trim()) return;
    const payload = buildPrivateAnswer(text, citations, correction);
    if (!payload) { setFormError(labels.invalid); return; }
    lock.current = true;
    setBusy(true);
    try {
      await request(token => api.answerHuman(token, selected.id, payload));
      setSelected(null);
      refresh(n => n + 1);
    } catch (e) {
      setItems(null);
      setSelected(null);
      setError(e.status === 409 ? c.changed : workflowError(e,t));
    } finally { lock.current = false; setBusy(false); }
  }
  return <Page navigation={navigation} title={c.queue}>
    {error ? <><InlineNotice message={error} /><SecondaryButton label={t.retry} onPress={() => refresh(n => n + 1)} /></> :
      !items ? <Skeleton label={t.loading} /> : selected ? <>
        <AppText variant="card">{selected.content}</AppText><AppText>{selected.guest_code_delivery ? guestQuestionCopy(language).audience : c.audience}</AppText>
        <MultilineField label={t.professionalResponse} value={text} onChangeText={setText} maxLength={10000} />
        {selected.routing_rule_version != null && <>
          <AppText>{labels.routing}</AppText>
          {categories.map(key => <ChoiceChip key={key} label={labels[key]}
            selected={(correction || selected.routing_category) === key} onPress={() => setCorrection(key)} />)}
        </>}
        <AppText>{labels.references}</AppText>
        {citations.map((row, index) => <View key={index}>
          {["title","publisher","url"].map(field => <InputField key={field}
            label={{title:sourceCopy.source, publisher:labels.publisher, url:sourceCopy.url}[field]}
            value={row[field]} maxLength={field === "url" ? 2083 : 255}
            onChangeText={value => setCitations(old => old.map((item,i) => i === index ? {...item,[field]:value} : item))} />)}
          <SecondaryButton label={sourceCopy.remove} onPress={() => setCitations(old => old.filter((_,i) => i !== index))} />
        </View>)}
        {citations.length < 5 && <SecondaryButton label={sourceCopy.add}
          onPress={() => setCitations(old => [...old,{title:"",publisher:"",url:""}])} />}
        {formError && <InlineNotice message={formError} />}
        <PrimaryButton label={c.deliver} disabled={!text.trim()} loading={busy} onPress={send} />
        <SecondaryButton label={c.queue} disabled={busy} onPress={() => setSelected(null)} />
      </> : items.length ? items.map(row => <SecondaryButton key={row.id} label={row.routing_category ? labels[row.routing_category] + ", " + row.content : row.content}
        onPress={() => { setText(""); setFormError(""); setCitations([]); setCorrection(null); setSelected(row); }} />) : <AppText>{c.empty}</AppText>}
  </Page>;
}
