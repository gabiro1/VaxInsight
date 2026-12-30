import { useEffect, useState } from "react";
import { Alert, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { api } from "../api/client";
import { track } from "../utils/usage";
import { AppText } from "../components/AppText";
import { PrimaryButton, TextButton } from "../components/PrimaryButton";
import { ScreenHeader } from "../components/ScreenPrimitives";

export function IdeasScreen({navigation}) {
  const { colors } = useTheme();
  const { authenticatedRequest: run, isAdministrator } = useAuth();
  const [ideas,setIdeas] = useState([]);
  const [title,setTitle] = useState("");
  const [description,setDescription] = useState("");
  const [category,setCategory] = useState("Feature");
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  async function refresh(action, submitted=false) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      if (action) await run(action);
      if (submitted) {
        setTitle(""); setDescription(""); setNotice("Sent for approval.");
        track("feedback_submitted");
      }
      setIdeas(await run(api.ideas));
    } catch { setNotice("Unable to update. Refresh the board and try again."); }
    finally { setBusy(false); }
  }
  useEffect(() => { refresh(); }, []);
  const input = {color:colors.primaryText, borderColor:colors.divider, borderWidth:1, borderRadius:12, padding:14};
  return <SafeAreaView style={{flex:1,backgroundColor:colors.background}}>
    <ScrollView contentContainerStyle={{padding:20,gap:14,paddingBottom:80}} keyboardShouldPersistTaps="handled">
      <ScreenHeader navigation={navigation} title="Idea board" />
      <AppText>Share an app improvement. Approved ideas are visible to other users. Do not include personal or sensitive information, health details or contact information.</AppText>
      <TextInput style={input} accessibilityLabel="Title" placeholder="Title" placeholderTextColor={colors.mutedText} maxLength={90} value={title} onChangeText={setTitle}/>
      <TextInput style={input} accessibilityLabel="Description" placeholder="Describe your idea" placeholderTextColor={colors.mutedText} multiline maxLength={600} value={description} onChangeText={setDescription}/>
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
        {["Feature","Navigation","Accessibility","Other"].map(c => <TextButton key={c} label={(category===c?"✓ ":"")+c} onPress={()=>setCategory(c)}/>)}
      </View>
      <PrimaryButton label="Submit for review" disabled={busy || title.trim().length<3 || description.trim().length<5}
        onPress={()=>refresh(token=>api.submitIdea(token,{title,description,category}),true)} />
      {!!notice && <AppText accessibilityLiveRegion="polite">{notice}</AppText>}
      <TextButton label={busy?"Loading…":"Refresh board"} onPress={()=>refresh()} />
      {!busy && !ideas.length && <AppText>No ideas to display yet.</AppText>}
      {ideas.map(item => {
        const change = status => refresh(token=>api.moderateIdea(token,item.id,status));
        return <View key={item.id} style={{backgroundColor:colors.surface,borderRadius:16,padding:18,gap:10}}>
          <AppText>{item.status.toUpperCase()} · {item.category}</AppText>
          <AppText variant="section">{item.title}</AppText><AppText>{item.description}</AppText>
          {item.status !== "pending" && <PrimaryButton label={(item.voted?"Voted":"Upvote")+" · "+item.votes} disabled={busy||item.voted} onPress={()=>refresh(token=>api.vote(token,item.id))}/>}
          {isAdministrator && <>
            <AppText>Reject sensitive content. Changing status publishes the idea.</AppText>
            {(item.status==="pending"?["new"]:["new","planned","done"]).map(s=><TextButton key={s} label={item.status==="pending"?"Approve and publish":"Mark "+s} onPress={()=>change(s)}/>)}
            <TextButton label="Remove" onPress={()=>Alert.alert("Remove permanently?",item.title,[{text:"Cancel"},{text:"Remove",style:"destructive",onPress:()=>change("rejected")}])}/>
          </>}
        </View>;
      })}
    </ScrollView>
  </SafeAreaView>;
}
