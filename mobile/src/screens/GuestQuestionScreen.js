import { useRef, useState } from "react";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GuestAlertSettings } from "../components/GuestAlertSettings";
import { api } from "../api/client";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { AppText } from "../components/AppText";
import { ChoiceChip } from "../components/AdminComponents";
import { InputField, MultilineField } from "../components/InputField";
import { LanguageSelector } from "../components/LanguageSelector";
import { PrimaryButton, SecondaryButton } from "../components/PrimaryButton";
import { FactCheckSources } from "../components/FactCheckSources";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { answerLabels, citationUrl } from "../utils/privateQuestionAnswer";
import { translations } from "../i18n/translations";
import { guestQuestionCopy, validGuestReceipt } from "../utils/guestQuestion";

export function GuestQuestionScreen({ navigation }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const c = guestQuestionCopy(language);
  const [mode, setMode] = useState("ask");
  const [text, setText] = useState("");
  const [lang, setLang] = useState(language === "rw" ? "rw" : "en");
  const [reference, setReference] = useState("");
  const [code, setCode] = useState("");
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function submit() {
    if (lock.current) return;
    const ask = mode === "ask";
    const keys = {reference:reference.trim(), tracking_code:code.trim()};
    if (!ask && !validGuestReceipt(keys)) { setError(c.invalid); return; }
    lock.current = true;
    setBusy(true); setError(""); setAnswer(null);
    try {
      if (ask) {
        const receipt = await api.askGuestExpert({content:text.trim(), language:lang});
        if (!validGuestReceipt(receipt)) throw new Error();
        setReference(receipt.reference); setCode(receipt.tracking_code); setText(""); setMode("receipt");
      } else {
        setAnswer(await api.trackGuestExpert(keys));
      }
    } catch (e) {
      setError(e.status === 429 ? c.limited : e.status === 503 && e.detail === "Guest expert questions unavailable" ? c.disabled :
        !ask && [404,422].includes(e.status) ? c.invalid : ask ? c.uncertain : c.failed);
    } finally { lock.current = false; setBusy(false); }
  }
  return <SafeAreaView style={{flex:1,backgroundColor:colors.background}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,paddingBottom:84,gap:14}}>
    <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={c.title} />
    <AppText>{c.notice}</AppText>
    {mode === "ask" ? <>
      <AppText>{t.questionLanguageLabel}</AppText>
      {["rw","en"].map(v => <ChoiceChip key={v} selected={lang === v} label={translations[v].languageName} onPress={() => setLang(v)} />)}
      <MultilineField label={t.questionContent} value={text} onChangeText={setText} maxLength={10000} editable={!busy} />
      <PrimaryButton label={c.ask} loading={busy} disabled={!text.trim()} onPress={submit} />
      <SecondaryButton label={c.track} disabled={busy} onPress={() => {setMode("track");setError("");}} />
    </> : <>
      {mode === "receipt" ? <>
        <AppText>{c.saved}</AppText>
        <AppText selectable>{c.reference} Â· {reference}</AppText><AppText selectable>{c.code} Â· {code}</AppText>
      </> : <>
        <InputField label={c.reference} value={reference} autoCapitalize="none" autoCorrect={false} editable={!busy}
          onChangeText={v => {setReference(v);setAnswer(null);}} />
        <InputField label={c.code} value={code} secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!busy}
          onChangeText={v => {setCode(v);setAnswer(null);}} />
      </>}
      <PrimaryButton label={c.track} loading={busy} onPress={submit} />
      {answer && <GuestAlertSettings kind="question" reference={reference.trim()} trackingCode={code.trim()} />}
      {answer && <AppText>{answer.status === "responded" ? answer.answer : c.pending}</AppText>}
      {answer?.expert_supplied_citations?.length > 0 && <>
        <AppText>{answerLabels(language).references}</AppText>
        <FactCheckSources sources={answer.expert_supplied_citations} validateUrl={citationUrl} onLinkError={() => setError(t.workflowUnavailable)} />
      </>}
    </>}
    {error ? <AppText accessibilityRole="alert">{error}</AppText> : null}
  </ScrollView></SafeAreaView>;
}
