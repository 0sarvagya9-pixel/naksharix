import {useEffect,useState} from "react";
import {BackHandler,Pressable,StyleSheet,Text,View} from "react-native";
import {SafeAreaProvider,SafeAreaView} from "react-native-safe-area-context";
import {StatusBar} from "expo-status-bar";
import {HomeScreen} from "./src/screens/HomeScreen";
import {HoroscopeScreen} from "./src/screens/HoroscopeScreen";
import {PanchangScreen} from "./src/screens/PanchangScreen";
import {ExploreScreen} from "./src/screens/ExploreScreen";
import {AccountScreen} from "./src/screens/AccountScreen";
import {NumerologyScreen} from "./src/native/NumerologyScreen";
import { AppLanguageProvider, appLanguages, useAppLanguage, type AppLocale } from "./src/ui/language";
import {colors} from "./src/ui/theme";
import type {AppTab,MainTab} from "./src/navigation/tabs";

const tabs:ReadonlyArray<{id:MainTab;label:string;symbol:string}>=[
  {id:"home",label:"Home",symbol:"⌂"},
  {id:"horoscope",label:"Rashifal",symbol:"☼"},
  {id:"panchang",label:"Panchang",symbol:"☾"},
  {id:"discover",label:"Explore",symbol:"✦"},
  {id:"account",label:"Account",symbol:"◎"}
];

export default function App() {
  return <AppLanguageProvider><Application /></AppLanguageProvider>;
}

function Application(){
  const { selectedLanguage, regional, selectRegional, setLocale, direction, text } = useAppLanguage();
  const choices: {code: string; label: string; choose: () => void}[] = Object.entries(appLanguages).map(([code, label]) => ({
    code, label, choose: () => { setLocale(code as AppLocale); }
  }));
  if (regional) choices.push({ code: regional.locale, label: regional.nativeName, choose: selectRegional });
  const [screen,setScreen]=useState<AppTab>("home");
  useEffect(()=>{
    const listener=BackHandler.addEventListener("hardwareBackPress",()=>{
      if(screen==="home")return false;
      setScreen(screen==="numerology"?"home":"home");
      return true;
    });
    return ()=>listener.remove();
  },[screen]);
  return <SafeAreaProvider>
    <SafeAreaView style={[styles.root, { direction }]} edges={["top","bottom"]}>
      <StatusBar style="dark" backgroundColor={colors.background}/>
      <View style={styles.languages} accessibilityRole="radiogroup" accessibilityLabel={text("App language")}>
        {choices.map(({code, label, choose}) => <Pressable key={code} accessibilityRole="radio" aria-checked={selectedLanguage === code} accessibilityState={{checked: selectedLanguage === code}}
          onPress={choose} style={[styles.languageChoice, selectedLanguage === code && styles.navActive]}>
          <Text style={[styles.languageText, selectedLanguage === code && styles.activeText]}>{label}</Text>
        </Pressable>)}
      </View>
      <View style={styles.content}>
        {screen==="home"&&<HomeScreen onNavigate={setScreen}/>}
        {screen==="horoscope"&&<HoroscopeScreen/>}
        {screen==="panchang"&&<PanchangScreen/>}
        {screen==="discover"&&<ExploreScreen/>}
        {screen==="account"&&<AccountScreen/>}
        {screen === "numerology" && <NumerologyScreen onBack={()=>setScreen("home")}/>}
      </View>
      <View style={styles.navigation} accessibilityRole="tablist">
        {tabs.map(tab=>{
          const active=screen===tab.id||(screen==="numerology"&&tab.id==="home");
          return <Pressable
            key={tab.id} accessibilityRole="tab"
            accessibilityLabel={text(tab.label)} accessibilityState={{selected:active}}
            onPress={()=>setScreen(tab.id)} style={[styles.navItem,active&&styles.navActive]}>
            <Text style={[styles.navIcon,active&&styles.activeText]}>{tab.symbol}</Text>
            <Text style={[styles.navLabel,active&&styles.activeText]} numberOfLines={1}>{text(tab.label)}</Text>
          </Pressable>;
        })}
      </View>
    </SafeAreaView>
  </SafeAreaProvider>;
}

const styles=StyleSheet.create({
  root:{flex:1,backgroundColor:colors.background},
  languages:{flexDirection:"row",flexWrap:"wrap",justifyContent:"flex-end",alignItems:"center",paddingHorizontal:8,gap:3},
  languageChoice:{minHeight:44,paddingHorizontal:10,justifyContent:"center",borderRadius:10},
  languageText:{color:colors.muted,fontSize:13,fontWeight:"600"},
  content:{flex:1},
  navigation:{flexDirection:"row",justifyContent:"space-around",borderTopColor:colors.border,borderTopWidth:1,
    backgroundColor:colors.surface,paddingHorizontal:3,paddingVertical:5},
  navItem:{flex:1,minHeight:54,alignItems:"center",justifyContent:"center",borderRadius:12,gap:1},
  navActive:{backgroundColor:colors.softGold},
  navIcon:{color:colors.muted,fontSize:21,fontWeight:"700"},
  navLabel:{color:colors.muted,fontSize:10,fontWeight:"700"},
  activeText:{color:colors.burgundy}
});
