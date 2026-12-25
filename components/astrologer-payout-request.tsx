"use client";
import { useRef,useState,type FormEvent } from "react";
import { secureFetch } from "@/lib/security/csrf";
import { useLanguage } from "@/components/language-provider";
type Row={id:string;amountPaise:number;status:string;createdAt:string;updatedAt:string;reference:string|null;reviewNote:string|null};
type Snapshot={eligibleGrossPaise:number;paidPaise:number;reservedPaise:number;availableCeilingPaise:number;needsReview:boolean;eligibleBookings:number;canRequest:boolean;payouts:Row[]};
const messages={
 title:["Payout requests","भुगतान अनुरोध","Payout requests"],
 intro:["Request an amount within your verified gross consultation receipts. The administrator reviews your agreed fee; this is not an automatic transfer or a guaranteed net balance.","सत्यापित सकल परामर्श प्राप्तियों के भीतर राशि का अनुरोध करें। प्रशासक सहमत शुल्क की समीक्षा करता है; यह स्वतः धन हस्तांतरण या शुद्ध शेष की गारंटी नहीं है।","Verified gross consultation receipts ke andar amount request karein. Admin agreed fee review karta hai; automatic transfer ya guaranteed net balance nahi hai."],
 gross:["Verified gross receipts","सत्यापित सकल प्राप्तियाँ","Verified gross receipts"],
 paid:["Recorded payouts","दर्ज भुगतान","Recorded payouts"],
 reserved:["Reserved for review","समीक्षा हेतु आरक्षित","Review ke liye reserved"],
 ceiling:["Maximum request amount","अधिकतम अनुरोध राशि","Maximum request amount"],
 blocked:["No new request is available. Your account, balance or existing payout requires review.","नया अनुरोध उपलब्ध नहीं है। खाते, शेष या मौजूदा भुगतान की समीक्षा आवश्यक है।","Nayi request available nahi hai. Account, balance ya existing payout ki review zaroori hai."],
 unavailable:["Payout records could not be loaded. Refresh before requesting.","भुगतान रिकॉर्ड नहीं लाए जा सके। अनुरोध से पहले पुनः लोड करें।","Payout records load nahi hue. Request se pehle refresh karein."],
 amount:["Requested amount (INR)","अनुरोधित राशि (INR)","Requested amount (INR)"],
 submit:["Request manual review","मैन्युअल समीक्षा का अनुरोध","Manual review request karein"],
 saving:["Saving…","सहेजा जा रहा है…","Saving…"],
 saved:["Request recorded. No funds transferred. Reloading saved records.","अनुरोध दर्ज है। धन हस्तांतरित नहीं हुआ। रिकॉर्ड पुनः लाए जा रहे हैं।","Request record hui. Funds transfer nahi hue. Records reload ho rahe hain."],
 invalid:["Enter a positive amount with at most two decimal places, within the displayed ceiling.","दिखाई गई सीमा के भीतर अधिकतम दो दशमलव वाली धनात्मक राशि भरें।","Displayed limit ke andar positive amount aur maximum do decimal places enter karein."],
 uncertain:["The save could not be confirmed. Reload the saved records before attempting another request.","सहेजे जाने की पुष्टि नहीं हुई। नया अनुरोध करने से पहले रिकॉर्ड पुनः लाएँ।","Save confirm nahi hua. Doosri request se pehle records reload karein."],
 refresh:["Reload records","रिकॉर्ड पुनः लाएँ","Records reload karein"],
 history:["Recent requests","हाल के अनुरोध","Recent requests"],
 empty:["No payout requests recorded.","अभी भुगतान अनुरोध दर्ज नहीं हैं।","Abhi payout request record nahi hai."],
 note:["Admin review note","प्रशासक समीक्षा टिप्पणी","Admin review note"]
} as const;
const states:Record<string,readonly[string,string,string]>={PENDING:["Pending review","समीक्षा लंबित","Review pending"],APPROVED:["Approved for manual processing","मैन्युअल प्रक्रिया के लिए स्वीकृत","Manual processing approved"],COMPLETED:["Recorded completed","पूर्ण दर्ज","Completed record"],PAID:["Recorded paid","भुगतान दर्ज","Paid record"],REJECTED:["Rejected","अस्वीकृत","Rejected"],CANCELED:["Canceled","रद्द","Canceled"],FAILED:["Failed","असफल","Failed"],PROCESSING:["Processing","प्रक्रिया में","Processing"]};
export function AstrologerPayoutRequest({initial}:{initial:Snapshot|null}){
 const {locale}=useLanguage(),index=locale==="hi"?1:locale==="hinglish"?2:0,copy=(key:keyof typeof messages)=>messages[key][index];
 const [amount,setAmount]=useState(""),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[notice,setNotice]=useState<keyof typeof messages|null>(null);
 const inFlight=useRef(false);
 const money=(p:number)=>new Intl.NumberFormat(locale==="hi"?"hi-IN":"en-IN",{style:"currency",currency:"INR"}).format(p/100);
 const enabled=!!initial&&initial.canRequest&&!initial.needsReview&&initial.availableCeilingPaise>0;
 async function request(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!enabled||!initial||inFlight.current||uncertain)return;
  const value=amount.trim();
  const parts=value.split(".");
  const paise=/^\d{1,10}(?:\.\d{1,2})?$/.test(value)?Number(parts[0])*100+Number((parts[1]??"").padEnd(2,"0")):NaN;
  if(!Number.isSafeInteger(paise)||paise<=0||paise>initial.availableCeilingPaise){setNotice("invalid");return;}
  inFlight.current=true;setBusy(true);setNotice(null);
  try{
   const response=await secureFetch("/api/astrologer/payouts",{method:"POST",silent:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({amountPaise:paise,requestId:crypto.randomUUID()})});
   const json=await response.json(),r=json?.data;
   if(!response.ok||r?.transferInitiated!==false||typeof r?.payout?.id!=="string"||r.payout.amountPaise!==paise||r.payout.status!=="PENDING")throw Error("Payout acknowledgement not verified");
   setNotice("saved");setUncertain(true);window.location.reload();
  }catch{setNotice("uncertain");setUncertain(true);}
  finally{inFlight.current=false;setBusy(false);}
 }
 return <div className="mx-auto max-w-5xl space-y-6 px-5 py-12">
   <h1 className="font-cinzel text-3xl font-bold">{copy("title")}</h1>
   <p className="naksh-muted-text">{copy("intro")}</p>
   {!initial?<p role="alert">{copy("unavailable")}</p>:<>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
     {([["gross",initial.eligibleGrossPaise],["paid",initial.paidPaise],["reserved",initial.reservedPaise],["ceiling",initial.availableCeilingPaise]] as const).map(([key,value])=><div key={key} className="glass rounded-xl p-4"><p>{copy(key)}</p><strong className="mt-2 block text-xl">{money(value)}</strong></div>)}
    </div>
    {!enabled?<p role="status">{copy("blocked")}</p>:<form onSubmit={request} className="glass max-w-lg space-y-4 rounded-xl p-5">
      <label className="block font-semibold">{copy("amount")}<input required inputMode="decimal" autoComplete="off" value={amount} maxLength={14} disabled={busy||uncertain} onChange={e=>setAmount(e.target.value)} className="mt-2 block w-full rounded-lg border bg-transparent p-3"/></label>
      <button type="submit" disabled={busy||uncertain} className="nx-portal-action rounded-lg px-4 py-3 font-semibold disabled:opacity-60">{copy(busy?"saving":"submit")}</button>
    </form>}
    {notice?<p role={notice==="saved"?"status":"alert"}>{copy(notice)}</p>:null}
    <h2 className="text-2xl font-bold">{copy("history")}</h2>
    {!initial.payouts.length?<p>{copy("empty")}</p>:initial.payouts.map(row=><article key={row.id} className="glass rounded-xl p-4"><p className="font-semibold">{money(row.amountPaise)} · {states[row.status]?.[index]??row.status}</p><p>{new Intl.DateTimeFormat(locale==="hi"?"hi-IN":"en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"}).format(new Date(row.createdAt))}</p>{row.reference?<p>{row.reference}</p>:null}{row.reviewNote?<p className="whitespace-pre-wrap">{copy("note")}: {row.reviewNote}</p>:null}</article>)}
   </>}
   <button type="button" disabled={busy} onClick={()=>window.location.reload()} className="rounded-lg border px-4 py-2">{copy("refresh")}</button>
 </div>
}
