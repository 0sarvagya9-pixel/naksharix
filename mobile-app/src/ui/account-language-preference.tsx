import { Pressable, Text, View } from "react-native";
import { appLanguages, useAppLanguage, type AppLocale } from "./language";
import { sharedStyles as S } from "./theme";

const copy={
  en:{title:"App and website language",action:"Use account language on this device",device:"This device has its own language choice.",loading:"Reading your account language…",saving:"Saving your account language…",synced:"Your app language matches your account.",unavailable:"Language sync is unavailable. You can retry or keep using this device."},
  hi:{title:"ऐप और वेबसाइट की भाषा",action:"इस डिवाइस पर खाते की भाषा अपनाएँ",device:"इस डिवाइस के लिए अलग भाषा चुनी गई है।",loading:"खाते की भाषा देखी जा रही है…",saving:"खाते की भाषा सहेजी जा रही है…",synced:"ऐप और खाते की भाषा एक है।",unavailable:"अभी भाषा सिंक नहीं हो सकी। दोबारा कोशिश करें या इस डिवाइस पर काम जारी रखें।"},
  hinglish:{title:"App aur website ki bhaasha",action:"Is device par account ki bhaasha apnaayen",device:"Is device ke liye alag bhaasha chuni gayi hai.",loading:"Account ki bhaasha dekhi ja rahi hai…",saving:"Account ki bhaasha save ho rahi hai…",synced:"App aur account ki bhaasha ek hai.",unavailable:"Abhi bhaasha sync nahi ho saki. Phir koshish karein ya is device par kaam jaari rakhein."}
} satisfies Record<AppLocale,Record<string,string>>;

export function AccountLanguagePreference(){
  const {locale,status,useAccountLanguage}=useAppLanguage();
  const words=copy[locale];
  return <View style={{gap:8}}>
    <Text style={S.cardTitle}>{words.title} · {appLanguages[locale]}</Text>
    <Text accessibilityLiveRegion="polite" style={S.cardText}>{words[status]}</Text>
    <Pressable accessibilityRole="button" style={S.mutedButton} disabled={status==="loading"||status==="saving"} onPress={()=>void useAccountLanguage()}>
      <Text style={S.mutedButtonText}>{words.action}</Text>
    </Pressable>
  </View>;
}
