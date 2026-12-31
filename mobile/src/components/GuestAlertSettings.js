import { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { api } from "../api/client";
import { useLanguage } from "../context/LanguageContext";
import { AppText } from "./AppText";
import { InputField } from "./InputField";
import { SecondaryButton } from "./PrimaryButton";

const copy = {
  en:{title:"Email alerts",change:"Change email or resend",consent:"Email me when a reply is ready. The email won’t include my submission or the reply.",email:"Email address",request:"Send verification code",code:"Email verification code",verify:"Verify address",off:"Turn off and remove address",enabled:"Alerts are on",disabled:"Email alerts unavailable. Manual tracking still works.",requested:"Enter the code from your email within 10 minutes.",invalid:"Check the address or verification code.",limited:"Too many attempts. Try again later.",removed:"Email alerts are off."},
  rw:{title:"Amamenyesha kuri imeli",change:"Hindura imeli cyangwa wongere wohereze",consent:"Ndashaka imeli rusange igihe igisubizo gishya kibonekeye. Nshobora gukomeza kugenzura nkoresheje ikode nta imeli.",email:"Aderesi ya imeli",request:"Ohereza kode yo kwemeza",code:"Kode yo kwemeza imeli",verify:"Emeza aderesi",off:"Hagarika kandi usibe aderesi",enabled:"Amamenyesha arakora",disabled:"Amamenyesha kuri imeli ntashoboka ubu. Ushobora gukomeza kugenzura n’ikode.",requested:"Nubona imeli, injiza kode mu minota 10.",invalid:"Reba aderesi cyangwa kode yo kwemeza.",limited:"Wagerageje kenshi. Gerageza nyuma.",removed:"Amamenyesha kuri imeli yahagaritswe."},
  fr:{title:"Alertes par courriel",change:"Modifier le courriel ou renvoyer le code",consent:"Je souhaite recevoir un courriel générique lorsqu’une nouvelle réponse est disponible. Le suivi manuel reste possible sans courriel.",email:"Adresse électronique",request:"Envoyer le code de vérification",code:"Code reçu par courriel",verify:"Vérifier l’adresse",off:"Désactiver et supprimer l’adresse",enabled:"Alertes activées",disabled:"Alertes indisponibles. Le suivi manuel reste accessible.",requested:"Si le courriel arrive, saisissez le code dans les 10 minutes.",invalid:"Vérifiez l’adresse ou le code.",limited:"Trop de tentatives. Réessayez plus tard.",removed:"Alertes désactivées."}
};

export function GuestAlertSettings({ kind, reference, trackingCode }) {
  const { language, t } = useLanguage();
  const { colors } = useTheme();
  const locale = Object.hasOwn(copy, language) ? language : "en";
  const c = copy[locale];
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState("idle");
  const [address, setAddress] = useState("");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function act(action) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setNotice("");
    try {
      const body = { kind, reference, tracking_code: trackingCode };
      if (action === "subscribe") {
        Object.assign(body, { address: address.trim(), consent: true, language: locale });
      }
      if (action === "verify") body.verification = code.trim();
      const result = await api.guestAlertSettings(action, body);
      if (action === "status") {
        if (result.verified) setStep("on");
        else if (!result.available) setStep("disabled");
        else setStep(result.pending ? "verify" : "email");
      } else {
        setCode("");
        setAddress("");
        if (action === "subscribe") setStep("verify");
        if (action === "verify") setStep("on");
        if (action === "unsubscribe") {
          setStep("email");
          setOpen(false);
        }
      }
    } catch (e) {
      setNotice(e.status === 429 ? c.limited : e.status === 422 ? c.invalid :
        e.status === 503 ? c.disabled : t.genericError);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function toggle() {
    setOpen(!open);
    setNotice("");
    if (!open) act("status");
    else {
      setAddress("");
      setCode("");
    }
  }

  return <View style={{ gap: 10 }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
      disabled={busy} onPress={toggle}
      style={{ flexDirection: "row", alignItems: "center", minHeight: 48, gap: 10 }}>
      <Ionicons name="mail-outline" size={20} color={colors.ink} />
      <AppText style={{ flex: 1 }}>{step === "on" ? c.enabled : c.title}</AppText>
      <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.ink} />
    </Pressable>
    {open && <>
      {step === "idle" && busy && <AppText>{t.loading}</AppText>}
      {step === "disabled" && <AppText>{c.disabled}</AppText>}
      {step === "email" && <>
        <AppText>{c.consent}</AppText>
        <InputField label={c.email} value={address} autoCapitalize="none" autoCorrect={false}
          editable={!busy} keyboardType="email-address" onChangeText={setAddress} />
        <SecondaryButton label={c.request} disabled={busy || !address.trim()} onPress={() => act("subscribe")} />
      </>}
      {step === "verify" && <>
        <AppText>{c.requested}</AppText>
        <InputField label={c.code} value={code} autoCapitalize="none" autoCorrect={false}
          editable={!busy} onChangeText={setCode} />
        <SecondaryButton label={c.verify} disabled={busy || !code.trim()} onPress={() => act("verify")} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => {
          setStep("email"); setCode(""); setNotice("");
        }}><AppText style={{ color: colors.accentText, paddingVertical: 10 }}>{c.change}</AppText></Pressable>
      </>}
      {step === "on" && <SecondaryButton label={c.off} disabled={busy} onPress={() => act("unsubscribe")} />}
      {!!notice && <AppText accessibilityRole="alert">{notice}</AppText>}
    </>}
  </View>;
}
