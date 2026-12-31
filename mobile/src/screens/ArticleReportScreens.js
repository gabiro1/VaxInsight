import { Skeleton } from "../components/Skeleton";
import { useCallback, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { AppText } from "../components/AppText";
import { ChoiceChip } from "../components/AdminComponents";
import { MultilineField } from "../components/InputField";
import { LanguageSelector } from "../components/LanguageSelector";
import { SecondaryButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { mayReport, reportCopy } from "../utils/articleReports";

export function ReportArticle({ article, reload }) {
  const {user, authenticatedRequest} = useAuth();
  const {language,t} = useLanguage();
  const c = reportCopy(language);
  const [open,setOpen] = useState(false);
  const [category,choose] = useState(null);
  const [note,edit] = useState("");
  const [status,setStatus] = useState("");
  const lock = useRef(false);
  if (!mayReport(user)) return null;
  async function send() {
    if (!category || lock.current) return;
    lock.current = true; setStatus("busy");
    try {
      await authenticatedRequest(token => api.reportArticle(token,article.id,{article_version:article.version,category,note:note.trim() || null}));
      edit(""); setStatus("received");
    } catch(e) { setStatus([404,409].includes(e.status) ? "changed" : e.status===429 ? "limited" : "failed"); }
    finally { lock.current=false; }
  }
  if (!open) return <SecondaryButton label={c.report} onPress={() => setOpen(true)} />;
  if (status==="received") return <AppText>{c.received}</AppText>;
  return <View><AppText>{c.help}</AppText>
    {["misleading","inappropriate"].map(k => <ChoiceChip key={k} selected={category===k} label={c[k]} onPress={() => choose(k)} />)}
    <MultilineField label={c.note} value={note} maxLength={500} onChangeText={edit} />
    {status==="changed" ? <><AppText>{c.changed}</AppText><SecondaryButton label={t.retry} onPress={reload} /></> :
      <SecondaryButton label={c.send} disabled={!category || status==="busy"} onPress={send} />}
    {["limited","failed"].includes(status) && <AppText accessibilityRole="alert">{c[status] || t.genericError}</AppText>}
  </View>;
}

export function ArticleReportsScreen({navigation}) {
  const {user,authenticatedRequest} = useAuth();
  const {language,t} = useLanguage();
  const {colors} = useTheme();
  const c = reportCopy(language);
  const [before,setBefore] = useState(null);
  const [refresh,reload] = useState(0);
  const [page,setPage] = useState(null);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const lock = useRef(false);
  const allowed = mayReport(user,true);
  useFocusEffect(useCallback(() => {
    let active = true;
    setPage(null); setError("");
    if (allowed) authenticatedRequest(token => api.articleReports(token,before)).then(data => {
      if (active) setPage(data);
    }).catch(() => { if (active) setError(t.genericError); });
    return () => { active=false; };
  },[allowed,user?.id,authenticatedRequest,before,refresh,t]));
  async function decide(row,decision) {
    if (lock.current) return;
    lock.current=true; setBusy(true);
    try {
      await authenticatedRequest(token => api.decideArticleReport(token,row.id,{decision,article_version:row.article_version}));
      reload(n=>n+1);
    } catch(e) { setPage(null); setError(e.status===409 ? c.changed : t.genericError); }
    finally { lock.current=false; setBusy(false); }
  }
  return <SafeAreaView style={{flex:1,backgroundColor:colors.background}}><ScrollView contentContainerStyle={{padding:20,paddingBottom:84,gap:14}}>
    {allowed && <><ScreenHeader navigation={navigation} right={<LanguageSelector />} title={c.queue} />
      {error ? <><AppText>{error}</AppText><SecondaryButton label={t.retry} onPress={() => reload(n=>n+1)} /></> :
        !page ? <Skeleton label={t.loading} /> : <>
          {!page.items.length && <AppText>{c.empty}</AppText>}
          {page.items.map(row => <View key={row.id} style={{gap:6}}>
            <AppText variant="card">{row.title}, {t.version} {row.article_version}</AppText>
            {row.current_public_revision ? <SecondaryButton label={t.articleDetails} onPress={() => navigation.navigate("VaccineArticleDetail",{contentId:row.article_id})} /> : <AppText>{c.old}</AppText>}
            <AppText>{c[row.category]}</AppText>{row.note && <AppText>{row.note}</AppText>}
            {["dismissed","resolved"].map(action => <SecondaryButton key={action} label={c[action]} disabled={busy} onPress={() => decide(row,action)} />)}
          </View>)}
          {page.next_before && <SecondaryButton label={c.more} disabled={busy} onPress={() => setBefore(page.next_before)} />}
          {before && <SecondaryButton label={t.back} onPress={() => setBefore(null)} />}
        </>}
    </>}
  </ScrollView></SafeAreaView>;
}
