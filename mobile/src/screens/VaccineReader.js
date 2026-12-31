import AsyncStorage from "@react-native-async-storage/async-storage";
import Svg, { Path as VectorPath } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Linking, Pressable, ScrollView, Share, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../api/client";
import { AppText } from "../components/AppText";
import { Disclosure } from "../components/Motion";
import { LanguageSelector } from "../components/LanguageSelector";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { ErrorState, FullScreenLoader } from "../components/StateView";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { layout } from "../theme/tokens";
import { getPublicContentErrorMessage } from "../utils/errors";
import { ReportArticle } from "./ArticleReportScreens";

const copy = {
  en: ["Vaccine knowledge","Quick facts","In this article","Reviewed","Published","Updated","References","Related articles","Ask a question","Share","Bookmark","Saved","Important","Warning","Seek medical attention"],
  fr: ["Vaccination","En bref","Sommaire","Révision","Publication","Mise à jour","Références","Articles associés","Poser une question","Partager","Enregistrer","Enregistré","Important","Attention","Consultez un professionnel"],
  rw: ["Inkingo","Iby’ingenzi","Ibikubiye mu nyandiko","Yasuzumwe","Yatangajwe","Yavuguruwe","Aho amakuru yavuye","Izindi nyandiko","Baza ikibazo","Sangiza abandi","Bika","Byabitswe","Icy’ingenzi","Itondere","Shaka ubufasha kwa muganga"],
};

export function VaccineReader({ navigation, slug }) {
  const { language, t } = useLanguage();
  const { colors } = useTheme();
  const [attempt, retry] = useState(0);
  const [state, set] = useState({});
  const locale = copy[language] ? language : "en";
  const key = slug + locale + attempt;
  useEffect(() => {
    let active = true;
    Promise.all([api.getArticle(slug, locale), api.listArticles(locale).catch(() => [])])
      .then(([article, list]) => { if (active) set({ key, article, list }); })
      .catch(error => { if (active) set({ key, error: getPublicContentErrorMessage(error, t) }); });
    return () => { active = false; };
  }, [slug, locale, key, t]);
  const reload = () => retry(n => n + 1);
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
    <View style={{ paddingHorizontal: layout.gutter }}>
      <ScreenHeader navigation={navigation} title={slug.toUpperCase()} right={<LanguageSelector />} />
    </View>
    {state.key !== key ? <FullScreenLoader label={t.loading} /> : state.article ?
      <Document key={key} article={state.article} list={state.list} navigation={navigation} reload={reload} /> :
      <ErrorState title={t.notFound} description={state.error} actionLabel={t.retry} onRetry={reload} />}
  </SafeAreaView>;
}

export function PrivateVaccineReader({ navigation, article, list }) {
  const { colors } = useTheme();
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
    <View style={{ paddingHorizontal: layout.gutter, paddingBottom: 8 }}>
      <ScreenHeader navigation={navigation} title={article?.slug.toUpperCase() || "Preview"} right={<LanguageSelector />} />
      <AppText style={{ color: colors.accentText, textAlign: "center", fontSize: 14 }}>
        {article ? "English draft · Medical review pending" : "Preview ended. Return to the vaccine list to unlock."}
      </AppText>
    </View>
    {article && <Document key={article.id} article={article} list={list} navigation={navigation} />}
  </SafeAreaView>;
}

