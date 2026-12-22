"use client";
import { useState } from "react";
import { api, getApiErrorMessage } from "../../lib/api";

export function AnswerReview({detail, token, expert = false, reload}) {
  const [updated, setUpdated] = useState(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const analysis = detail?.latest_analysis;
  if (analysis?.status !== "ready" || !analysis.answer) return null;
  const current = updated || detail;
  const receipt = detail.review_receipt;
  async function check() {
    setBusy(true);
    setMessage("");
    try {
      const next = receipt ? await api.guestReviewStatus(receipt)
        : await api.getQuestion(token, detail.question.id);
      if (!receipt && next.latest_analysis?.id !== analysis.id) {
        setMessage("A newer answer is available. Reopen the question to view it.");
      } else {
        setUpdated(next);
        if (!next.reviewed_at) setMessage("No expert notes yet.");
      }
    } catch (error) { setMessage(getApiErrorMessage(error)); }
    finally { setBusy(false); }
  }
  async function save() {
    setBusy(true);
    setMessage("");
    try {
      await api.addAnswerNote(token, detail.question.id, analysis.id, note.trim());
      setNote("");
      reload();
    } catch (error) { setMessage(getApiErrorMessage(error)); }
    finally { setBusy(false); }
  }
  return <section className="responseBlock" aria-label="Health expert review">
    <span className={current.reviewed_at ? "pill success" : "pill warning"}>
      {current.reviewed_at ? "Reviewed by a health expert" : "Awaiting expert review"}
    </span>
    {current.answer_notes?.map(item => <article key={item.id || item.created_at}>
      <p className="formHint">Health expert · <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time></p>
      <p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{item.note}</p>
    </article>)}
    {expert ? <div className="authForm">
      <label>Note on this AI answer
        <textarea className="formTextarea" maxLength={10000} value={note} onChange={e=>setNote(e.target.value)}
          placeholder="Clarify, correct or confirm a specific point."/>
      </label>
      <p className="formHint">The person who asked will see this note. Saving marks this answer as reviewed and leaves the AI text unchanged.</p>
      <button className="primaryButton" type="button" onClick={save} disabled={busy || !note.trim()}>{busy ? "Saving…" : "Save review note"}</button>
    </div> : (receipt || token) ? <button className="secondaryButton" type="button" onClick={check} disabled={busy}>{busy ? "Checking…" : "Check review status"}</button> : null}
    {message && <p role="status">{message}</p>}
  </section>;
}
