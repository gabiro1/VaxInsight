function hasGuestReceipt(value) {
  return typeof value?.tracking_code === "string" && value.tracking_code.trim().length > 0;
}

function guestSubmitError(error, language) {
  if (language === "fr") {
    if (error?.status === 429) return "Trop de demandes. Patientez avant de réessayer.";
    if (error?.status === 422) return "Vérifiez le formulaire. Le sujet est limité à 255 caractères et le contexte à 100.";
    if ([401, 403].includes(error?.status)) return "Le serveur a refusé cet envoi. Contactez l’assistance.";
    return "Aucun reçu confirmé. Vérifiez votre connexion. Un nouvel envoi risque de créer un doublon.";
  }
  const rw = language === "rw";
  if (error?.status === 429) return rw ? "Mwakoze ibisabe byinshi. Tegereza mbere yo kongera kugerageza." : "Too many requests. Wait before trying again.";
  if (error?.status === 422) return rw ? "Suzuma inyandiko. Umutwe nturenze inyuguti 255, naho aho amakuru yaturutse ntiharenze 100." : "Check the form. Use at most 255 characters for the topic and 100 for the source context.";
  if (error?.status === 403 || error?.status === 401) return rw ? "Seriveri yanze iki cyifuzo. Saba ubufasha." : "The server denied this submission. Contact support.";
  return rw ? "Nta cyemezo cyo kwakira inyandiko cyabonetse. Suzuma interineti yawe. Kongera kohereza bishobora gukora kopi." : "We couldn’t confirm your submission. Check your connection before sending again to avoid a duplicate.";
}

module.exports = { hasGuestReceipt, guestSubmitError };
