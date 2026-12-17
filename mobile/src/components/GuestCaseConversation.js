import { useRef, useState } from "react";
import { View } from "react-native";
import { api } from "../api/client";
import { AppText } from "./AppText";
import { MultilineField } from "./InputField";
import { SecondaryButton } from "./PrimaryButton";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";

const labels = {
  en: ["Private follow-up", "Guest", "Approved expert response", "Message (omit personal identifiers)", "Send privately", "Approve and send to this guest", "Already received", "Case closed", "Unavailable. Check your receipt or assignment.", "Conversation changed. Reload before sending.", "Try again later.", "No messages yet."],
  rw: ["Gukurikirana mu ibanga", "Umushyitsi", "Igisubizo cyemejwe nâ€™impuguke", "Ubutumwa (irinde amakuru akuranga)", "Ohereza mu ibanga", "Emeza kandi woherereze uyu mushyitsi", "Ubutumwa bwakiriwe", "Dosiye yarafunzwe", "Ntibishoboka. Reba icyemezo cyangwa dosiye washinzwe.", "Ubutumwa bwarahindutse. Ongera upakire mbere yo kohereza.", "Gerageza nyuma.", "Nta butumwa burimo."],
  fr: ["Suivi privÃ©", "InvitÃ©", "RÃ©ponse approuvÃ©e par un expert", "Message (omettez les donnÃ©es identifiantes)", "Envoyer en privÃ©", "Approuver et envoyer Ã  cet invitÃ©", "Message dÃ©jÃ  reÃ§u", "Dossier clos", "Indisponible. VÃ©rifiez votre reÃ§u ou votre affectation.", "La conversation a changÃ©. Rechargez-la avant lâ€™envoi.", "RÃ©essayez plus tard.", "Aucun message."]
};

export function GuestCaseConversation({ credentials, assignmentId }) {
  const { language, t } = useLanguage();
  const { authenticatedRequest } = useAuth();
  const c = labels[language] || labels.en;
  const [thread, setThread] = useState(null);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const uncertain = useRef(null);
  async function run(send) {
    if (lock.current || (send && (!thread || thread.closed || !message.trim()))) return;
    lock.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const addition = send ? {expected_sequence:thread.sequence, narrative_version:thread.narrative_version,
        message:message.trim()} : null;
      if (send) uncertain.current = addition;
      const data = assignmentId
        ? await authenticatedRequest(token => api.staffGuestCase(token, assignmentId, addition))
        : await api.guestCase(credentials, addition);
      const pending = uncertain.current;
      const confirmed = pending && data.narrative_version === pending.narrative_version &&
        data.messages.some(row => row.sequence === pending.expected_sequence + 1 &&
          row.kind === (assignmentId ? "expert_approved" : "guest") && row.message === pending.message);
      setThread(data);
      if (send || confirmed) setMessage("");
      if (data.duplicate || confirmed) setNotice(6);
      uncertain.current = null;
    } catch (error) {
      setThread(null);
      setNotice([401,403,404].includes(error.status) ? 8 : error.status === 409 ? 9 : 10);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return <View>
    <SecondaryButton label={thread ? t.retry : c[0]} disabled={busy} onPress={() => run(false)} />
    {notice !== null && <AppText accessibilityRole="alert">{c[notice]}</AppText>}
    {thread && <>
      {!thread.messages.length && <AppText>{c[11]}</AppText>}
      {thread.messages.map(row => <AppText key={row.sequence}>{c[row.kind === "guest" ? 1 : 2]} Â· {row.message}</AppText>)}
      {thread.closed ? <AppText>{c[7]}</AppText> : <>
        <MultilineField label={c[3]} value={message} onChangeText={setMessage} maxLength={2000} editable={!busy} />
        <SecondaryButton label={assignmentId ? c[5] : c[4]} disabled={busy || !message.trim()} onPress={() => run(true)} />
      </>}
    </>}
  </View>;
}
