"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { api } from "../../lib/api";
import { ErrorState, LoadingState, useRemoteData } from "../app/RemoteState";
import styles from "./ArticleReader.module.css";

const labels = {
  en: ["Vaccine knowledge", "In this article", "Quick facts", "Reviewed", "Published", "Updated", "References"],
  rw: ["Inkingo", "Ibikubiye mu nyandiko", "Iby’ingenzi", "Yasuzumwe", "Yatangajwe", "Yavuguruwe", "Aho amakuru yavuye"],
  fr: ["Vaccination", "Sommaire", "En bref", "Révision", "Publication", "Mise à jour", "Références"],
};

export function GuideIndex() {
  const [language, choose] = useState("en");
  const { data, error, reload, loading } = useRemoteData(() => api.listArticles(language), [language]);
  return <section className={styles.index}>
    <label>{labels[language][0]} <select className="formSelect" value={language} onChange={e => choose(e.target.value)}>
      <option value="en">English</option><option value="rw">Kinyarwanda</option><option value="fr">Français</option>
    </select></label>
    {error && <ErrorState error={error} onRetry={reload} />}
    {loading ? <LoadingState label="Loading articles" /> : data?.map(a =>
      <Link key={a.id} href={`/vaccine-info/guide-${language}-${a.slug}`}>{a.title} · {a.reading_minutes} min <ArrowRight size={16}/></Link>)}
    {data?.length === 0 && !loading && <p>{({en:"No reviewed articles available yet.",fr:"Aucun article validé pour le moment.",rw:"Nta nyandiko irasuzumwa."})[language]}</p>}
  </section>;
}

function Diagram({ section }) {
  if (!section.figure) return null;
  return <figure aria-label={section.caption}>
    <div aria-hidden="true">{section.paths.map((path, i) =>
      <span key={path}>
        {i > 0 && <ArrowRight size={18}/>}
        <svg viewBox="0 0 72 72" width="60%" height="80" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
          <path d={path}/>
        </svg>
      </span>
    )}</div>
    <figcaption>{section.caption}</figcaption>
  </figure>;
}

export function ArticleReader({ id }) {
  const [,language,...parts] = id.split("-");
  const slug = parts.join("-");
  const l = labels[language];
  const { data: a, loading, error, reload } = useRemoteData(() => api.getArticle(slug, language), [slug,language]);
  if (loading) return <LoadingState label="Loading article" />;
  if (error || !a || !l) return <ErrorState error={error} onRetry={reload} />;
  return <div className={styles.reader} lang={language}>
    <nav aria-label={l[1]}><strong>{l[1]}</strong>
      {a.sections.map((s,i) => <a key={s.key} href={"#"+s.key}>{String(i+1).padStart(2,"0")} · {s.heading}</a>)}
      <a href="#sources">{l[6]}</a>
    </nav>
    <article>
      <header><Link href="/vaccine-info">← {l[0]}</Link><h1>{a.title}</h1><p>{a.summary}</p>
        <Diagram section={a.sections[0]}/>
        <small>{a.reading_minutes} min · {l[3]} ✓ {a.reviewed_at} · {a.reviewed_by}</small>
      </header>
      <h2>{l[2]}</h2>
      <dl>{a.facts.map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {a.sections.map((s,i) => <section key={s.key} id={s.key} className={["attention","serious","safety"].includes(s.key) ? styles.notice : ""}>
        <small>{String(i+1).padStart(2,"0")} / 16</small>
        <h2>{s.heading}</h2>
        {i > 0 && <Diagram section={s}/>}
        {s.paragraphs.map((p,j) => <p key={j}>{p}</p>)}
        {s.table.length > 0 && <table><thead><tr>{s.table[0].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{s.table.slice(1).map(([k,v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody></table>}
        {s.faq.map(([q,answer]) => <details key={q}><summary>{q}</summary><p>{answer}</p></details>)}
        <small>{s.sources.map(key => <a key={key} href={"#ref-"+key}>[{key}] </a>)}</small>
      </section>)}
      <section id="sources"><h2>{l[6]}</h2>
        <small>{l[4]} {a.published_at.slice(0,10)} · {l[5]} {a.updated_at.slice(0,10)} · v{a.version}</small>
        {Object.entries(a.references).map(([key,r]) => <section key={key} id={"ref-"+key}>
          <small>[{key}] {r.organization} · {r.kind} {r.published}</small>
          <h3><a href={r.url} target="_blank" rel="noreferrer">{r.title} ↗</a></h3>
          <p>{r.evidence}</p>
        </section>)}
      </section>
    </article>
  </div>;
}
