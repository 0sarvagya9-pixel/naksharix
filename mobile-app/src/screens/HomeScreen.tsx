import {useEffect,useRef} from "react";
import {AccessibilityInfo,Alert,Animated,Image,Linking,Pressable,ScrollView,StyleSheet,Text,View} from "react-native";
import {useAppLanguage} from "../ui/language";
import {colors,sharedStyles as S} from "../ui/theme";
import {webUrl} from "../config/env";
import type {AppTab} from "../navigation/tabs";

type Props={onNavigate:(tab:AppTab)=>void};
const tiles:ReadonlyArray<{title:string,description:string,icon:string,target:AppTab}>=[
  {title:"Daily Rashifal",description:"Explore all 12 zodiac signs",icon:"☼",target:"horoscope"},
  {title:"Today's Panchang",description:"Location-specific calculation",icon:"☾",target:"panchang"},
  {title:"Numerology",description:"Offline and private on your phone",icon:"◈",target:"numerology"},
  {title:"Spiritual catalogue",description:"Puja, Shop and Reports",icon:"✦",target:"discover"}
];
const links=[
  {label:"Free Kundli",path:"/kundli"},
  {label:"Matchmaking",path:"/matchmaking"},
  {label:"AI Astrologer",path:"/ai-astrologer"},
  {label:"Puja calendar",path:"/puja-calendar"}
];
function open(path:string, text: (value: string) => string){
  Linking.openURL(webUrl(path)).catch(()=>Alert.alert(text("Link unavailable"),text("Could not open the official Naksharix website.")));
}

