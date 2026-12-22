import React, {useState} from "react";
import {View} from "react-native";
import {api} from "../api/client";
import {useAuth} from "../context/AuthContext";
import {useLanguage} from "../context/LanguageContext";
import {AppText} from "../components/AppText";
import {TextButton} from "../components/PrimaryButton";
import {getErrorMessage} from "../utils/errors";

export const reviewLabels = {
 en:["Reviewed by a health expert","Awaiting expert review","Check review status","Save review note","The person who asked will see your note. Saving marks this AI answer as reviewed.","Reopen this question to view the newer answer.","Note on the AI answer","Separate public response (optional)"],
 rw:["Igisubizo cyasuzumwe n’inzobere mu buzima","Gitegereje isuzuma ry’inzobere","Reba aho isuzuma rigeze","Bika igitekerezo","Uwabajije azabona igitekerezo cyawe. Nubika, igisubizo cya AI kizagaragazwa nk’icyasuzumwe.","Ongera ufungure ikibazo urebe igisubizo gishya.","Igitekerezo ku gisubizo cya AI","Igisubizo rusange (si ngombwa)"],
 fr:["Réponse relue par un professionnel de santé","En attente de relecture","Vérifier la relecture","Enregistrer la note","Votre note sera visible par la personne qui a posé la question. Cette réponse sera marquée comme relue.","Rouvrez la question pour voir la nouvelle réponse.","Note sur la réponse de l’IA","Réponse publique distincte (facultative)"]
};

export function AnswerReview({detail, expert=false}) {
 const {language,t}=useLanguage();
 const labels=reviewLabels[language] || reviewLabels.en;
 const {authenticatedRequest}=useAuth();
 const [updated,setUpdated]=useState(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 if (detail?.latest_analysis?.status!=="ready") return null;
 const current=updated || detail;
 async function check(){
   setBusy(true);
   setError("");
   try {
     const result=detail.review_receipt ? await api.guestReviewStatus(detail.review_receipt)
       : await authenticatedRequest(token=>api.getQuestion(token,detail.question.id));
     if(!detail.review_receipt && result.latest_analysis?.id!==detail.latest_analysis.id) setError(labels[5]);
     else setUpdated(result);
   } catch(e){setError(getErrorMessage(e,t));}
   finally {setBusy(false);}
 }
 return <View style={{gap:8,marginVertical:10}}>
   <AppText variant="card">{labels[current.reviewed_at ? 0 : 1]}</AppText>
   {current.answer_notes?.map(n=><View key={n.id || n.created_at}>
     <AppText>{new Date(n.created_at).toLocaleString()}</AppText>
     <AppText>{n.note}</AppText>
   </View>)}
   {!expert && (detail.review_receipt || detail.latest_analysis.id) ? <TextButton label={busy ? "…" : labels[2]} onPress={()=>!busy && check()}/> : null}
   {error ? <AppText>{error}</AppText> : null}
 </View>;
}
