export function staffRole(user) {
  if (!user || user.is_active === false || (user.status && user.status !== "active")) return null;
  return ["chw", "reviewer"].includes(user.role) ? user.role : null;
}

export function safeSource(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function approvedReply(tracking) {
  const reply = tracking?.approved_fact_check;
  if (typeof reply?.response !== "string" || !reply.response.trim()) return null;
  const sources = (Array.isArray(reply.sources) ? reply.sources : []).flatMap(source => {
    const url = safeSource(source?.url);
    return url && typeof source.title === "string" ? [{ title: source.title, url }] : [];
  });
  return { response: reply.response, sources, ...(reply.resolved === true ? {resolved:true} : {}) };
}

export function actions(role, state, canResolve = false) {
  if (role === "reviewer" && state === "approved" && canResolve === true) return ["resolve"];
  if (role === "chw" && ["returned", "draft"].includes(state)) return ["draft", "submit"];
  if (role === "reviewer" && state === "submitted") return ["approved", "returned", "rejected"];
  return [];
}

const en = {
  resolve: "Mark this revision resolved", resolved: "This revision is resolved", resolvedCount: "Resolved narratives (included in approved replies)",
  title: "Narrative responses", narrative: "Community narrative", approvedTitle: "Approved private response", report: "Describe the claim and, if known, its source. Leave out names, phone numbers and other identifying details.",
  draftHelp: "Write a correction for the person who reported the claim. Cite the evidence supporting it.",
  reviewHelp: "Review the wording and sources in this exact revision. Approval delivers it privately to the original submitter. Only staff can see the expert’s notes.",
  assignHelp: "Choose a community health worker and a health expert. Changing an assignment starts a fresh draft.",
  revision: "Revision", response: "Response", reason: "Expert review notes", add: "Add source", remove: "Remove source", source: "Source title", url: "Source URL", chw: "Community health worker", reviewer: "Health expert", assignment: "Assign staff", draft: "Save draft", submit: "Submit for review", approved: "Approve", returned: "Return for revision", rejected: "Reject", empty: "No narratives are available yet.", more: "Next page", first: "First page", retry: "Reload", back: "Back", loading: "Loading…", changed: "The revision or your access has changed. Reload your queue.", failed: "Request failed. Reload to check the current revision.", invalid: "Enter a response and a title and valid web address for each source.", choose: "Select both staff members.", noStaff: "No eligible staff on this page.", queue: "Community narratives", unassigned: "Awaiting response",
  states: {draft:"Draft", submitted:"Submitted", returned:"Returned", rejected:"Rejected", approved:"Approved"}
};
const rw = {
  resolve: "Soza isuzuma ry’iyi nyandiko", resolved: "Isuzuma ry’iyi nyandiko ryarasojwe", resolvedCount: "Inyandiko zasojwe (zibarwa no mu zifite igisubizo cyemejwe)",
  title: "Ibisubizo by’inkuru", narrative: "Inkuru y’umuturage", approvedTitle: "Igisubizo cyemejwe mu ibanga", report: "Sobanura amakuru wumvise n’aho yaturutse niba uhazi. Ntushyiremo amazina, telefoni cyangwa ibindi biranga umuntu.",
  draftHelp: "Andika igisubizo gikosora amakuru ku muntu wayatanze. Garagaza ibimenyetso gishingiyeho.",
  reviewHelp: "Suzuma amagambo n’inkomoko muri iyi nyandiko. Nuyemeza, igisubizo kizahabwa gusa uwatanze amakuru. Ibisobanuro by’abakozi biguma mu ibanga.",
  assignHelp: "Hitamo umujyanama w’ubuzima n’impuguke mu buzima. Guhindura abashinzwe dosiye bitangiza inyandiko nshya.",
  revision:"Inyandiko ya", response:"Igisubizo", reason:"Ibitekerezo by’impuguke ku isuzuma", add:"Ongeraho inkomoko", remove:"Kuraho inkomoko", source:"Izina ry’inkomoko", url:"Aderesi y’inkomoko", chw:"Umujyanama w’ubuzima", reviewer:"Impuguke mu buzima", assignment:"Shinga abakozi dosiye", draft:"Bika inyandiko", submit:"Ohereza ngo isuzumwe", approved:"Emeza", returned:"Subiza ngo ikosorwe", rejected:"Anga", empty:"Nta nkuru ziriho.", more:"Ipaji ikurikira", first:"Ipaji ya mbere", retry:"Ongera upakire", back:"Subira inyuma", loading:"Birimo gupakirwa…", changed:"Inyandiko cyangwa uburenganzira byahindutse. Ongera upakire urutonde.", failed:"Igikorwa nticyakunze. Ongera upakire urebe inyandiko iriho.", invalid:"Andika igisubizo, izina na aderesi nyayo ya buri nkomoko.", choose:"Hitamo abakozi bombi.", noStaff:"Nta mukozi wujuje ibisabwa kuri iyi paji.", queue:"Inkuru z’abaturage", unassigned:"Itegereje igisubizo",
  states:{draft:"Inyandiko ibanza", submitted:"Yoherejwe", returned:"Yasubijwe", rejected:"Yanzwe", approved:"Yemejwe"}
};
const fr = {
  resolve: "Marquer cette version comme résolue", resolved: "Cette version est résolue", resolvedCount: "Signalements résolus (inclus dans les réponses approuvées)",
  "title": "Réponses aux récits",
  "narrative": "Récit de la communauté",
  "approvedTitle": "Réponse privée approuvée",
  "report": "Décrivez les propos signalés et leur source si vous la connaissez. Omettez les noms, numéros de téléphone et autres renseignements personnels.",
  "draftHelp": "Rédigez une correction pour la personne qui a signalé ces propos et citez vos sources.",
  "reviewHelp": "Examinez le texte et les sources de cette version. Après approbation, seule la personne à l’origine du signalement reçoit la réponse. Les commentaires restent internes.",
  "assignHelp": "Choisissez un agent de santé communautaire et un expert de santé. Une réaffectation ouvre un nouveau brouillon.",
  "revision": "Version",
  "response": "Réponse",
  "reason": "Notes de l’expert",
  "add": "Ajouter une source",
  "remove": "Retirer la source",
  "source": "Titre de la source",
  "url": "Adresse de la source",
  "chw": "Agent de santé communautaire",
  "reviewer": "Expert de santé",
  "assignment": "Affecter le personnel",
  "draft": "Enregistrer le brouillon",
  "submit": "Soumettre pour examen",
  "approved": "Approuver",
  "returned": "Renvoyer pour correction",
  "rejected": "Rejeter",
  "empty": "Aucun dossier disponible.",
  "more": "Page suivante",
  "first": "Première page",
  "retry": "Recharger",
  "back": "Retour",
  "loading": "Chargement…",
  "changed": "La version ou votre accès a changé. Rechargez la liste.",
  "failed": "La demande a échoué. Rechargez la version actuelle.",
  "invalid": "Saisissez une réponse, un titre et une adresse web valide pour chaque source.",
  "choose": "Sélectionnez les deux intervenants.",
  "noStaff": "Aucun intervenant admissible sur cette page.",
  "queue": "Dossiers",
  "unassigned": "En attente de réponse",
  "states": {
    "draft": "Brouillon",
    "submitted": "Soumis",
    "returned": "Renvoyé",
    "rejected": "Rejeté",
    "approved": "Approuvé"
  }
};
export const privateCopy = language => ({ en, rw, fr }[language] || en);
