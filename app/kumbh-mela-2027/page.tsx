import type { Metadata } from "next";
import { seo } from "@/lib/seo";
import { SeasonalGuide } from "@/components/seo/seasonal-guides";
export const dynamic = "force-dynamic";
export const metadata: Metadata = seo({title:"Nashik Kumbh Mela – Next Date and Amrut Snan",description:"Find the next Kumbh Mela date in Maharashtra. Compare the 2027 Nashik and Trimbakeshwar Amrut Snan dates, bathing sites and official schedule.",path:"/kumbh-mela-2027"});
export default function SeasonalPage(){return <SeasonalGuide guide="kumbh" locale="en" />;}
