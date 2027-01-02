"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import Link from "next/link";
import { Bot, Eraser, Loader2, MessageCircleQuestion, Send, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Section } from "@/components/section";
import { useLanguage } from "@/components/language-provider";
import { secureFetch } from "@/lib/security/csrf";
import {AiCreditControls,useCreditAccount} from "@/components/ai-credit-controls";
import {readAiChatReply,chatRequestedLanguageTag} from "@/lib/ai/customer-contract";
import {aiChatCustomerCopy,aiChatFailure,aiChatNoticeMessage,aiChatConsentStatus,type AiChatNotice} from "@/lib/ai/chat-customer-copy";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  requestedLocale?: string;
  assessment?: "script-compatible-unverified";
};

type ChatProps = { creditFeature?: boolean; charts?: { id: string; name: string }[] };

export function AiAstrologerChat({ creditFeature = false, charts = [] }: ChatProps = {}) {
  const [chartId, setChartId] = useState("");
  const { locale, apiLocale, preview, previewEnabled, hasManualPreference } = useLanguage();
  const labels = chatLabels(locale), recoveryCopy=aiChatCustomerCopy(locale);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [memory, setMemory] = useState("");
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<AiChatNotice|null>(null);
  const inflight=useRef(false);
  const [paid,setPaid]=useState(false);
  const creditAccount=useCreditAccount(creditFeature);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [loading, messages]);

  const activeNotice = status?.kind === "consentRequired" ? {...status,paid} : status;
  const notice = activeNotice ? aiChatNoticeMessage(activeNotice,locale,preview?.code,previewEnabled,preview?.privateChatNotices) : undefined;
  const consentStatus = aiChatConsentStatus(consent,paid,locale,preview?.code,previewEnabled,preview?.privateChatNotices);

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const content = input.trim();
    if (!content || inflight.current) return;
    if (!consent) {
      setStatus({kind:"consentRequired",paid});
      return;
    }

    inflight.current=true;
    const paidForRequest=paid;
    const requestedPreview=paidForRequest?undefined:preview?.code;
    let completed=false;
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content };
    const outbound = [...messages, userMessage]
      .slice(-24)
      .map(({ role, content: messageContent }) => ({ role, content: messageContent.slice(0,2000) }));

    setMessages((current) => [...current, userMessage]);
    setInput("");
    setStatus(null);
    setLoading(true);

    try {
      const response = await secureFetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: outbound,
          language: apiLocale,
          detectLanguage: !paidForRequest && !hasManualPreference && !preview,
          responseLocale:requestedPreview,
          kundliContext: memory || undefined,
          savedChartId: chartId || undefined,
          consent,
          billing:paidForRequest?"credit":"free",
          creditRequestId:paidForRequest?userMessage.id:undefined
        }),
        silent:true
      });
      const json = await response.json().catch(() => null);

      const reply=readAiChatReply(json?.data,{paid:paidForRequest,preview:requestedPreview});
      if (!response.ok || !reply) {
        setStatus(aiChatFailure(response.ok?0:response.status,paidForRequest));
        return;
      }

      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: reply.answer, requestedLocale:reply.requestedLocale, assessment:reply.assessment
      };
      completed=true;
      setMessages((current) => [...current, assistantMessage].slice(-24));
      if (typeof json.data.memory === "string") setMemory(json.data.memory.slice(0, 3500));
    } catch {
      setStatus({kind:"unconfirmed",paid:paidForRequest});
    } finally {
      if(!completed){setMessages(current=>current.filter(message=>message.id!==userMessage.id));setInput(current=>current||content);}
      // Paid mode is selected for one answer; never retry or switch a free request automatically.
      try{if(paidForRequest){setPaid(false);await creditAccount.refresh();}}finally{inflight.current=false;setLoading(false);}
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  }

  function clearChat() {
    if(inflight.current)return;
    setMessages([]);
    setMemory("");
    setChartId("");
    setConsent(false);
    setInput("");
    setStatus(null);
  }

  return (
    <div className="inner-page-shell star-field min-h-screen">
      <Section first>
        <div className="inner-section nx-surface-panel rounded-3xl border border-[#263957] bg-[#0a1224]/88 p-6 md:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-3xl">
              <div className="flex items-center gap-3">
                <div className="grid h-14 w-14 place-items-center rounded-2xl border border-[#dca956]/35 bg-[#142647] nx-inverse-surface nx-accent-copy">
                  <Bot className="h-7 w-7" />
                </div>
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.22em] nx-positive-copy">{labels.eyebrow}</p>
                  <h1 lang={locale === "hinglish" ? "hi-Latn" : locale} className="mt-1 font-cinzel text-3xl font-black nx-accent-copy sm:text-4xl">{labels.title}</h1>
                  <details className="mt-3 text-sm leading-6 nx-muted-copy">
                    <summary className="cursor-pointer font-semibold underline underline-offset-4">{locale === "hi" ? "बिना निजी विवरण के क्या पूछ सकते हैं?" : "What can I ask without sharing birth details?"}</summary>
                    <p className="mt-2">{locale === "hi" ? "उदाहरण के लिए, तुला लग्न और वृषभ चंद्र राशि एक ही कुंडली में कैसे हो सकते हैं? लग्न पूर्वी क्षितिज की राशि है और चंद्र राशि चंद्रमा की स्थिति से मिलती है। सटीक लग्न के लिए सही जन्म समय और जगह चाहिए।" : "For example, how can a chart have Libra rising and a Taurus Moon? The rising sign comes from the eastern horizon, while the Moon sign comes from the Moon’s position. You need an accurate time and place to establish the ascendant."}</p>
                    <Link className="font-semibold underline" href={locale === "hi" ? "/hi/learn/kundli-explained" : "/blog/lagna-vs-rashi"}>{locale === "hi" ? "कुंडली के संकेत समझें" : "Read the worked example"}</Link>
                  </details>
                </div>
              </div>
              <p className="mt-5 text-base leading-7 nx-muted-copy">{labels.subtitle}</p>
            </div>
            <div className="rounded-2xl border border-[#00f5a0]/20 bg-[#00f5a0]/8 p-4 text-sm nx-muted-copy lg:max-w-sm">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 nx-positive-copy" />
                <p>{labels.safety}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_320px]">
          <Card className="inner-card overflow-hidden border-[#263957] bg-[#071326]/92">
            <CardContent className="p-0">
              <div className="flex items-center justify-between border-b border-[#263957] px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2 text-sm font-semibold nx-accent-copy">
                  <MessageCircleQuestion className="h-4 w-4" />
                  {labels.chatTitle}
                </div>
                <Button type="button" size="sm" variant="outline" onClick={clearChat} disabled={loading || (!messages.length && !input)}>
                  <Eraser className="h-4 w-4" />
                  {labels.clear}
                </Button>
              </div>

              <div className="h-[min(58vh,560px)] min-h-[360px] overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite">
                {!messages.length ? (
                  <div className="max-w-2xl rounded-2xl rounded-tl-sm border border-[#dca956]/25 bg-[#142647]/85 nx-inverse-surface p-4 text-sm leading-6 nx-copy">
                    <div className="mb-2 flex items-center gap-2 font-semibold nx-accent-copy"><Bot className="h-4 w-4" />Naksharix</div>
                    {labels.welcome}
                  </div>
                ) : null}

                <div className="space-y-4">
                  {messages.map((message) => (
                    <div key={message.id} data-chat-message={message.role} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[88%] rounded-2xl p-4 text-sm leading-6 sm:max-w-[78%] ${message.role === "user" ? "rounded-tr-sm bg-[#70283d] nx-inverse-surface nx-copy" : "rounded-tl-sm border border-[#263957] bg-[#142647]/85 nx-inverse-surface nx-copy"}`}>
                        <div className={`mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] ${message.role === "user" ? "nx-muted-copy" : "nx-accent-copy"}`}>
                          {message.role === "user" ? <UserRound className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
                          {message.role === "user" ? labels.you : "Naksharix"}
                        </div>
                        <p dir="auto" lang={chatRequestedLanguageTag(message.requestedLocale)} data-answer-language-requested={message.requestedLocale} data-answer-language-assessment={message.assessment} className="whitespace-pre-wrap break-words nx-copy">{message.content}</p>
                      </div>
                    </div>
                  ))}

                  {loading ? (
                    <div className="flex justify-start">
                      <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-[#263957] bg-[#142647]/85 nx-inverse-surface px-4 py-3 text-sm nx-muted-copy">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {labels.thinking}
                      </div>
                    </div>
                  ) : null}
                  <div ref={endRef} />
                </div>
              </div>

              <form onSubmit={submit} className="border-t border-[#263957] p-4 sm:p-5">
                {preview?<p lang="en" dir="ltr" className="mb-2 text-xs nx-muted-copy">Free preview response language: <span lang={preview.code} dir={preview.direction}>{preview.nativeName}</span>. Model language quality is not independently verified. Paid responses retain the existing supported language.</p>:null}
                {charts.length > 0 && <label className="mb-3 block text-sm nx-copy">
                  {labels.chart}
                  <select className="mt-1 block w-full rounded-md border p-2 nx-subtle-surface" value={chartId}
                    disabled={loading || messages.length > 0} onChange={event => { setChartId(event.target.value); setConsent(false); }}>
                    <option value="">{labels.noChart}</option>
                    {charts.map(chart => <option key={chart.id} value={chart.id}>{chart.name}</option>)}
                  </select>
                </label>}
                <label htmlFor="ai-astrologer-message" className="sr-only">{labels.inputLabel}</label>
                <textarea
                  id="ai-astrologer-message"
                  dir="auto"
                  value={input}
                  onChange={(event) => setInput(event.target.value.slice(0, 2000))}
                  onKeyDown={handleKeyDown}
                  rows={3}
                  maxLength={2000}
                  placeholder={labels.placeholder}
                  disabled={loading}
                  className="w-full resize-none rounded-xl border border-[#334b70] bg-[#020b1d] px-4 py-3 text-sm text-white outline-none placeholder:text-[#7f8da3] focus:border-[#dca956] focus:ring-2 focus:ring-[#dca956]/20"
                />
                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs nx-muted-copy">{input.length}/2000 · {labels.shortcut}</p>
                  <Button type="submit" disabled={loading || !input.trim()} className="bg-[#006b50] text-white hover:bg-[#00583f]">
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    {labels.send}
                  </Button>
                </div>
                {!consent ? <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-lg border border-amber-400/40 nx-subtle-surface p-3 text-sm font-semibold leading-6 nx-copy">
                  <input type="checkbox" checked={consent} onChange={(event) => { setConsent(event.target.checked); setStatus(null); }} className="mt-1 h-4 w-4 shrink-0 accent-[#853548]" />
                  {labels.consent}
                </label> : null}
                {status?.kind==="signedOut"?<Link className="mt-3 inline-block font-semibold underline" href="/login?redirectTo=%2Fai-astrologer">{recoveryCopy.signIn}</Link>:null}
                {status?.paid && status.kind !== "consentRequired"?<Link className="mt-3 inline-block font-semibold underline" href="/dashboard">{recoveryCopy.history}</Link>:null}
                {notice ? <p lang={notice.lang} dir="auto" className="mt-3 rounded-lg border border-amber-300/25 nx-subtle-surface px-3 py-2 text-sm font-semibold nx-copy" role="alert">{notice.text}</p> : null}
              </form>
            </CardContent>
          </Card>

          <div className="space-y-5">
            <Card className="inner-card border-[#263957] bg-[#0f1c3a]/82">
              <CardContent className="p-5">
                <h2 className="flex items-center gap-2 font-cinzel text-xl font-bold nx-accent-copy"><Sparkles className="h-5 w-5" />{labels.tryTitle}</h2>
                <div className="mt-4 grid gap-2">
                  {labels.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setInput(suggestion)}
                      disabled={loading}
                      className="rounded-xl border border-[#263957] bg-[#071326]/75 nx-inverse-surface px-3 py-3 text-left text-sm leading-5 nx-muted-copy transition hover:border-[#dca956]/50 hover:text-white disabled:opacity-60"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {creditFeature?<Card className="inner-card"><CardContent className="p-4"><AiCreditControls account={creditAccount} paid={paid} onPaid={setPaid} busy={loading}/></CardContent></Card>:null}
            <Card className="inner-card border-[#263957] bg-[#0f1c3a]/82">
              <CardContent className="p-5">
                <p lang={consentStatus.lang} dir="auto" className="text-sm font-semibold leading-6 nx-accent-copy">{consentStatus.text}</p>
                <p className="mt-4 text-xs leading-5 nx-muted-copy">{labels.privacy}</p>
              </CardContent>
            </Card>

            <Card className="inner-card border-[#263957] bg-[#0f1c3a]/82">
              <CardContent className="p-5">
                <h2 className="font-cinzel text-xl font-bold nx-accent-copy">{labels.deeperTitle}</h2>
                <p className="mt-3 text-sm leading-6 nx-muted-copy">{labels.deeperCopy}</p>
                <div className="mt-4 grid gap-2">
                  <Button variant="outline" asChild><Link href="/kundli">{labels.openKundli}</Link></Button>
                  <Button variant="outline" asChild><Link href="/consultation">{labels.bookConsultation}</Link></Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </Section>
    </div>
  );
}

function chatLabels(locale: "en" | "hi" | "hinglish") {
  if (locale === "hi") return {
    chart: "इस बातचीत में चुनी हुई कुंडली के लग्न, नक्षत्र और ग्रह स्थितियाँ Gemini के साथ साझा करें",
    noChart: "कोई कुंडली साझा न करें",
    eyebrow: "AI मार्गदर्शन",
    title: "Naksharix AI ज्योतिषी",
    subtitle: "करियर, विवाह, धन, प्रेम, समय, दोष या उपाय पर चिंतनात्मक मार्गदर्शन पूछें। अधिक व्यक्तिगत उत्तर के लिए जन्म तिथि, समय और स्थान दें।",
    safety: "यह AI आधारित चिंतनात्मक मार्गदर्शन है, निश्चित भविष्यवाणी या चिकित्सा, कानूनी और वित्तीय सलाह नहीं।",
    chatTitle: "AI से बातचीत",
    clear: "साफ़ करें",
    welcome: "नमस्ते। अपना प्रश्न लिखें। यदि आप व्यक्तिगत मार्गदर्शन चाहते हैं तो जन्म तिथि, सही समय और जन्म स्थान भी साझा करें।",
    you: "आप",
    thinking: "उत्तर तैयार हो रहा है…",
    inputLabel: "अपना प्रश्न लिखें",
    placeholder: "उदाहरण: मेरे करियर के अगले चरण के लिए किन बातों पर ध्यान दूँ?",
    shortcut: "भेजने के लिए Enter · नई पंक्ति Shift+Enter",
    send: "भेजें",
    error: "अभी उत्तर नहीं मिल पाया। कृपया कुछ देर बाद फिर प्रयास करें।",
    consentRequired: "आगे बढ़ने से पहले गोपनीयता और AI processing की सहमति दें।",
    tryTitle: "इन प्रश्नों से शुरू करें",
    suggestions: ["मेरे करियर में अभी किस दिशा पर ध्यान देना चाहिए?", "विवाह और रिश्तों के लिए कौन-सी जानकारी आवश्यक है?", "मेरे प्रश्न की सटीकता बढ़ाने के लिए आपको क्या चाहिए?"],
    consent: "मैं समझता/समझती हूँ कि मेरा संदेश AI उत्तर बनाने के लिए Gemini सेवा को भेजा जाएगा।",
    privacy: "सरकारी पहचान, बैंक विवरण, पासवर्ड, पूर्ण मेडिकल रिकॉर्ड या अन्य अत्यधिक संवेदनशील जानकारी साझा न करें।",
    deeperTitle: "अधिक गहराई चाहिए?",
    deeperCopy: "अपनी कुंडली बनाएं या परामर्श के लिए उपलब्ध समय देखें। समय न मिले तो सहायता टीम को लिखित प्रश्न भेज सकते हैं।",
    openKundli: "कुंडली खोलें",
    bookConsultation: "परामर्श के विकल्प देखें"
  };
  if (locale === "hinglish") return {
    chart: "Is chat mein chuni hui Kundli ke Lagna, Nakshatra aur grah sthitiyan Gemini ke saath share karein",
    noChart: "Kundli share na karein",
    eyebrow: "AI margdarshan",
    title: "Naksharix AI Astrologer",
    subtitle: "Career, marriage, finance, love, timing, dosha ya remedies par reflective guidance poochein. Personalized answer ke liye birth date, exact time aur place dein.",
    safety: "Ye AI-based reflective guidance hai, guaranteed prediction ya medical, legal aur financial advice nahi.",
    chatTitle: "AI se baat karein",
    clear: "Clear",
    welcome: "Namaste. Apna question likhein. Personalized guidance ke liye birth date, exact birth time aur birth place bhi share karein.",
    you: "Aap",
    thinking: "Answer prepare ho raha hai…",
    inputLabel: "Apna question likhein",
    placeholder: "Example: Mere career ke next phase me kis direction par focus karna chahiye?",
    shortcut: "Enter se send · Shift+Enter new line",
    send: "Send",
    error: "Abhi answer nahi mil paaya. Thodi der baad dobara try karein.",
    consentRequired: "Continue karne se pehle privacy aur AI processing consent dein.",
    tryTitle: "In questions se start karein",
    suggestions: ["Mere career me abhi kis direction par focus karna chahiye?", "Marriage guidance ke liye aapko kaunsi details chahiye?", "Mere question ki accuracy improve karne ke liye kya information chahiye?"],
    consent: "Main samajhta/samajhti hoon ki mera message AI answer generate karne ke liye Gemini service ko bheja jayega.",
    privacy: "Government ID, bank details, passwords, full medical records ya highly sensitive information share na karein.",
    deeperTitle: "Deeper guidance chahiye?",
    deeperCopy: "Kundli banayein ya consultation ke liye available time dekhein. Slot na mile to support ko apna sawaal likh kar bhejein.",
    openKundli: "Open Kundli",
    bookConsultation: "Check consultation options"
  };
  return {
    chart: "Share this chart’s ascendant, Nakshatra and planetary placements with Gemini for this conversation",
    noChart: "Use chat without a saved chart",
    eyebrow: "AI Guidance",
    title: "Naksharix AI Astrologer",
    subtitle: "Ask reflective questions about career, marriage, finance, love, timing, dosha, or remedies. Add birth date, exact time, and place for more personal guidance.",
    safety: "This is AI-generated reflective guidance, not a guaranteed prediction or medical, legal, or financial advice.",
    chatTitle: "Chat with AI",
    clear: "Clear",
    welcome: "Namaste. Write your question. For personalized guidance, also share your birth date, exact birth time, and birth place.",
    you: "You",
    thinking: "Preparing a response…",
    inputLabel: "Write your question",
    placeholder: "Example: What should I focus on in the next phase of my career?",
    shortcut: "Enter to send · Shift+Enter for a new line",
    send: "Send",
    error: "A response is not available right now. Please try again later.",
    consentRequired: "Please accept the privacy and AI-processing notice before continuing.",
    tryTitle: "Try asking",
    suggestions: ["What direction should I focus on in my career right now?", "What details do you need for marriage guidance?", "What information would improve the accuracy of my question?"],
    consent: "I understand that my message will be sent to the Gemini service to generate an AI response.",
    privacy: "Do not share government IDs, banking details, passwords, full medical records, or other highly sensitive information.",
    deeperTitle: "Need deeper guidance?",
    deeperCopy: "Create a Kundli or check consultation times. If no times are listed, you can send a written question to support.",
    openKundli: "Open Kundli",
    bookConsultation: "Check consultation options"
  };
}
