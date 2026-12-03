import type { Metadata } from "next";
import { seo } from "@/lib/seo";
import { SeasonalGuide } from "@/components/seo/seasonal-guides";
export const dynamic = "force-dynamic";
export const metadata: Metadata = seo({title:"Hindu Festival Calendar & Vrat Dates",description:"Compare Hindu festival and vrat dates by local sunrise and lunar tithi. Check the reference calendar for Ekadashi, Purnima and Amavasya observances.",path:"/festival-calendar"});
export default function SeasonalPage(){return <SeasonalGuide guide="festivals" locale="en" />;}
