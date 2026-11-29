import "server-only";
import {checkNewReportInputs,type AutoReportSlug,type AutomaticReportExtra} from "@/lib/reports/automatic-report-input";
import {reportIntakeScope} from "@/lib/reports/public-intake";
import {assembleAutomaticPaidReport} from "@/lib/reports/automatic-report-content";
import {reportQualityInputHash} from "@/lib/reports/report-quality";
import type {AstrologyLanguage} from "@/lib/astrology/types";

export const R31_FIXTURE_AS_OF=new Date("2026-11-26T12:00:00.000Z");
/** Fictional, server-owned examples only; the preview API accepts no personal profile. */
export function r31FictionalInput(slug:AutoReportSlug,language:AstrologyLanguage){
 const profile={name:"Asha Mehra",gender:"female",dateOfBirth:"1992-05-18",timeOfBirth:"08:15",birthPlace:"Delhi, India",latitude:28.6139,longitude:77.209,timezone:5.5};
 const scope=reportIntakeScope(slug),birth=scope.dateNameOnly?{name:profile.name,dateOfBirth:profile.dateOfBirth}:scope.babyName?{...profile,dateOfBirth:"2026-11-03"}:profile;
 const extra:AutomaticReportExtra={confirmed:true};
 if(!scope.dateNameOnly)extra.birthZone="Asia/Kolkata";
 if(scope.babyName)extra.guardianPermission=true;
 if(scope.romanName)extra.romanName=profile.name;
 if(scope.candidateNames)extra.candidateNames=["Aasha Mehra","Asha Mira"];
 if(scope.couple){extra.partner={name:"Robin Ellis",gender:"male",dateOfBirth:"1987-07-05",timeOfBirth:"14:40",birthPlace:"London, United Kingdom",latitude:51.5074,longitude:-.1278,timezone:1};extra.partnerPermission=true;extra.partnerZone="Europe/London";}
 const checked=checkNewReportInputs(slug,birth,extra);if(!checked.ok)throw Error("R31_FIXTURE_INVALID");
 const question=language==="hi"?"पारिवारिक जिम्मेदारियों में संतुलन कैसे रखूँ?":language==="hinglish"?"Family responsibilities mein balance kaise rakhoon?":"What can I learn about balancing family responsibilities?";
 return {slug,birth:checked.birth,extra:checked.extra,question,language,now:new Date(R31_FIXTURE_AS_OF)};
}
export async function r31FictionalReport(slug:AutoReportSlug,language:AstrologyLanguage){
 const input=r31FictionalInput(slug,language),result=await assembleAutomaticPaidReport(input);
 return {...result,customerName:input.birth.name,expectedInputHash:reportQualityInputHash(input)};
}
