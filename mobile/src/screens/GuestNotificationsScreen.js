import { InlineNotice } from "../components/InlineNotice";
import { Skeleton } from "../components/Skeleton";
import { useEffect, useState } from "react";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { AppText } from "../components/AppText";
import { ScreenHeader } from "../components/ScreenPrimitives";
import { PrimaryButton, TextButton } from "../components/PrimaryButton";
import { InputField } from "../components/InputField";
import { api } from "../api/client";
import { readAlertProfile, saveAlertProfile, clearAlertProfile } from "../utils/guestAlertProfile";

const labels = {
  en: ["Email notifications", "Email me when an expert reviews my narrative or an AI answer. This applies to new guest submissions on this device.", "Email address", "Send code", "Enter the six-digit code from your email within 10 minutes.", "Verification code", "Turn on notifications", "Notifications are on. Emails won’t include your submission or the reply.", "Turn off notifications", "Use another email or resend", "Check your email address or code.", "Too many attempts. Try again later.", "Email notifications are temporarily unavailable."],
  rw: ["Amamenyesha kuri imeli", "Menyesha kuri imeli igihe impuguke isuzumye inkuru yanjye cyangwa igisubizo cya AI. Ibi bireba ibyo nohereza nk’umushyitsi kuri iki gikoresho guhera ubu.", "Imeli", "Ohereza kode", "Andika kode y’imibare itandatu wohererejwe kuri imeli mu minota 10.", "Kode yo kwemeza", "Fungura amamenyesha", "Amamenyesha arafunguye. Imeli ntizagaragaza ibyo wohereje cyangwa igisubizo.", "Hagarika amamenyesha", "Hindura imeli cyangwa wongere wohereze", "Suzuma imeli cyangwa kode.", "Gerageza nyuma.", "Amamenyesha ntashoboka ubu."],
  fr: ["Notifications par courriel", "Prévenez-moi quand un expert examine mon récit ou une réponse de l’IA. Cela concerne mes prochains envois sans compte sur cet appareil.", "Adresse électronique", "Envoyer le code", "Saisissez les six chiffres reçus par courriel dans les 10 minutes.", "Code de vérification", "Activer les notifications", "Notifications activées. Le courriel ne contient ni votre envoi ni la réponse.", "Désactiver les notifications", "Changer d’adresse ou renvoyer le code", "Vérifiez votre adresse ou le code.", "Trop de tentatives. Réessayez plus tard.", "Notifications temporairement indisponibles."],
};

export function GuestNotificationsScreen({ navigation }) {
  const { t, language } = useLanguage();
  const { colors } = useTheme();
  const locale = labels[language] ? language : "en";
  const c = labels[locale];
  const [step, setStep] = useState("status");
  const [address, setAddress] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (action === "start") {
        const result = await api.guestAlertSettings("profile/start", {
          address: address.trim(), consent: true, language: locale,
        });
        await saveAlertProfile(result.token, false);
        setStep("verify");
        return;
      }
      const profile = await readAlertProfile();
      if (!profile) return setStep("start");
      const body = { token: profile.token };
      if (action === "verify") body.verification = code.trim();
      const result = await api.guestAlertSettings("profile/" + action, body);
      if (result.verified) {
        await saveAlertProfile(profile.token, true);
        setAddress("");
        setStep("off");
      } else if (result.pending) {
        setStep("verify");
      } else {
        await clearAlertProfile();
        setStep("start");
      }
      setCode("");
    } catch (e) {
      setError(e.status === 422 ? c[10] : e.status === 429 ? c[11] : c[12]);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { run("status"); }, []);

  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.creamLight }}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 18 }}>
      <ScreenHeader navigation={navigation} title={c[0]} />
      {step === "status" && !error && <Skeleton label={t.loading} variant="detail" count={1} />}
      {step === "start" && <>
        <AppText>{c[1]}</AppText>
        <InputField label={c[2]} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
          value={address} onChangeText={setAddress} editable={!busy} />
      </>}
      {step === "verify" && <>
        <AppText>{c[4]}</AppText>
        <InputField label={c[5]} keyboardType="number-pad" autoComplete="one-time-code"
          value={code} onChangeText={setCode} editable={!busy} maxLength={6} />
      </>}
      {step === "off" && <AppText>{c[7]}</AppText>}
      {!!error && <InlineNotice message={error} />}
      {(step !== "status" || !!error) && <PrimaryButton label={{ start: c[3], verify: c[6], off: c[8], status: t.retry }[step]}
        loading={busy} disabled={busy || (step === "start" && !address.trim()) || (step === "verify" && code.length !== 6)}
        onPress={() => run(step)} />}
      {step === "verify" && <TextButton label={c[9]} disabled={busy} onPress={() => run("off")} />}
    </ScrollView>
  </SafeAreaView>;
}
