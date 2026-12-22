const activeUser = user => user?.is_active !== false && (!user?.status || user.status === "active");
export const mayAsk = user => ["community_member", "chw"].includes(user?.role) && activeUser(user);
export const mayReview = user => user?.role === "reviewer" && activeUser(user);
export const humanCopy = language => language === "rw" ? {
  ask: "Baza impuguke mu buzima", queue: "Ibibazo byihariye bitegereje impuguke", help: "Impuguke mu buzima izasoma ikibazo cyawe. Uzabona igisubizo mu bibazo byawe. Irinde gushyiramo amakuru akuranga.",
  deliver: "Ohereza igisubizo ku wabajije", audience: "Iki gisubizo kizagaragarira gusa uwabajije.", empty: "Nta kibazo gitegereje igisubizo.", changed: "Iki kibazo ntikikiri ku rutonde. Ongera upakire.", pending: "Igisubizo cy’impuguke kizagaragara hano."
} : language === "fr" ? {
  ask: "Poser une question à un expert de santé", queue: "Questions privées pour les experts de santé",
  help: "Un expert de santé lira votre question. Retrouvez sa réponse dans Mes questions. Omettez les renseignements personnels.",
  deliver: "Envoyer la réponse", audience: "Seule la personne qui a posé la question recevra cette réponse.",
  empty: "Aucune question privée en attente.", changed: "Cette question n’est plus disponible. Rechargez la liste.",
  pending: "La réponse privée de l’expert apparaîtra ici."
} : {
  ask: "Ask a Health Expert", queue: "Private questions for Health Experts", help: "A Health Expert will read your question. Find their reply in My Questions. Leave out personal identifiers.",
  deliver: "Send answer to asker", audience: "Only the person who asked will receive this answer.", empty: "No private questions are awaiting an answer.", changed: "This question is no longer available. Reload the queue.", pending: "The Health Expert’s private answer will appear here."
};

export async function sendHumanQuestion(api, token, text, language) {
  const { id } = await api.askHuman(token, { content: text.trim(), language: language === "rw" ? "rw" : "en" });
  return { name: "QuestionDetail", params: { questionId: id } };
}