function Document({ article: a, list, navigation, reload }) {
  const draft = a.review_status === "draft";
  const { colors: c } = useTheme();
  const { t } = useLanguage();
  const labels = copy[a.language];
  const scroll = useRef(null);
  const positions = useRef({});
  const [progress, setProgress] = useState(0);
  const [saved, save] = useState(false);
  const [failed, fail] = useState(false);
  const storageKey = "VaxInfo.bookmark." + a.id;
  useEffect(() => {
    if (draft) return;
    AsyncStorage.getItem(storageKey).then(value => save(Boolean(value))).catch(() => fail(true));
  }, [storageKey, draft]);
  const rule = { borderTopColor: c.border, borderTopWidth: 1, paddingTop: 16, gap: 14 };
  const accent = { color: c.accentText };
  const meta = { fontSize: 14, lineHeight: 21, color: c.secondaryText };
  const row = { flexDirection: "row", alignItems: "center", gap: 10 };
  const jump = key => scroll.current?.scrollTo({ y: positions.current[key] || 0, animated: true });
  const locate = key => event => { positions.current[key] = event.nativeEvent.layout.y; };
  function action(label, onPress, icon, id = label) {
    return <Pressable key={id} accessibilityRole="button" onPress={onPress} style={{ ...row, minHeight: 46 }}>
      {icon && <Ionicons name={icon} size={20} color={c.accentText} />}
      <AppText variant="card" style={{ ...accent, flex: 1 }}>{label}</AppText>
    </Pressable>;
  }
  function diagram(section) {
    if (!section.figure) return null;
    return <View accessible accessibilityRole="image" accessibilityLabel={section.caption}
      style={{ gap: 12, padding: 18, backgroundColor: c.surfaceSecondary, borderRadius: 16 }}>
      <View style={{ ...row, justifyContent: "space-evenly" }}>
        {section.paths.map((path, index) => <View key={path} style={{ ...row, flex: 1, justifyContent: "center" }}>
          {index > 0 && <Ionicons name="arrow-forward" size={16} color={c.secondaryText} />}
          <Svg width="62%" height={72} viewBox="0 0 72 72">
            <VectorPath d={path} stroke={index === 1 ? c.accentText : c.primaryText}
              strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        </View>)}
      </View>
      <AppText style={meta}>{section.caption}</AppText>
    </View>;
  }
  return <>
    <View style={{ height: 3, backgroundColor: c.border }}>
      <View style={{ height: 3, backgroundColor: c.orange, width: progress + "%" }} />
    </View>
    <ScrollView ref={scroll} scrollEventThrottle={32} onScroll={({ nativeEvent: e }) =>
      setProgress(Math.max(0, Math.min(100, Math.round(100 * e.contentOffset.y / Math.max(1, e.contentSize.height - e.layoutMeasurement.height)))))}
      contentContainerStyle={{ padding: layout.gutter, gap: 30, width: "100%", maxWidth: 700, alignSelf: "center", paddingBottom: 80 }}>
      <View style={{ gap: 14 }}>
        <AppText variant="label" style={accent}>{labels[0].toUpperCase()}</AppText>
        <AppText accessibilityRole="header" variant="title" style={{ fontSize: 32, lineHeight: 39 }}>{a.title}</AppText>
        <AppText style={{ fontSize: 19, lineHeight: 29 }}>{a.summary}</AppText>
        {diagram(a.sections[0])}
        <AppText style={meta}>{a.reading_minutes} min · {a.word_count} {({ en: "words", rw: "amagambo", fr: "mots" })[a.language]}</AppText>
        {draft ? <AppText style={meta}>For editorial review only. This article has not been medically approved.</AppText>
          : <AppText style={meta}>{labels[3]} ✓ {a.reviewed_at} · {a.reviewed_by}</AppText>}
      </View>
      <View style={rule}>
        <AppText variant="section">{labels[1]}</AppText>
        {a.facts.map(([key,value]) => <View key={key} style={row}>
          <AppText style={{ ...meta, flex: 2 }}>{key}</AppText>
          <AppText variant="card" style={{ flex: 3 }}>{value}</AppText>
        </View>)}
      </View>
      <View onLayout={locate("contents")} style={rule}>
        <AppText variant="section">{labels[2]}</AppText>
        <View>{a.sections.map((s,i) => action(String(i+1).padStart(2,"0")+"   "+s.heading, () => jump(s.key)))}</View>
      </View>
      {a.sections.map((s,i) => {
        const notice = { serious: 13, attention: 14, safety: 12 }[s.key];
        return <View key={s.key} onLayout={locate(s.key)} style={rule}>
          <Pressable accessibilityRole="button" accessibilityLabel={labels[2]} onPress={() => jump("contents")} style={{ ...row, minHeight: 44 }}>
            <AppText variant="label" style={accent}>{String(i+1).padStart(2,"0")} / 16</AppText>
            <Ionicons name="list-outline" size={20} color={c.accentText} />
          </Pressable>
          <AppText accessibilityRole="header" variant="section" style={{ fontSize: 24, lineHeight: 31 }}>{s.heading}</AppText>
          {i > 0 && diagram(s)}
          <View style={{ gap: 16, ...(notice && { backgroundColor: c.surfaceSecondary, borderLeftWidth: 4, borderColor: c.orange, padding: 15 }) }}>
            {notice && <AppText variant="label" style={accent}>{labels[notice].toUpperCase()}</AppText>}
            {s.paragraphs.map((p,j) => <AppText key={j} selectable style={{ color: c.primaryText, fontSize: 17, lineHeight: 28 }}>{p}</AppText>)}
          </View>
          {s.table.length > 0 && <ScrollView horizontal>
            <View>{s.table.map(([left,right],j) => <View key={j} style={{ ...row, padding: 12, backgroundColor: j%2 ? c.surface : c.surfaceSecondary }}>
              <AppText variant="card" style={{ width: 105 }}>{left}</AppText>
              <AppText style={{ width: 185 }}>{right}</AppText>
            </View>)}</View>
          </ScrollView>}
          {s.faq.map(([q,answer]) => <Disclosure key={q} title={q} style={rule}><AppText style={{ lineHeight: 25 }}>{answer}</AppText></Disclosure>)}
          <View style={{ ...row, flexWrap: "wrap" }}>{s.sources.map(id =>
            <Pressable accessibilityRole="button" key={id} style={{ paddingVertical: 10 }} onPress={() => jump("ref-"+id)}>
              <AppText style={accent}>[{id}]</AppText>
            </Pressable>)}</View>
        </View>;
      })}
      <View style={rule}>
        <AppText variant="section">{labels[6]}</AppText>
        {draft ? <AppText style={meta}>Unpublished draft · v{a.version}</AppText> :
        <AppText style={meta}>{labels[4]} {a.published_at.slice(0,10)} · {labels[5]} {a.updated_at.slice(0,10)} · v{a.version}</AppText>}
      </View>
      {Object.entries(a.references).map(([id,ref]) => <View key={id} onLayout={locate("ref-"+id)} style={rule}>
        <AppText style={meta}>[{id}] {ref.organization} · {ref.kind} {ref.published}</AppText>
        {action(ref.title, () => Linking.openURL(ref.url).catch(() => fail(true)), "open-outline")}
        <AppText>{ref.evidence}</AppText>
      </View>)}
      <View style={rule}>
        <AppText variant="section">{labels[7]}</AppText>
        {list.filter(g => g.slug !== a.slug).slice(0,3).map(g => action(g.title, () => navigation.push("VaccineArticleDetail", { slug: g.slug, preview: draft }), "book-outline"))}
        {!draft && <>
        {action(labels[8], () => navigation.navigate("QuestionComposer", { articleTitle: a.title }), "chatbubble-outline")}
        {action(labels[9], () => Share.share({ message: [a.title, a.summary, process.env.EXPO_PUBLIC_WEB_URL ? process.env.EXPO_PUBLIC_WEB_URL + "/vaccine-info/guide-" + a.language + "-" + a.slug : Object.values(a.references)[0].url].join("\n") }).catch(() => fail(true)), "share-outline")}
        {action(labels[saved ? 11 : 10], async () => {
          try {
            if (saved) await AsyncStorage.removeItem(storageKey);
            else await AsyncStorage.setItem(storageKey, a.slug);
            save(!saved);
          } catch { fail(true); }
        }, saved ? "bookmark" : "bookmark-outline")}
        <ReportArticle article={{ ...a, id: a.content_id }} reload={reload} />
        </>}
        {failed && <AppText>{t.genericError}</AppText>}
      </View>
    </ScrollView>
  </>;
}
