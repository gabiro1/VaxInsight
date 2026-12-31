import Link from "next/link";
import { SUPPORT_EMAIL } from "../../lib/operator";
import styles from "./AppTour.module.css";

const steps = [
  ["ask", "Ask in your own words", "Choose a suggested question or type your own. Leave out names, contact details and medical records.", "The question screen with three suggested prompts"],
  ["reply", "Read the answer", "Start with the short answer, then read the explanation. If you are unsure, ask a health professional.", "A sample question with its AI explanation"],
  ["detail", "Check the original source", "Open a vaccine article and choose Open original source to check the reference for yourself.", "An article with an original source button"],
  ["preferences", "Choose what to share", "In your profile, decide whether an external AI provider may help explain your questions. Change your choice at any time.", "Guest profile showing optional AI consent"],
];

export function AppTour() {
  const play = process.env.NEXT_PUBLIC_PLAY_URL;
  return <section className={styles.tour} id="app-tour" aria-labelledby="tour-heading">
    <div className={styles.wrap}>
      <p className={styles.kicker}>Inside the Android app</p>
      <h2 id="tour-heading">From a question to its sources</h2>
      <ol className={styles.grid}>
        {steps.map(([id,title,copy,alt],i) => <li key={id}>
          <img src={"/tour/"+id+".webp"} width="552" height="1195" loading="lazy" decoding="async" alt={alt}/>
          <h3><span>0{i+1}</span>{title}</h3><p>{copy}</p>
        </li>)}
      </ol>
      <div className={styles.guide}>
        <div><h3>Before you rely on an answer</h3>
          <p>VaxInfo provides education. AI can make mistakes. A qualified clinician can advise you about personal decisions. In an emergency, contact local emergency services immediately.</p>
        </div>
        <nav aria-label="App support">
          <Link href="/resources">Browse resources</Link>
          <Link href="/legal/privacy">Privacy policy</Link>
          <Link href="/legal/delete-account">Delete an account</Link>
          <a href={"mailto:"+SUPPORT_EMAIL}>Support · {SUPPORT_EMAIL}</a>
          {play?.startsWith("https://play.google.com/store/apps/details?") && <a href={play}>Get VaxInfo on Google Play</a>}
        </nav>
      </div>
    </div>
  </section>;
}
