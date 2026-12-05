"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/language-provider";
import { secureFetch } from "@/lib/security/csrf";

const labels = {
 en:{title:"Private supporting certificate (PDF)",help:"Optional: upload only the professional certificate relevant to this review, up to 1 MiB. Do not upload Aadhaar, passports, financial or unrelated personal documents. The file is private and replaces the previous attachment. It does not verify your qualifications or replace the issuer reference. Replacing or removing it returns review to pending.",consent:"I am authorized to share this certificate for professional verification.",upload:"Upload PDF",remove:"Remove attachment",download:"Download private attachment",empty:"No attachment",loading:"Loading attachment status",refresh:"Refresh record",saved:"Attachment change recorded; review is pending. Refresh the page before reviewing.",error:"Attachment status or change could not be confirmed. Refresh before retrying.",tooBig:"Choose a PDF no larger than 1 MiB.",confirm:"Remove the current private attachment and reset its review?"},
 hi:{title:"निजी सहायक प्रमाणपत्र (PDF)",help:"वैकल्पिक: केवल इस समीक्षा से संबंधित पेशेवर प्रमाणपत्र, अधिकतम 1 MiB। आधार, पासपोर्ट, वित्तीय या असंबंधित व्यक्तिगत दस्तावेज़ न भेजें। फ़ाइल निजी है और पिछली फ़ाइल की जगह लेती है। यह योग्यता की पुष्टि या जारीकर्ता के संदर्भ का विकल्प नहीं है। बदलने या हटाने पर समीक्षा लंबित होगी।",consent:"मुझे पेशेवर सत्यापन के लिए यह प्रमाणपत्र साझा करने की अनुमति है।",upload:"PDF अपलोड करें",remove:"फ़ाइल हटाएँ",download:"निजी फ़ाइल डाउनलोड करें",empty:"कोई फ़ाइल नहीं",loading:"फ़ाइल की स्थिति देख रहे हैं",refresh:"रिकॉर्ड रीफ़्रेश करें",saved:"फ़ाइल का बदलाव दर्ज है; समीक्षा लंबित है। समीक्षा से पहले पेज रीफ़्रेश करें।",error:"फ़ाइल की स्थिति या बदलाव की पुष्टि नहीं हुई। दोबारा प्रयास से पहले रीफ़्रेश करें।",tooBig:"अधिकतम 1 MiB की PDF चुनें।",confirm:"वर्तमान निजी फ़ाइल हटाकर समीक्षा फिर लंबित करें?"},
 hinglish:{title:"Private supporting certificate (PDF)",help:"Optional: sirf relevant professional certificate, maximum 1 MiB. Aadhaar, passport, financial ya unrelated personal document upload na karein. File private hai aur purani attachment replace karti hai. Issuer reference aur actual verification abhi bhi zaroori hain. Replace/remove par review pending ho jaega.",consent:"Mujhe verification ke liye yeh certificate share karne ki permission hai.",upload:"PDF upload karein",remove:"Attachment hataein",download:"Private attachment download karein",empty:"Koi attachment nahi",loading:"Attachment status load ho raha hai",refresh:"Record refresh karein",saved:"Attachment change recorded; review pending hai. Review se pehle page refresh karein.",error:"Attachment status confirm nahi hua. Retry se pehle refresh karein.",tooBig:"Maximum 1 MiB ki PDF chunein.",confirm:"Private attachment hata kar review reset karein?"}
} as const;
type Meta = { intakeEnabled: boolean; kind: "astrologer" | "pandit"; targetId: string; providerRevision: string; document: { sha256: string; sizeBytes: number; updatedAt: string } | null };
function validMeta(value: unknown, kind: "astrologer" | "pandit", id: string): value is Meta {
 if (!value || typeof value !== "object") return false;
 const m = value as Meta, d=m.document;
 return typeof m.intakeEnabled==="boolean" && m.kind===kind && m.targetId===id && typeof m.providerRevision==="string" && Number.isFinite(Date.parse(m.providerRevision)) &&
  (d===null || (!!d && /^[a-f0-9]{64}$/.test(d.sha256) && Number.isInteger(d.sizeBytes) && d.sizeBytes>0 && d.sizeBytes<=1048576 &&
    typeof d.updatedAt==="string" && Number.isFinite(Date.parse(d.updatedAt))));
}
export function ProviderCredentialDocument({kind,id,canUpload=true}:{kind:"astrologer"|"pandit";id:string;canUpload?:boolean}){
 const {locale}=useLanguage(), c=labels[locale]??labels.en;
 const endpoint="/api/provider-credential-document?kind="+kind+"&id="+encodeURIComponent(id);
 const [meta,setMeta]=useState<Meta|null>(null),[file,setFile]=useState<File|null>(null),[consent,setConsent]=useState(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState<"saved"|"error"|"tooBig"|null>(null);
 const lock=useRef(false),sequence=useRef(0),input=useRef<HTMLInputElement>(null);
 const load=useCallback(async()=>{
  const n=++sequence.current;
  setMeta(null);setMessage(null);
  try{
   const r=await fetch(endpoint,{cache:"no-store"}),j=await r.json();
   if(!r.ok||!validMeta(j?.data,kind,id))throw Error("Unconfirmed private document");
   if(n===sequence.current)setMeta(j.data);
  }catch{if(n===sequence.current)setMessage("error");}
 },[endpoint,kind,id]);
 useEffect(()=>{void load();return()=>{sequence.current++;};},[load]);
 async function mutate(action:"POST"|"DELETE"){
  if(lock.current||!meta||(action==="POST"&&(!file||!consent||!canUpload||!meta.intakeEnabled)))return;
  if(action==="POST"&&file&&(file.type!=="application/pdf"||file.size<1||file.size>1048576)){setMessage("tooBig");return;}
  if(action==="DELETE"&&(!meta.document||!window.confirm(c.confirm)))return;
  lock.current=true;setBusy(true);setMessage(null);const n=++sequence.current;
  try{
   const r=await secureFetch(endpoint,{method:action,headers:{"x-provider-document-revision":meta.providerRevision,...(action==="POST"?{"Content-Type":"application/pdf","x-provider-document-consent":"provider-certificate-pdf-v1"}:{})},...(action==="POST"?{body:file}:{}),silent:true});
   const j=await r.json(),d=j?.data;
   if(n!==sequence.current)return;
   if(!r.ok||d?.recorded!==true||d.reviewStatus!=="PENDING"||!validMeta(d,kind,id)||Date.parse(d.providerRevision)<=Date.parse(meta.providerRevision)||(action==="POST"?(!d.document||d.document.sizeBytes!==file?.size):d.document!==null))throw Error("Unconfirmed document mutation");
   setMeta(d);setFile(null);setConsent(false);if(input.current)input.current.value="";setMessage("saved");
  }catch{if(n===sequence.current){setMeta(null);setMessage("error");}}
  finally{lock.current=false;setBusy(false);}
 }
 return <section data-provider-document aria-label={c.title} className="mt-4 space-y-2 rounded-lg border border-[#D4AF37]/20 p-3 text-sm">
  <h3 className="font-semibold">{c.title}</h3><p className="text-xs naksh-muted-text">{c.help}</p>
  {meta?<p>{meta.document?<a className="underline" href={endpoint+"&download=1"} download>{c.download} ({Math.ceil(meta.document.sizeBytes/1024)} KiB)</a>:c.empty}</p>:!message?<p role="status">{c.loading}</p>:null}
  {canUpload?<>{meta&&!meta.intakeEnabled?<p className="text-xs naksh-muted-text">{locale==="hi"?"निजी प्रमाणपत्र अपलोड अभी उपलब्ध नहीं है।":locale==="hinglish"?"Private certificate upload abhi available nahi hai.":"Private certificate upload is not currently available."}</p>:null}<label className="block"><span className="sr-only">{c.title}</span><input ref={input} type="file" accept="application/pdf,.pdf" disabled={busy||!meta?.intakeEnabled} onChange={e=>setFile(e.target.files?.[0]??null)}/></label>
   <label className="flex gap-2"><input type="checkbox" checked={consent} disabled={busy||!meta?.intakeEnabled} onChange={e=>setConsent(e.target.checked)}/>{c.consent}</label>
   <Button type="button" size="sm" disabled={busy||!meta?.intakeEnabled||!file||!consent} onClick={()=>void mutate("POST")}>{c.upload}</Button></>:null}
  {meta?.document?<Button type="button" variant="outline" size="sm" disabled={busy} onClick={()=>void mutate("DELETE")}>{c.remove}</Button>:null}
  <Button type="button" variant="outline" size="sm" disabled={busy} onClick={()=>void load()}>{c.refresh}</Button>
  {message?<p role={message==="saved"?"status":"alert"}>{c[message]}</p>:null}
 </section>;
}
