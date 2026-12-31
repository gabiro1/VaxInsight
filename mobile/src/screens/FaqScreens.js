import { InlineNotice } from "../components/InlineNotice";
import { Skeleton } from "../components/Skeleton";
import { useEffect,useRef,useState } from "react";
import { ScrollView,View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { AppText } from "../components/AppText";
import { LanguageSelector } from "../components/LanguageSelector";
import { SecondaryButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { InputField,MultilineField } from "../components/InputField";
import { ChoiceChip } from "../components/AdminComponents";
import { FactCheckSources } from "../components/FactCheckSources";
import { citationUrl } from "../utils/privateQuestionAnswer";
import { faqCopy } from "../utils/faq";

export function FaqPanel({scope="public"}) {
  const {language} = useLanguage();
  const {user} = useAuth();
  const [locale,select] = useState(["rw","fr"].includes(language)?language:"en");
  return <View style={{gap:8}}><AppText variant="section">{faqCopy(language).title}</AppText>
    <View style={{flexDirection:"row",flexWrap:"wrap"}}>{Object.entries({en:"English",rw:"Kinyarwanda",fr:"FranÃ§ais"}).map(([key,label])=>
      <ChoiceChip key={key} label={label} selected={locale===key} onPress={()=>select(key)} />)}</View>
    <Entries key={[scope,user?.id,locale].join("/")} scope={scope} locale={locale}/>
  </View>;
}

function Entries({scope,locale}) {
  const {language,t} = useLanguage();
  const c=faqCopy(language);
  const {authenticatedRequest}=useAuth();
  const [rows,list]=useState(null),[error,fail]=useState(""),[form,set]=useState(null),[refresh,reload]=useState(0);
  const [busy,working]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{
    let active=true;
    list(null);fail("");
    const read=scope==="public"?api.faqList(locale):authenticatedRequest(token=>api.faqList(locale,scope,token));
    read.then(data=>{if(active)list(data);}).catch(()=>{if(active)fail(t.genericError);});
    return ()=>{active=false;};
  },[scope,locale,authenticatedRequest,refresh,t]);
  function field(key,value){set(old=>({...old,[key]:value}));}
  async function act(action,row) {
    if(lock.current)return;
    lock.current=true;working(true);fail("");
    try {
      await authenticatedRequest(token=>{
        if(action!=="save")return api.faqDecision(token,row.id,row.version,action);
        const {kind,question,answer,citations,id,version}=form;
        return api.faqSave(token,id,{kind,locale,question,answer,citations,...(id?{version}:{})});
      });
      set(null);reload(n=>n+1);
    } catch(e){fail(e.status===409?c.changed:t.genericError);}
    finally{lock.current=false;working(false);}
  }
  const button=(label,fn,key=label)=><SecondaryButton key={key} label={label} onPress={fn} disabled={busy}/>;
  return <View style={{gap:10}}>
    {!!error && <><InlineNotice message={error} />{button(t.retry,()=>{set(null);reload(n=>n+1);})}</>}
    {scope==="admin" && !form && button(c.new,()=>set({kind:"support",question:"",answer:"",citations:[]}))}
    {form ? <>
      {!form.id && ["support","health"].map(k=><ChoiceChip key={k} label={c[k]} selected={form.kind===k} onPress={()=>field("kind",k)}/>)}
      <InputField label={c.question} value={form.question} onChangeText={v=>field("question",v)} maxLength={250}/>
      <MultilineField label={c.answer} value={form.answer} onChangeText={v=>field("answer",v)} maxLength={5000}/>
      {form.kind==="health" && <AppText>{c.sourceHelp}</AppText>}
      {form.citations.map((s,i)=><View key={i}>{["title","publisher","url"].map(k=><InputField key={k} label={c[k==="title"?"source":k]} value={s[k]}
        onChangeText={v=>field("citations",form.citations.map((x,j)=>i===j?{...x,[k]:v}:x))}/>)}
        {button(c.remove,()=>field("citations",form.citations.filter((_,j)=>i!==j)))}</View>)}
      {form.citations.length<5 && button(c.add,()=>field("citations",[...form.citations,{title:"",publisher:"",url:""}]))}
      {button(c.save,()=>act("save"))}{button(t.back,()=>set(null))}
    </> : <>
      {rows===null && !error && <Skeleton label={t.loading} />}
      {rows?.length===0 && <AppText>{c.empty}</AppText>}
      {rows?.map(row=><View key={row.id} style={{gap:5}}><AppText>{c[row.kind]}, {row.locale}, {t.version} {row.version} {c[row.state] || ""}</AppText>
        <AppText variant="card">{row.question}</AppText><AppText>{row.answer}</AppText>
        <FactCheckSources sources={row.citations} validateUrl={citationUrl}/>
        {scope==="review" && button(c.approve,()=>act("approve",row))}
        {scope==="admin" && row.state!=="archived" && <>{button(c.edit,()=>set(row))}
          {(row.state==="reviewed" || row.kind==="support" && row.state==="draft") && button(c.publish,()=>act("publish",row))}
          {button(c.archive,()=>act("archive",row))}</>}
      </View>)}
    </>}
  </View>;
}

export function FaqDesk({navigation,route}) {
  const {language}=useLanguage();
  const c=faqCopy(language);
  const scope=route.name==="ReviewFaqs"?"review":"admin";
  return <SafeAreaView style={{flex:1}}><ScrollView contentContainerStyle={{padding:18,paddingBottom:84,gap:12}}>
    <ScreenHeader navigation={navigation} right={<LanguageSelector />} title={scope==="review"?c.review:c.manage}/>
    <FaqPanel scope={scope} />
  </ScrollView></SafeAreaView>;
}
