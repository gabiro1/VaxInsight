const en = {
  people: "People", add: "Add user", content: "Content and reviews", access: "Access and activity",
  hint: "Create a community account. The user will receive a verification code by email. For staff, use Invitations.",
  created: "Account added. The user needs to verify their email before signing in.",
  remove: "Remove user", removeHint: "This signs the user out and blocks access. Their records are kept.",
  passwordPrompt: "Enter your own admin password to confirm removal.",
};
const fr = {
  people: "Utilisateurs", add: "Ajouter un utilisateur", content: "Contenu et avis", access: "Accès et activité",
  hint: "Créez un compte communautaire. Un code sera envoyé par e-mail. Pour le personnel, utilisez les invitations.",
  created: "Compte créé. L’utilisateur doit vérifier son adresse e-mail avant de se connecter.",
  remove: "Retirer cet utilisateur", removeHint: "La session sera fermée et l’accès bloqué. Les données seront conservées.",
  passwordPrompt: "Saisissez votre propre mot de passe administrateur pour confirmer.",
};
const rw = {
  people: "Abakoresha", add: "Ongeramo umukoresha", content: "Ibikubiye muri porogaramu n’isuzuma", access: "Uburenganzira n’ibikorwa",
  hint: "Fungura konti y’umuturage. Azahabwa kode kuri imeri. Ku bakozi, koresha ubutumire.",
  created: "Konti yafunguwe. Umukoresha agomba kwemeza imeri ye mbere yo kwinjira.",
  remove: "Kuraho umukoresha", removeHint: "Umukoresha arasohorwa kandi ntazongera kwinjira. Amakuru ye azabikwa.",
  passwordPrompt: "Andika ijambo ry’ibanga ryawe rya admin kugira ngo wemeze.",
};

export function adminCopy(language) {
  return ({ en, fr, rw })[language] || en;
}
