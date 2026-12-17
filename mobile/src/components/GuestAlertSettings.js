import { useRef, useState } from "react";
import { Switch, View } from "react-native";
import { api } from "../api/client";
import { useLanguage } from "../context/LanguageContext";
import { AppText } from "./AppText";
import { InputField } from "./InputField";
import { SecondaryButton } from "./PrimaryButton";

const copy = {
  en:{title:"Optional email alerts",consent:"I want a generic email when a new response is available. I can still track manually without email.",email:"Email address",request:"Send verification code",code:"Email verification code",verify:"Verify address",off:"Turn off and remove address",enabled:"Alerts are on",disabled:"Email alerts unavailable. Manual tracking still works.",requested:"If delivered, enter the code within 10 minutes.",invalid:"Check the address or verification code.",limited:"Too many attempts. Try again later.",removed:"Email alerts are off."},
  rw:{title:"Amamenyesha kuri imeli (ku bushake)",consent:"Ndashaka imeli rusange igihe igisubizo gishya kibonekeye. Nshobora gukomeza kugenzura nkoresheje ikode nta imeli.",email:"Aderesi ya imeli",request:"Ohereza kode yo kwemeza",code:"Kode yo kwemeza imeli",verify:"Emeza aderesi",off:"Hagarika kandi usibe aderesi",enabled:"Amamenyesha arakora",disabled:"Amamenyesha kuri imeli ntashoboka ubu. Ushobora gukomeza kugenzura nâ€™ikode.",requested:"Nubona imeli, injiza kode mu minota 10.",invalid:"Reba aderesi cyangwa kode yo kwemeza.",limited:"Wagerageje kenshi. Gerageza nyuma.",removed:"Amamenyesha kuri imeli yahagaritswe."},
  fr:{title:"Alertes facultatives par courriel",consent:"Je souhaite recevoir un courriel gÃ©nÃ©rique lorsquâ€™une nouvelle rÃ©ponse est disponible. Le suivi manuel reste possible sans courriel.",email:"Adresse Ã©lectronique",request:"Envoyer le code de vÃ©rification",code:"Code reÃ§u par courriel",verify:"VÃ©rifier lâ€™adresse",off:"DÃ©sactiver et supprimer lâ€™adresse",enabled:"Alertes activÃ©es",disabled:"Alertes indisponibles. Le suivi manuel reste accessible.",requested:"Si le courriel arrive, saisissez le code dans les 10 minutes.",invalid:"VÃ©rifiez lâ€™adresse ou le code.",limited:"Trop de tentatives. RÃ©essayez plus tard.",removed:"Alertes dÃ©sactivÃ©es."}
};

export function GuestAlertSettings({kind, reference, trackingCode}) {
  const {language,t} = useLanguage();
  const locale = Object.hasOwn(copy,language) ? language : "en";
  const c = copy[locale];
  const [page,setPage] = useState(null);
  const [consent,setConsent] = useState(false);
  const [address,setAddress] = useState("");
  const [code,setCode] = useState("");
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const lock = useRef(false);
  async function act(action) {
    if (lock.current) return;
    lock.current=true; setBusy(true); setNotice("");
    try {
      const body = {kind,reference,tracking_code:trackingCode};
      if (action==="subscribe") Object.assign(body,{address:address.trim(),consent,language:locale});
      if (action==="verify") body.verification=code.trim();
      const result = await api.guestAlertSettings(action,body);
      if (action==="status") setPage(result);
      if (action==="subscribe") { setAddress("");setCode("");setNotice(c.requested); }
      if (action==="verify" || action==="unsubscribe") {
        setPage({...page,verified:action==="verify"});setConsent(false);setAddress("");setCode("");
        setNotice(action==="verify" ? c.enabled : c.removed);
      }
    } catch(e) {
      setNotice(e.status===429 ? c.limited : e.status===422 ? c.invalid : e.status===503 ? c.disabled : t.genericError);
    } finally { lock.current=false; setBusy(false); }
  }
  return <View style={{gap:8}}>
    <SecondaryButton label={c.title} disabled={busy} onPress={()=>act("status")} />
    {page && <>
      {!page.available && <AppText>{c.disabled}</AppText>}
      {page.verified ? <AppText>{c.enabled}</AppText> : page.available && <>
        <AppText>{c.consent}</AppText><Switch accessibilityLabel={c.consent} value={consent} disabled={busy} onValueChange={setConsent} />
        {consent && <>
          <InputField label={c.email} value={address} autoCapitalize="none" keyboardType="email-address" onChangeText={setAddress} />
          <SecondaryButton label={c.request} disabled={busy || !address.trim()} onPress={()=>act("subscribe")} />
          <InputField label={c.code} value={code} autoCapitalize="none" autoCorrect={false} onChangeText={setCode} />
          <SecondaryButton label={c.verify} disabled={busy || !code.trim()} onPress={()=>act("verify")} />
        </>}
      </>}
      <SecondaryButton label={c.off} disabled={busy} onPress={()=>act("unsubscribe")} />
    </>}
    {!!notice && <AppText accessibilityRole="alert">{notice}</AppText>}
  </View>;
}
