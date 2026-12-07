"use client";
import { useRef,useState,type FormEvent } from "react";
import { secureFetch } from "@/lib/security/csrf";
import { useLanguage } from "@/components/language-provider";
type Row={id:string;status:string;updatedAt:string;manualReview:boolean};
type Action="APPROVE"|"REJECT"|"RECORD_COMPLETED";
const labels={
 note:["Review note (visible to the professional)","समीक्षा टिप्पणी (पेशेवर को दिखाई देगी)","Review note (professional ko dikhega)"],
 reference:["Manual transfer reference","मैन्युअल भुगतान संदर्भ","Manual transfer reference"],
 confirm:["I confirm the manual transfer has already been made independently. This action only records it.","मैं पुष्टि करता हूँ कि मैन्युअल भुगतान पहले स्वतंत्र रूप से हो चुका है। यह कार्रवाई केवल उसका रिकॉर्ड दर्ज करती है।","Main confirm karta hoon ki manual transfer pehle independently ho chuka hai. Yeh sirf record karta hai."],
 rejectConfirm:["I confirm no transfer was made for this request.","मैं पुष्टि करता हूँ कि इस अनुरोध पर भुगतान नहीं किया गया।","Main confirm karta hoon ki is request par transfer nahi hua."],
 review:["Check the actual agreed professional fee before approving. No money is moved by this screen.","स्वीकृति से पहले वास्तविक सहमत पेशेवर शुल्क जाँचें। इस स्क्रीन से धन हस्तांतरित नहीं होता।","Approve karne se pehle actual agreed professional fee check karein. Is screen se money transfer nahi hota."],
 APPROVE:["Approve for manual review","मैन्युअल प्रक्रिया हेतु स्वीकृति","Manual processing approve karein"],
 REJECT:["Reject request","अनुरोध अस्वीकार करें","Request reject karein"],
 RECORD_COMPLETED:["Record completed manual transfer","पूर्ण मैन्युअल भुगतान दर्ज करें","Completed manual transfer record karein"],
 save:["Save review","समीक्षा सहेजें","Review save karein"],
 saving:["Saving…","सहेजा जा रहा है…","Saving…"],
 invalid:["Add a factual note and the required confirmation/reference.","तथ्यात्मक टिप्पणी और आवश्यक पुष्टि/संदर्भ दें।","Factual note aur required confirmation/reference dein."],
 uncertain:["Save not confirmed. Reload records before retrying.","सहेजे जाने की पुष्टि नहीं हुई। दोबारा प्रयास से पहले रिकॉर्ड पुनः लाएँ।","Save confirm nahi hua. Retry se pehle records reload karein."],
 saved:["Review recorded. No transfer initiated.","समीक्षा दर्ज हुई। कोई धन हस्तांतरण शुरू नहीं हुआ।","Review record hua. Koi transfer initiate nahi hua."],
 reload:["Reload records","रिकॉर्ड पुनः लाएँ","Reload records"]
} as const;
export function ManualPayoutReview({row}:{row:Row}){
 const {locale}=useLanguage(),i=locale==="hi"?1:locale==="hinglish"?2:0,t=(k:keyof typeof labels)=>labels[k][i];
 const [action,setAction]=useState<Action>(row.status==="APPROVED"?"RECORD_COMPLETED":"APPROVE"),[note,setNote]=useState(""),[reference,setReference]=useState(""),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[message,setMessage]=useState<keyof typeof labels|null>(null);
 const inFlight=useRef(false);
 if(!row.manualReview||!["PENDING","APPROVED"].includes(row.status))return null;
 const actions:Action[]=row.status==="PENDING"?["APPROVE","REJECT"]:["RECORD_COMPLETED","REJECT"];
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(inFlight.current||uncertain)return;
  if(note.trim().length<15||!actions.includes(action)||(action!=="APPROVE"&&!confirmed)||(action==="RECORD_COMPLETED"&&!/^[A-Za-z0-9][A-Za-z0-9._/-]{7,99}$/.test(reference.trim()))){setMessage("invalid");return;}
  inFlight.current=true;setBusy(true);setMessage(null);
  try{
   const response=await secureFetch("/api/admin/payouts",{method:"PATCH",silent:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row.id,expectedUpdatedAt:row.updatedAt,action,note:note.trim(),reference:action==="RECORD_COMPLETED"?reference.trim():undefined,operatorConfirmed:action==="APPROVE"?false:confirmed})});
   const body=await response.json(),saved=body?.data;
   const expected={APPROVE:"APPROVED",REJECT:"REJECTED",RECORD_COMPLETED:"COMPLETED"}[action];
   if(!response.ok||saved?.transferInitiated!==false||saved?.payout?.id!==row.id||saved.payout.status!==expected||Date.parse(saved.payout.updatedAt)<=Date.parse(row.updatedAt))throw Error("Payout review not acknowledged");
   setMessage("saved");setUncertain(true);window.location.reload();
  }catch{setMessage("uncertain");setUncertain(true);}
  finally{inFlight.current=false;setBusy(false);}
 }
 return <form onSubmit={save} className="col-span-full mt-3 space-y-3 border-t pt-4">
   <p className="text-sm">{t("review")}</p>
   <fieldset disabled={busy||uncertain} className="space-y-3">
    <label className="block">{t(action)}<select aria-label={t("save")} value={action} onChange={e=>{setAction(e.target.value as Action);setConfirmed(false);setReference("")}} className="block w-full rounded border bg-[#061D3C] p-2">{actions.map(a=><option key={a} value={a}>{t(a)}</option>)}</select></label>
    <label className="block">{t("note")}<textarea required minLength={15} maxLength={500} value={note} onChange={e=>setNote(e.target.value)} className="block w-full rounded border bg-transparent p-2"/></label>
    {action==="RECORD_COMPLETED"?<label className="block">{t("reference")}<input required maxLength={100} value={reference} onChange={e=>setReference(e.target.value)} className="block w-full rounded border bg-transparent p-2"/></label>:null}
    {action!=="APPROVE"?<label className="flex items-start gap-2"><input type="checkbox" required checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{t(action==="REJECT"?"rejectConfirm":"confirm")}</label>:null}
    <button type="submit" disabled={busy||uncertain} className="rounded-lg border px-4 py-2 font-semibold">{t(busy?"saving":"save")}</button>
   </fieldset>
   {message?<p role={message==="saved"?"status":"alert"}>{t(message)}</p>:null}
   {uncertain?<button type="button" onClick={()=>window.location.reload()} className="rounded-lg border px-4 py-2">{t("reload")}</button>:null}
 </form>
}
