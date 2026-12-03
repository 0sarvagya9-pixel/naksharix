import type { Metadata } from "next";
import { seo } from "@/lib/seo";
import { SeasonalGuide } from "@/components/seo/seasonal-guides";
export const dynamic = "force-dynamic";
export const metadata: Metadata = seo({title:"ग्रहण 2027: भारत में सूर्य और चंद्र ग्रहण",description:"भारत में 2027 का आंशिक सूर्य ग्रहण 2 अगस्त को होगा। अपने शहर के लिए दृश्यता और समय जाँचें। यहाँ फरवरी के उपच्छाया चंद्र ग्रहण की जानकारी भी है।",path:"/hi/grahan-2027"});
export default function SeasonalPage(){return <SeasonalGuide guide="eclipses" locale="hi" />;}
