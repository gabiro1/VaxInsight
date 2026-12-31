import { OPERATOR_NAME, OPERATOR_ADDRESS, SUPPORT_EMAIL } from "../../../lib/operator";
import Link from "next/link";
import { notFound } from "next/navigation";
import policies from "../../../lib/policies.json";
import { PrivacySettings } from "../../../components/PrivacyControls";

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(policies).map(section => ({ section }));
}
export async function generateMetadata({ params }) {
  return { title: (policies[(await params).section]?.[0] || "Information") + " | VaxInfo" };
}

export default async function PolicyPage({ params }) {
  const { section } = await params;
  if (!Object.hasOwn(policies, section)) notFound();
  const [title, sections] = policies[section];
  return <main className="policyPage">
    <Link href="/">VaxInfo home</Link>
    <h1>{title}</h1>
    <nav aria-label="Legal information">{Object.entries(policies).map(([key, [label]]) =>
      <Link key={key} aria-current={section === key ? "page" : undefined} href={"/legal/" + key}>{label}</Link>)}</nav>
    {sections.map(([heading, text]) => <section key={heading}><h2>{heading}</h2><p>{text}</p></section>)}
    {section === "delete-account" && <p><Link href="/settings">Open account settings</Link> · <a href={"mailto:" + SUPPORT_EMAIL + "?subject=VaxInfo%20account%20deletion"}>Request deletion by email</a></p>}
    {section === "cookies" && <PrivacySettings />}
    <section><h2>Operator and contact</h2>
      <p>{OPERATOR_NAME}</p>
      <p>{OPERATOR_ADDRESS}</p>
      <a href={"mailto:" + SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a>
    </section>
  </main>;
}
