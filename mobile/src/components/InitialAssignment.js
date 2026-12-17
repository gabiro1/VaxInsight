import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { useLanguage } from "../context/LanguageContext";
import { AdminCard, ChoiceChip } from "./AdminComponents";
import { AppText } from "./AppText";
import { SecondaryButton } from "./PrimaryButton";
import { submitInitialAssignment } from "../utils/initialAssignment";

export function InitialAssignment({ request, onCreated }) {
  const { language, t } = useLanguage();
  const c = language === "rw" ? {
    title:"Shyiraho ushinzwe gusuzuma", narratives:"Hitamo dosiye", experts:"Hitamo impuguke mu buzima",
    empty:"Nta mahitamo ahari.", more:"Ipaji ikurikira", previous:"Ipaji ibanza", stale:"Amahitamo yahindutse. Ongera uhitemo.",
    failed:"Igikorwa nticyakunze.", done:"Dosiye yashinzwe impuguke."
  } : {
    title:"Create review assignment", narratives:"Choose a narrative", experts:"Choose a Health Expert",
    empty:"No eligible options.", more:"Next page", previous:"Previous page", stale:"The selection changed. Reload and choose again.",
    failed:"The request failed.", done:"Review assignment created."
  };
  const [stage, setStage] = useState(null);
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState(null);
  const [narrative, setNarrative] = useState(null);
  const [expert, setExpert] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, refresh] = useState(0);
  const lock = useRef(false);
  function chooseStage(next) {
    setOffset(0); setPage(null); setExpert(null); setError(""); setStage(next);
    if (next !== "experts") setNarrative(null);
  }
  useEffect(() => {
    if (!stage) return;
    let active = true;
    request(token => api.assignmentOptions(token,stage,offset)).then(data => {
      if (active) setPage(data);
    }).catch(e => { if (active) setError(e.status === 403 ? "denied" : "failed"); });
    return () => { active = false; };
  }, [request, stage, offset, revision]);
  async function save() {
    if (lock.current || busy) return;
    setBusy(true);
    try {
      if (await submitInitialAssignment(lock,request,api,narrative,expert)) {
        chooseStage(null); setSuccess(true); await onCreated();
      }
    } catch(e) {
      setPage(null); setExpert(null); setNarrative(null);
      setError(e.status === 403 ? "denied" : [404,409,422].includes(e.status) ? "stale" : "failed");
    } finally { setBusy(false); }
  }
  function turnPage(next) { setPage(null); setExpert(null); setOffset(next); }
  return <AdminCard>
    {!stage ? <>
      {success && <AppText>{c.done}</AppText>}
      <SecondaryButton label={c.title} onPress={() => { setSuccess(false); chooseStage("narratives"); }} />
    </> : <>
      <AppText variant="section">{c[stage]}</AppText>
      {narrative && <AppText>{narrative.label}</AppText>}
      {error ? <>
        <AppText accessibilityRole="alert">{error === "denied" ? t.notAuthorized : c[error]}</AppText>
        {error !== "denied" && <SecondaryButton label={t.retry} onPress={() => { chooseStage("narratives"); refresh(n => n + 1); }} />}
      </> : !page ? <AppText>{t.loading}</AppText> : <>
        {!page.items.length && <AppText>{c.empty}</AppText>}
        {page.items.map(item => <ChoiceChip key={item.id} label={item.label} selected={expert?.id === item.id}
          onPress={() => { if (busy) return; if (stage === "experts") setExpert(item);
            else { setNarrative(item); chooseStage("experts"); } }} />)}
        {offset > 0 && <SecondaryButton disabled={busy} label={c.previous} onPress={() => turnPage(Math.max(0,offset-20))} />}
        {page.next_offset != null && <SecondaryButton disabled={busy} label={c.more} onPress={() => turnPage(page.next_offset)} />}
        {expert && <SecondaryButton loading={busy} label={c.title} onPress={save} />}
      </>}
      <SecondaryButton disabled={busy} label={t.cancel} onPress={() => chooseStage(null)} />
    </>}
  </AdminCard>;
}
