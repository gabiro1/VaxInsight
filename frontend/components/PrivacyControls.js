"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { countVisit } from "../lib/api";

const key = "vaxinfo.privacy.v1";
const eligible = new Set(["/", "/resources", "/why", "/how-it-works", "/vaccine-info"]);
export function PrivacySettings() {
  return <button type="button" className="secondaryButton" onClick={() => window.dispatchEvent(new Event("privacy-settings"))}>Change cookie preferences</button>;
}

export function PrivacyControls() {
  const pathname = usePathname();
  const [choice, setChoice] = useState(null);
  const [open, setOpen] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const last = useRef(null);
  const panel = useRef(null);
  const origin = useRef(null);
  useEffect(() => {
    function read() {
      let saved;
      try { saved = localStorage.getItem(key); } catch {}
      const valid = saved === "allow" || saved === "essential";
      setChoice(valid ? saved : null);
      setOpen(!valid);
    }
    function edit() {
      origin.current = document.activeElement;
      setOpen(true);
      requestAnimationFrame(() => panel.current?.focus());
    }
    const sync = event => { if (!event.key || event.key === key) read(); };
    read();
    window.addEventListener("privacy-settings", edit);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("privacy-settings", edit);
      window.removeEventListener("storage", sync);
    };
  }, []);
  useEffect(() => {
    if (choice !== "allow" || !eligible.has(pathname)) { last.current = null; return; }
    if (last.current !== pathname) {
      last.current = pathname;
      countVisit();
    }
  }, [choice, pathname]);
  function save(value) {
    try { localStorage.setItem(key, value); setTemporary(false); }
    catch { setTemporary(true); }
    setChoice(value);
    setOpen(false);
    origin.current?.focus();
    origin.current = null;
  }
  if (!open) return temporary ? <p role="status">Storage unavailable. Your choice applies to this page session.</p> : null;
  return <aside ref={panel} tabIndex={-1} className="privacyBar" aria-label="Cookie preferences">
    <div><strong>Cookie preferences</strong>
      <p>We use essential storage for sign-in and preferences. Allow optional analytics to count public page visits without sending your questions. <Link href="/legal/cookies">Storage details</Link></p>
      {choice && <p>Current choice: {choice === "allow" ? "Analytics allowed" : "Essential only"}</p>}
    </div>
    <button type="button" onClick={() => save("essential")}>Essential only</button>
    <button type="button" onClick={() => save("allow")}>Allow analytics</button>
  </aside>;
}

export function FormConsent({ account = false, ai = false }) {
  return <div className="formConsent">
    <label><input type="checkbox" required />
      <span>{account ? "I agree to the terms and the use of my information to create and manage my account." :
        "I consent to storing and reviewing my submission. " + (ai ? "Published answers may be public." : "Approved narratives may be public.")}</span>
    </label>
    {ai && <label><input type="checkbox" name="external_ai" />
      <span>Optional: send my question to an external AI provider for a fuller explanation. Leave unchecked for local answers.</span>
    </label>}
    <Link href="/legal/privacy" target="_blank" rel="noopener noreferrer">Privacy policy (new tab)</Link>
    <Link href="/legal/terms" target="_blank" rel="noopener noreferrer">Terms (new tab)</Link>
  </div>;
}
