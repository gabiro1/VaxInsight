import { safeSource } from "./privateFactCheck.js";

export const categories = ["scheduling_access", "records", "general_information", "unclassified"];
const labels = {
  "en": {
    "references": "Expert-supplied references",
    "publisher": "Publisher or organization",
    "routing": "Routing category",
    "scheduling_access": "Scheduling or access",
    "records": "Records",
    "general_information": "General information",
    "unclassified": "Unclassified",
    "invalid": "Use a title, publisher and distinct HTTPS address for each reference."
  },
  "rw": {
    "references": "Inkomoko zatanzwe n’impuguke",
    "publisher": "Uwatangaje cyangwa ikigo",
    "routing": "Icyiciro cy’ikibazo",
    "scheduling_access": "Gahunda cyangwa uburyo bwo kugera kuri serivisi",
    "records": "Inyandiko",
    "general_information": "Amakuru rusange",
    "unclassified": "Nta cyiciro",
    "invalid": "Kuri buri nkomoko, andika umutwe, uwatangaje na aderesi ya HTTPS itandukanye."
  },
  "fr": {
    "references": "Références fournies par l’expert",
    "publisher": "Éditeur ou organisme",
    "routing": "Catégorie d’orientation",
    "scheduling_access": "Rendez-vous ou accès",
    "records": "Documents",
    "general_information": "Informations générales",
    "unclassified": "Non classée",
    "invalid": "Indiquez un titre, un organisme et une adresse HTTPS distincte pour chaque référence."
  }
};
export const answerLabels = language => labels[language] || labels.en;

export function citationUrl(input) {
  const url = safeSource(input);
  return url?.startsWith("https://") ? url : null;
}

export function buildPrivateAnswer(text, rows, correction) {
  const response = text.trim();
  if (!response || rows.length > 5) return null;
  const citations = [];
  const urls = new Set();
  for (const row of rows) {
    const url = citationUrl(row.url);
    const title = row.title.trim();
    const publisher = row.publisher.trim();
    if (!title || !publisher || title.length > 255 || publisher.length > 255 || !url || urls.has(url)) return null;
    urls.add(url);
    citations.push({title, publisher, url});
  }
  return {response, citations, ...(correction ? {routing_category: correction} : {})};
}
