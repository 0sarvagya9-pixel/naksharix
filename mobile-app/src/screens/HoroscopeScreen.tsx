import {useEffect,useState} from "react";
import {ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,View} from "react-native";
import {getPublicData} from "../config/api";
import {zodiacSigns,type ZodiacSign} from "../data/zodiac";
import {useAppLanguage} from "../ui/language";
import {colors,sharedStyles as S} from "../ui/theme";
import {annualReadingLocales, type AnnualReadingLocale, indiaCalendarYear,nativeAnnualYears,nativeHoroscopePath,validateNativeHoroscope,type HoroscopePeriod as Period,type NativeHoroscope as Horoscope} from "../native/horoscope-contract";
const periods:ReadonlyArray<{id:Period,label:string}>=[
  {id:"daily",label:"Today"},{id:"weekly",label:"Week"},
  {id:"monthly",label:"Month"},{id:"yearly",label:"Year"}
];

const readingLanguageLabels = { en: "English", hi: "हिन्दी", hinglish: "Hinglish" };
const annualControls = {
  en: { language: "Reading language", year: "Reference year", note: "Monthly Jupiter and Saturn reference positions. This is not a personal prediction.", title: "Your guidance", reflection: "Traditional reflection" },
  hi: { language: "पढ़ने की भाषा", year: "संदर्भ वर्ष", note: "गुरु और शनि की मासिक संदर्भ स्थितियाँ। यह व्यक्तिगत भविष्यवाणी नहीं है।", title: "आपका मार्गदर्शन", reflection: "पारंपरिक चिंतन" },
  hinglish: { language: "Padhne ki bhasha", year: "Reference saal", note: "Guru aur Shani ki monthly reference positions. Yeh personal prediction nahi hai.", title: "Aapka margdarshan", reflection: "Paramparik chintan" }
};
export function HoroscopeScreen(){
  const { text, locale: appLocale } = useAppLanguage();
  const [sign,setSign]=useState<ZodiacSign>("aries");
  const [period,setPeriod]=useState<Period>("daily");
  const [year,setYear]=useState(()=>indiaCalendarYear());
  const [readingLocale,setReadingLocale] = useState<AnnualReadingLocale | null>(null);
  const locale = period === "yearly" ? readingLocale ?? appLocale : appLocale;
  const copy = annualControls[period === "yearly" ? locale : appLocale];
  const years=nativeAnnualYears();
  const [state,setState]=useState<{loading:boolean;data:Horoscope|null;error:string;key:string}>({loading:true,data:null,error:"",key:""});
  const [refresh,setRefresh]=useState(0);
  const request={sign,period,year,locale},requestKey=nativeHoroscopePath(request)+":"+refresh;
  useEffect(()=>{
    const controller=new AbortController(),selection={sign,period,year,locale};
    const url=nativeHoroscopePath(selection),key=url+":"+refresh;
    setState({loading:true,data:null,error:"",key});
    getPublicData<unknown>(url,controller.signal)
      .then(result=>{
        if(controller.signal.aborted)return;
        const checked=validateNativeHoroscope(result,selection);
        if(!checked)throw Error("The service did not return the selected sign, period or year. Refresh to try again.");
        setState({loading:false,data:checked,error:"",key});
      })
      .catch(error=>{if(!controller.signal.aborted)
        setState({loading:false,data:null,error:error instanceof Error?error.message:"Service unavailable",key});});
    return()=>controller.abort();
  },[sign,period,year,locale,refresh]);
  const selected=zodiacSigns.find(z=>z.id===sign)!;
  return <ScrollView contentContainerStyle={S.scroll} showsVerticalScrollIndicator={false}>
    <Text style={S.eyebrow}>{text("RASHIFAL • SIGN-LEVEL GUIDANCE")}</Text>
    <Text style={S.title}>{text("Your Horoscope")}</Text>
    <Text style={S.subtitle}>{text("Choose a zodiac sign and period. Guidance is general and reflective, not a personal prediction.")}</Text>
    <View style={styles.periods}>
      {periods.map(p=><Pressable key={p.id} accessibilityRole="button" accessibilityState={{selected:p.id===period}}
        style={[S.pill,p.id===period&&S.pillSelected]} onPress={()=>setPeriod(p.id)}>
        <Text style={[S.pillText,p.id===period&&S.pillTextSelected]}>{text(p.label)}</Text>
      </Pressable>)}
    </View>
    {period==="yearly" ? <View style={{gap:8}}>
      <Text style={S.sectionTitle}>{copy.language}</Text>
      <View style={styles.periods}>{annualReadingLocales.map(code =>
        <Pressable key={code} accessibilityRole="button" accessibilityState={{selected:code===locale}}
          onPress={()=>setReadingLocale(code)} style={[S.pill,code===locale&&S.pillSelected]}>
          <Text style={[S.pillText,code===locale&&S.pillTextSelected]}>{readingLanguageLabels[code]}</Text>
        </Pressable>)}
      </View>
      <Text style={S.sectionTitle}>{copy.year}</Text><View style={styles.periods}>{years.map(y=><Pressable key={y} accessibilityRole="button" accessibilityLabel={copy.year+" "+y} accessibilityState={{selected:y===year}} onPress={()=>setYear(y)} style={[S.pill,y===year&&S.pillSelected]}><Text style={[S.pillText,y===year&&S.pillTextSelected]}>{y}</Text></Pressable>)}</View><Text style={S.cardText}>{copy.note}</Text></View>:null}
    <View style={styles.signGrid}>
      {zodiacSigns.map(z=><Pressable key={z.id} accessibilityRole="button"
        accessibilityLabel={text(z.label)} accessibilityState={{selected:z.id===sign}}
        onPress={()=>setSign(z.id)} style={[styles.sign,z.id===sign&&styles.signSelected]}>
        <Text style={[styles.symbol,z.id===sign&&styles.signTextSelected]}>{z.symbol}</Text>
        <Text style={[styles.signName,z.id===sign&&styles.signTextSelected]}>{text(z.label)}</Text>
      </Pressable>)}
    </View>
    <View style={styles.resultHeader}>
      <Text style={styles.largeSymbol}>{selected.symbol}</Text>
      <View style={{flex:1}}>
        <Text style={styles.selectedTitle}>{appLocale === "en" ? selected.label+" / "+selected.hindi : text(selected.label)}</Text>
        <Text style={styles.selectedSubtitle}>{period==="yearly"?year+" "+text("yearly reference"):text(period+" guidance")}</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={()=>setRefresh(n=>n+1)} style={styles.refresh}>
        <Text style={styles.refreshText}>{text("Refresh")}</Text>
      </Pressable>
    </View>
    {state.loading||state.key!==requestKey?<View style={styles.loading}>
      <ActivityIndicator color={colors.burgundy} size="large"/>
      <Text style={S.cardText}>{text("Loading the latest published guidance...")}</Text>
    </View>:state.error?<View style={S.card}>
      <Text accessibilityRole="alert" style={styles.error}>{text(state.error)}</Text>
      <Pressable onPress={()=>setRefresh(n=>n+1)} style={S.button} accessibilityRole="button">
        <Text style={S.buttonText}>{text("Try again")}</Text>
      </Pressable>
    </View>:state.data?<View style={{gap:13}}>
      <View style={[S.card,{backgroundColor:colors.softGold}]}>
        <Text style={S.eyebrow}>{copy.title}</Text>
        <Text style={S.cardTitle}>{state.data.title||text("Zodiac reflection")}</Text>
        <Text style={S.cardText}>{state.data.overview}</Text>
      </View>
      {period!=="yearly"?<View style={styles.twocol}>
        <View style={styles.mini}><Text style={styles.miniLabel}>{text("Lucky number")}</Text>
          <Text style={styles.miniValue}>{String(state.data.luckyNumber||"—")}</Text></View>
        <View style={styles.mini}><Text style={styles.miniLabel}>{text("Color")}</Text>
          <Text style={styles.colorValue}>{state.data.luckyColor||"—"}</Text></View>
      </View>:<Text style={S.disclaimer}>{state.data.subtitle}</Text>}
      {state.data.sections.map((section,index)=><View key={section.title+"-"+index} style={S.card}>
        <Text style={S.cardTitle}>{section.title}</Text>
        <Text style={S.cardText}>{section.body}</Text>
      </View>)}
      {state.data.remedy?<View style={S.card}>
        <Text style={S.cardTitle}>{copy.reflection}</Text>
        <Text style={S.cardText}>{state.data.remedy}</Text>
      </View>:null}
    </View>:null}
    <Text style={S.disclaimer}>{state.key === requestKey && state.data ? state.data.notice : text("Sign-based interpretations are for reflection. They cannot guarantee medical, relationship, financial or life outcomes.")}</Text>
  </ScrollView>;
}
const styles=StyleSheet.create({
  periods:{flexDirection:"row",flexWrap:"wrap",gap:6},
  signGrid:{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between",rowGap:8},
  sign:{width:"31.5%",borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,
    borderRadius:15,alignItems:"center",paddingVertical:11,gap:3,minHeight:73},
  signSelected:{backgroundColor:colors.burgundy,borderColor:colors.burgundy},
  symbol:{fontSize:21,color:colors.gold},signName:{fontSize:11,color:colors.ink,fontWeight:"800"},
  signTextSelected:{color:colors.white},
  resultHeader:{flexDirection:"row",alignItems:"center",gap:13,backgroundColor:colors.surface,
    borderRadius:17,padding:15,borderWidth:1,borderColor:colors.border},
  largeSymbol:{fontSize:37,color:colors.gold},
  selectedTitle:{fontSize:18,fontWeight:"900",color:colors.ink},
  selectedSubtitle:{fontSize:12,color:colors.muted,marginTop:3,textTransform:"capitalize"},
  refresh:{padding:9,backgroundColor:colors.softGold,borderRadius:8,minHeight:40,justifyContent:"center"},
  refreshText:{color:colors.burgundy,fontSize:12,fontWeight:"800"},
  loading:{padding:38,alignItems:"center",gap:14},
  twocol:{flexDirection:"row",gap:12},
  mini:{flex:1,backgroundColor:colors.surface,padding:17,borderRadius:16,borderWidth:1,borderColor:colors.border,minHeight:90},
  miniLabel:{fontSize:11,fontWeight:"700",color:colors.muted},
  miniValue:{fontSize:26,fontWeight:"900",color:colors.burgundy,marginTop:4},
  colorValue:{fontSize:16,fontWeight:"900",color:colors.burgundy,marginTop:9},
  error:{color:colors.error,fontSize:14,lineHeight:21}
});
