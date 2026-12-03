import { isStudyProduct, regionalBusinessLocales } from "./business-editions";
import {z} from "zod";
import {normalizeBirthDate,parseTimezoneOffsetToHours} from "@/lib/astrology/own-engine/time";
import {dateNameBirth,reportBirthSchema,automaticExtraSchema,checkAutomaticInputs,checkDateNameReportInputs} from "@/lib/reports/automatic-report-input";
import {compareBusinessNames} from "@/lib/digital-packages/business-names";
import {getPackageDefinition,PACKAGE_TERMS_VERSION} from "@/lib/digital-packages/catalogue";
export const packageLanguage=z.enum(["en","hi","hinglish"]);
const ceremonySchema=z.object({
 date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/), place:z.string().trim().min(2).max(220),
 latitude:z.number().finite().min(-90).max(90), longitude:z.number().finite().min(-180).max(180),
 timezone:z.union([z.string().trim().min(1).max(100),z.number().finite().min(-12).max(14)])
}).strict().superRefine((input,ctx)=>{
 try {
  if(normalizeBirthDate(input.date)!==input.date)throw Error();
  parseTimezoneOffsetToHours(input.timezone,input.date,"12:00");
 } catch {ctx.addIssue({code:"custom",message:"Select a valid local ceremony date and time zone."});}
});
const lunarSubject=reportBirthSchema.pick({name:true,dateOfBirth:true,timeOfBirth:true,timezone:true});
export const marriageItemSchema=z.object({
 language:packageLanguage,people:z.tuple([lunarSubject,lunarSubject]),
 ceremony:ceremonySchema.optional()
}).strict();
const subject=z.object({birth:reportBirthSchema,permission:z.literal(true),romanName:z.string().trim().max(100).optional()}).strict();
export const packageDraftSchema=z.object({
 clientIntent:z.string().uuid(),productKey:z.string().max(70),version:z.literal("v1"),pricePaise:z.number().int().min(100).max(10000000),
 termsVersion:z.literal(PACKAGE_TERMS_VERSION),accepted:z.literal(true),language:packageLanguage,
 documentLocale:z.enum(regionalBusinessLocales).optional(),ceremony:ceremonySchema.optional(),subjects:z.array(subject).max(3),names:z.array(z.string().max(70)).max(10),question:z.string().trim().max(1000)
}).strict();
export type PackageDraft=z.infer<typeof packageDraftSchema>;
export const reportItemSchema=z.object({birth:z.union([reportBirthSchema,dateNameBirth.strict()]),extra:automaticExtraSchema,language:packageLanguage,question:z.string().max(1000)}).strict();
export const nameItemSchema=z.object({language:packageLanguage.optional(),documentLocale:z.enum(regionalBusinessLocales).optional(),names:z.array(z.string().max(70)).min(2).max(10)}).strict();
export const studyItemSchema=z.object({language:packageLanguage}).strict();
export type ItemInput=z.infer<typeof reportItemSchema>|z.infer<typeof nameItemSchema>|z.infer<typeof marriageItemSchema>|z.infer<typeof studyItemSchema>;
export function preparePackageItems(input:PackageDraft, allowRegionalEdition=false):{kind:string;privateInput:ItemInput}[]{
 const def=getPackageDefinition(input.productKey);
 if(!def||input.subjects.length!==def.subjects||input.version!==def.version)throw Error("Select the correct package and complete every required subject.");
 if(input.documentLocale && (!allowRegionalEdition || def.key!=="business-name-numerology"))throw Error("This document edition is available only in the business-name preview.");
 if(input.ceremony&&def.key!=="marriage-planning")throw Error("The ceremony date and place belong to the marriage planning package.");
 if(def.language==="en"&&input.language!=="en"&&!(allowRegionalEdition&&isStudyProduct(def.key)))throw Error("This document is currently offered in English.");
 if(def.key==="business-name-numerology"){
  compareBusinessNames(input.names);
  if(input.question)throw Error("Business-name comparisons require names only; do not add personal information.");
  return [{kind:"business-name",privateInput:{names:input.names,language:input.language,...(input.documentLocale?{documentLocale:input.documentLocale}:{})}}];
 }
 if(input.names.length)throw Error("Candidate business names are only used in the business-name report.");
 if(def.key==="reference-reminders-2027"){if(input.question)throw Error("No personal details are needed for the reference calendar.");return [{kind:"reference-calendar-2027",privateInput:{language:"en"}}];}
 if(isStudyProduct(def.key)){
  if(input.question)throw Error("This learning product does not require personal details.");
  return [{kind:"study-workbook",privateInput:{language:input.language}}];
 }
 if(def.key==="marriage-planning"&&JSON.stringify(input.subjects[0].birth)===JSON.stringify(input.subjects[1].birth))throw Error("Provide distinct birth profiles for the two people.");
 if(def.key==="family-three"&&new Set(input.subjects.map(s=>JSON.stringify([s.birth.name.toLowerCase(),s.birth.dateOfBirth,s.birth.timeOfBirth,s.birth.latitude,s.birth.longitude]))).size!==3)throw Error("Enter three distinct family-member records.");
 return def.kinds.map((kind,i)=>{
  if(kind==="marriage-workbook")return {kind,privateInput:marriageItemSchema.parse({
   language:input.language,people:input.subjects.map(({birth})=>({name:birth.name,dateOfBirth:birth.dateOfBirth,timeOfBirth:birth.timeOfBirth,timezone:birth.timezone})),ceremony:input.ceremony
  })};
  const current=input.subjects[def.key==="family-three"?i:0];
  const extra=automaticExtraSchema.parse({confirmed:true,...(kind==="couple-kundli"?{partner:input.subjects[1].birth,partnerPermission:true}:{}),...(kind==="numerology-lo-shu-report"?{romanName:current.romanName}: {})});
  // The complete-life bundle needs a chart for other items. Retain only
  // the subject's civil date/name for its separate numerology document.
  const checked=kind==="numerology-lo-shu-report"?checkDateNameReportInputs(kind,current.birth,extra):checkAutomaticInputs(kind,current.birth,extra);
  if(!checked.ok)throw Error(checked.reason);
  return {kind,privateInput:reportItemSchema.parse({birth:checked.birth,extra:checked.extra,language:input.language,question:input.question})};
 });
}
