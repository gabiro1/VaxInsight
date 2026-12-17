const copy = {
  en: {
    audience:"This guest can retrieve the answer using the reference and private code.",
    title:"Private guest question", notice:"Ask a Health Expert without an account or email. Leave out identifying details. Anyone with your reference and private code can read the answer.",
    track:"Track a private question", ask:"Ask privately", saved:"Save both values privately before leaving. You need both to check the answer.",
    reference:"Question reference", code:"Private tracking code", invalid:"Check the reference and private code.", disabled:"Private guest questions are currently unavailable.",
    pending:"Waiting for a Health Expert", failed:"Could not load the answer. Try again.", uncertain:"No receipt was confirmed. Resending may create another question.", limited:"Too many requests. Try again later."
  },
  rw: {
    audience:"Uyu mushyitsi ashobora gusoma igisubizo akoresheje nimero nâ€™ikode yâ€™ibanga.",
    title:"Ikibazo cyâ€™umushyitsi mu ibanga", notice:"Baza impuguke mu buzima udafite konti cyangwa imeli. Irinde amakuru akuranga. Ufite nimero nâ€™ikode yawe yâ€™ibanga ashobora gusoma igisubizo.",
    track:"Kurikirana ikibazo cyâ€™ibanga", ask:"Baza mu ibanga", saved:"Bika nimero nâ€™ikode mu ibanga mbere yo kuva hano. Byombi birakenewe kugira ngo urebe igisubizo.",
    reference:"Nimero yâ€™ikibazo", code:"Ikode yâ€™ibanga", invalid:"Reba nimero yâ€™ikibazo nâ€™ikode yâ€™ibanga.", disabled:"Kubaza mu ibanga nkâ€™umushyitsi ntibishoboka ubu.",
    pending:"Gitegereje impuguke mu buzima", failed:"Igisubizo nticyabonetse. Ongera ugerageze.", uncertain:"Icyemezo nticyabonetse. Kongera kohereza bishobora gutuma ikibazo cyandikwa kabiri.", limited:"Ubusabe ni bwinshi. Gerageza nyuma."
  },
  fr: {
    audience:"Cet invitÃ© peut consulter la rÃ©ponse avec la rÃ©fÃ©rence et le code privÃ©.",
    title:"Question privÃ©e sans compte", notice:"Posez une question Ã  un expert de santÃ© sans compte ni courriel. Omettez les dÃ©tails identifiants. Toute personne disposant de la rÃ©fÃ©rence et du code privÃ© peut lire la rÃ©ponse.",
    track:"Suivre une question privÃ©e", ask:"Poser en privÃ©", saved:"Conservez ces deux valeurs en lieu sÃ»r avant de quitter cet Ã©cran. Elles sont nÃ©cessaires pour consulter la rÃ©ponse.",
    reference:"RÃ©fÃ©rence de la question", code:"Code de suivi privÃ©", invalid:"VÃ©rifiez la rÃ©fÃ©rence et le code privÃ©.", disabled:"Les questions privÃ©es sans compte sont actuellement indisponibles.",
    pending:"En attente dâ€™un expert de santÃ©", failed:"Impossible de charger la rÃ©ponse. RÃ©essayez.", uncertain:"Aucun reÃ§u confirmÃ©. Un nouvel envoi pourrait crÃ©er un doublon.", limited:"Trop de demandes. RÃ©essayez plus tard."
  }
};
export const guestQuestionCopy = language => copy[language] || copy.en;
export function validGuestReceipt(data) {
  return typeof data?.reference === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(data.reference)
    && typeof data.tracking_code === "string" && /^[A-Za-z0-9_-]{32,128}$/.test(data.tracking_code);
}