export function HomeScreen({onNavigate}:Props){
  const { text } = useAppLanguage();
  const introOpacity = useRef(new Animated.Value(0)).current;
  const introY = useRef(new Animated.Value(10)).current;
  const haloScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let mounted = true;
    let pulseLoop: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!mounted) return;
      if (reduce) {
        introOpacity.setValue(1);
        introY.setValue(0);
        haloScale.setValue(1);
        return;
      }
      Animated.parallel([
        Animated.timing(introOpacity, { toValue: 1, duration: 420, useNativeDriver: true }),
        Animated.timing(introY, { toValue: 0, duration: 420, useNativeDriver: true }),
      ]).start();
      pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(haloScale, { toValue: 1.045, duration: 2400, useNativeDriver: true }),
          Animated.timing(haloScale, { toValue: 1, duration: 2400, useNativeDriver: true }),
        ])
      );
      pulseLoop.start();
    }).catch(() => {
      introOpacity.setValue(1);
      introY.setValue(0);
    });
    return () => {
      mounted = false;
      pulseLoop?.stop();
    };
  }, [introOpacity, introY, haloScale]);

  return <ScrollView contentContainerStyle={S.scroll} showsVerticalScrollIndicator={false}>
    <Animated.View style={[styles.hero, { opacity: introOpacity, transform: [{ translateY: introY }] }]}>
      <View style={styles.heroHeader}>
        <View style={{flex:1}}>
          <Text style={styles.heroEyebrow}>{text("NAKSHARIX  •  YOUR COSMIC COMPANION")}</Text>
          <Text style={styles.heroTitle}>{text("Ancient wisdom.")}{"\n"}{text("A modern journey.")}</Text>
        </View>
        <Animated.View style={{ transform: [{ scale: haloScale }] }}>
          <Image source={require("../../assets/icon.png")} style={styles.logo} accessibilityLabel={text("Naksharix brand mark")}/>
        </Animated.View>
      </View>
      <Text style={styles.heroText}>{text("Horoscope, Panchang and traditional tools—beautifully designed for your phone.")}</Text>
      <Pressable style={({pressed}) => [styles.heroButton, pressed && styles.pressedCard]} accessibilityRole="button" onPress={()=>onNavigate("horoscope")}>
        <Text style={styles.heroButtonText}>{text("Explore your zodiac  →")}</Text>
      </Pressable>
      <Text style={styles.heroBadge}>{text("✧  NO ACCOUNT NEEDED FOR FREE TOOLS")}</Text>
    </Animated.View>
    <View style={styles.headingRow}>
      <Text style={S.sectionTitle}>{text("Your daily essentials")}</Text>
      <Text style={styles.smallGold}>{text("DISCOVER")}</Text>
    </View>
    <View style={styles.grid}>
      {tiles.map(tile=><Pressable key={tile.title} style={({pressed}) => [styles.tile, pressed && styles.pressedCard]} accessibilityRole="button"
        accessibilityLabel={text(tile.title)} onPress={()=>onNavigate(tile.target)}>
        <Text style={styles.tileIcon}>{tile.icon}</Text>
        <Text style={S.cardTitle}>{text(tile.title)}</Text>
        <Text style={S.cardText}>{text(tile.description)}</Text>
        <Text style={styles.arrow}>{text("Explore  →")}</Text>
      </Pressable>)}
    </View>
    <Text style={S.sectionTitle}>{text("More from Naksharix")}</Text>
    <Text style={S.subtitle}>{text("Connected experiences open on the official secure website.")}</Text>
    <View style={styles.links}>
      {links.map(item=><Pressable key={item.path} style={({pressed}) => [styles.linkRow, pressed && styles.pressedRow]} onPress={()=>open(item.path,text)}
        accessibilityRole="link">
        <Text style={styles.linkText}>{text(item.label)}</Text><Text style={styles.linkArrow}>↗</Text>
      </Pressable>)}
    </View>
    <View style={S.card}>
      <Text style={S.cardTitle}>{text("Trust and transparency")}</Text>
      <Text style={S.cardText}>{text("Astrological guidance is reflective, not a guaranteed outcome. No payment details or private birth data are stored in this app.")}</Text>
    </View>
    <Text style={styles.footnote}>{text("NAKSHARIX  ·  EXPLORE WITH CONFIDENCE")}</Text>
  </ScrollView>;
}
const styles=StyleSheet.create({
  hero:{borderRadius:26,backgroundColor:colors.burgundyDeep,padding:22,gap:15,overflow:"hidden"},
  heroHeader:{flexDirection:"row",gap:8,alignItems:"center"},
  heroEyebrow:{color:"#F0C986",fontSize:10,letterSpacing:1.4,fontWeight:"800"},
  heroTitle:{color:"#FFF9EF",fontSize:29,lineHeight:36,fontWeight:"900",marginTop:13},
  logo:{width:75,height:75,borderRadius:18},
  heroText:{color:"#F4E5E9",fontSize:14,lineHeight:23},
  heroButton:{backgroundColor:"#DAB573",borderRadius:13,padding:14,alignSelf:"flex-start",minHeight:48,justifyContent:"center"},
  heroButtonText:{color:colors.ink,fontSize:14,fontWeight:"900"},
  heroBadge:{color:"#F1DDA6",fontSize:10,letterSpacing:1.1,fontWeight:"800"},
  headingRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  smallGold:{color:colors.gold,fontSize:10,letterSpacing:1.1,fontWeight:"900"},
  grid:{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between",rowGap:12},
  tile:{backgroundColor:colors.surface,borderRadius:18,borderColor:colors.border,borderWidth:1,
    width:"48%",minHeight:170,padding:16,gap:7},
  tileIcon:{fontSize:24,color:colors.gold,fontWeight:"800"},
  arrow:{color:colors.burgundy,fontSize:12,fontWeight:"800",marginTop:"auto"},
  links:{backgroundColor:colors.surface,borderColor:colors.border,borderRadius:18,borderWidth:1,overflow:"hidden"},
  linkRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",
    borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:colors.border,padding:17,minHeight:52},
  linkText:{color:colors.ink,fontWeight:"700",fontSize:14},
  linkArrow:{color:colors.gold,fontSize:18,fontWeight:"700"},
  pressedCard:{transform:[{scale:0.975}],opacity:0.92},
  pressedRow:{backgroundColor:"#F7EFE2"},
  footnote:{color:colors.muted,fontSize:10,textAlign:"center",letterSpacing:2,marginTop:5}
});
