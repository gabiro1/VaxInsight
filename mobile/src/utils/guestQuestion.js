const copy = {
  en: {
    audience:"The guest can read the answer with their private tracking code.",
    title:"Private guest question", notice:"Ask a Health Expert without an account or email. Leave out identifying details.",
    track:"Track a private question", ask:"Ask privately", saved:"Save this code privately. Anyone with it can read the answer.",
    code:"Private tracking code", invalid:"Check your tracking code and try again.", disabled:"Private guest questions are currently unavailable.",
    pending:"Waiting for a Health Expert", failed:"Could not load the answer. Try again.", uncertain:"No receipt was confirmed. Resending may create another question.", limited:"Too many requests. Try again later."
  },
  rw: {
    audience:"Umushyitsi ashobora gusoma igisubizo akoresheje kode ye y’ibanga.",
    title:"Ikibazo cy’umushyitsi mu ibanga", notice:"Baza impuguke mu buzima udafite konti cyangwa imeli. Irinde amakuru akuranga.",
    track:"Kurikirana ikibazo cy’ibanga", ask:"Baza mu ibanga", saved:"Bika iyi kode mu ibanga. Uyifite ashobora gusoma igisubizo.",
    code:"Ikode y’ibanga", invalid:"Suzuma kode yawe wongere ugerageze.", disabled:"Kubaza mu ibanga nk’umushyitsi ntibishoboka ubu.",
    pending:"Gitegereje impuguke mu buzima", failed:"Igisubizo nticyabonetse. Ongera ugerageze.", uncertain:"Icyemezo nticyabonetse. Kongera kohereza bishobora gutuma ikibazo cyandikwa kabiri.", limited:"Ubusabe ni bwinshi. Gerageza nyuma."
  },
  fr: {
    audience:"La personne peut lire la réponse avec son code de suivi privé.",
    title:"Question privée sans compte", notice:"Posez votre question sans compte ni courriel. Évitez les renseignements personnels.",
    track:"Suivre une question privée", ask:"Poser en privé", saved:"Gardez ce code secret. Toute personne qui le possède peut lire la réponse.",
    code:"Code de suivi privé", invalid:"Vérifiez votre code de suivi et réessayez.", disabled:"Les questions privées sans compte sont actuellement indisponibles.",
    pending:"En attente d’un expert de santé", failed:"Impossible de charger la réponse. Réessayez.", uncertain:"Aucun reçu confirmé. Un nouvel envoi pourrait créer un doublon.", limited:"Trop de demandes. Réessayez plus tard."
  }
};
export const guestQuestionCopy = language => copy[language] || copy.en;
export function validGuestReceipt(data) {
  return typeof data?.tracking_code === "string" && /^[A-Za-z0-9_-]{32,128}$/.test(data.tracking_code);
}
