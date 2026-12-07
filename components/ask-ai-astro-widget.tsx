"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, KeyboardEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BriefcaseBusiness, CalendarDays, CircleHelp, Flame, Hash, Heart, LayoutGrid, Loader2, Minus, Paperclip, ScrollText, Send, ShieldCheck, Trash2, X } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { secureFetch } from "@/lib/security/csrf";
import { aiChatFailure, aiChatNoticeMessage, type AiChatNotice } from "@/lib/ai/chat-customer-copy";
import { resolveAiWidgetDraft } from "@/lib/ai/widget-preview-copy";
import {readAiChatReply,chatRequestedLanguageTag} from "@/lib/ai/customer-contract";
import { AstroWaveMotion } from "./astro-wave-motion";
import styles from "./ask-ai-astro-widget.module.css";

type Message = { role: "user" | "assistant"; content: string; requestedLocale?:string; assessment?:"script-compatible-unverified" };
type Availability = "checking" | "ready" | "unavailable";
type Language = "en" | "hi" | "hinglish";

const topics = [
  { Icon: LayoutGrid, names: ["Kundli Analysis", "कुंडली विश्लेषण", "Kundli Analysis"], prompts: ["What details do you need to explain my Kundli?", "मेरी कुंडली समझाने के लिए कौन-सी जानकारी चाहिए?", "Meri Kundli samjhane ke liye kya details chahiye?"] },
  { Icon: BriefcaseBusiness, names: ["Career & Business", "करियर और व्यवसाय", "Career & Business"], prompts: ["What should I reflect on in my career or business?", "करियर या व्यवसाय में किन बातों पर विचार करूँ?", "Career ya business mein kin baaton par vichar karoon?"] },
  { Icon: Heart, names: ["Marriage & Love", "विवाह और प्रेम", "Marriage & Love"], prompts: ["What information is needed for relationship guidance?", "रिश्तों के मार्गदर्शन के लिए कौन-सी जानकारी चाहिए?", "Relationship guidance ke liye kya information chahiye?"] },
  { Icon: Hash, names: ["Numerology", "अंक ज्योतिष", "Numerology"], prompts: ["Explain how numerology works.", "अंक ज्योतिष कैसे काम करता है?", "Numerology kaise kaam karti hai?"] },
  { Icon: CalendarDays, names: ["Daily Horoscope", "दैनिक राशिफल", "Daily Horoscope"], prompts: ["How can I understand today's horoscope for my sign?", "मैं अपनी राशि का आज का राशिफल कैसे समझूँ?", "Apni rashi ka aaj ka rashifal kaise samjhoon?"] },
  { Icon: CircleHelp, names: ["Ask a Custom Question", "अपना प्रश्न पूछें", "Apna Question"], prompts: ["", "", ""] },
  { Icon: Flame, names: ["Remedies & Puja", "उपाय और पूजा", "Remedies & Puja"], prompts: ["Explain traditional spiritual practices without guaranteed outcomes.", "बिना निश्चित फल के दावे के पारंपरिक आध्यात्मिक उपाय समझाएँ।", "Guaranteed result ka daava kiye bina paramparik upay samjhayen."] },
  { Icon: ScrollText, names: ["Reports & Guidance", "रिपोर्ट और मार्गदर्शन", "Reports & Guidance"], prompts: ["Which details help me choose an astrology report?", "ज्योतिष रिपोर्ट चुनने के लिए कौन-सी जानकारी उपयोगी है?", "Astrology report chunne ke liye kya information useful hai?"] }
] as const;

const copy = {
  en: {
    open: "Open Ask AI Astro", minimize: "Minimize Ask AI Astro", close: "Close Ask AI Astro", subtitle: "Your AI astrology guide", greeting: "Namaste!", welcome: "I'm AI Astro, your astrology guide. How can I help you today?",
    hint: "Ask about Kundli, career, marriage, horoscope, numerology, remedies or reports.",
    placeholder: "Ask your question here…", send: "Send question", processing: "By sending, you agree to Gemini processing your question and any attached text.", pauseMotion: "Pause motion", resumeMotion: "Resume motion",
    safety: "Reflective AI guidance, not guaranteed predictions or professional advice. Do not share sensitive details.", privacy: "Privacy", available: "AI guidance available", checking: "Checking availability…", unavailable: "AI guidance is temporarily unavailable. Your draft is kept.", retry: "Check again", full: "Full AI chat & credits", clear: "New chat", thinking: "Preparing a response…", you: "You",
    attach: "Attach a plain-text file", remove: "Remove attachment", invalidFile: "Choose a plain-text (.txt) file up to 1,500 bytes.", attachmentTooLong: "Shorten your question or remove the attachment: the combined text must be 2,000 characters or less.", attachmentLabel: "Text attachment"
  },
  hi: {
    open: "AI ज्योतिष चैट खोलें", minimize: "AI ज्योतिष चैट छोटी करें", close: "AI ज्योतिष चैट बंद करें", subtitle: "आपका AI ज्योतिष मार्गदर्शक", greeting: "नमस्ते!", welcome: "मैं AI Astro हूँ। आज मैं आपकी क्या सहायता कर सकता हूँ?",
    hint: "कुंडली, करियर, विवाह, राशिफल, अंक ज्योतिष, उपाय या रिपोर्ट के बारे में पूछें।",
    placeholder: "अपना प्रश्न लिखें…", send: "प्रश्न भेजें", processing: "भेजने पर आप अपना प्रश्न और संलग्न टेक्स्ट Gemini द्वारा संसाधित करने की सहमति देते हैं।", pauseMotion: "एनीमेशन रोकें", resumeMotion: "एनीमेशन चलाएँ",
    safety: "AI मार्गदर्शन निश्चित भविष्यवाणी या पेशेवर सलाह नहीं है। संवेदनशील विवरण साझा न करें।", privacy: "गोपनीयता", available: "AI मार्गदर्शन उपलब्ध", checking: "उपलब्धता जाँची जा रही है…", unavailable: "AI मार्गदर्शन फिलहाल उपलब्ध नहीं है। आपका प्रश्न सुरक्षित है।", retry: "फिर जाँचें", full: "पूर्ण AI चैट और क्रेडिट", clear: "नई चैट", thinking: "उत्तर तैयार हो रहा है…", you: "आप",
    attach: "साधारण टेक्स्ट फ़ाइल जोड़ें", remove: "फ़ाइल हटाएँ", invalidFile: "1,500 बाइट तक की साधारण .txt फ़ाइल चुनें।", attachmentTooLong: "प्रश्न छोटा करें या फ़ाइल हटाएँ। कुल टेक्स्ट 2,000 वर्ण तक होना चाहिए।", attachmentLabel: "टेक्स्ट फ़ाइल"
  },
  hinglish: {
    open: "Open Ask AI Astro", minimize: "Minimize Ask AI Astro", close: "Close Ask AI Astro", subtitle: "Your AI astrology guide", greeting: "Namaste!", welcome: "Main AI Astro hoon. Aaj main aapki kaise help karoon?",
    hint: "Kundli, career, marriage, horoscope, numerology, upay ya reports par poochein.",
    placeholder: "Apna question likhein…", send: "Question send karein", processing: "Send karne par aap apna question aur attached text Gemini ko process karne ki sahmati dete hain.", pauseMotion: "Pause motion", resumeMotion: "Resume motion",
    safety: "AI guidance guaranteed prediction ya professional advice nahi hai. Sensitive details share na karein.", privacy: "Privacy", available: "AI guidance available", checking: "Availability check ho rahi hai…", unavailable: "AI guidance abhi unavailable hai. Aapka draft rakha hai.", retry: "Check again", full: "Full AI chat & credits", clear: "New chat", thinking: "Answer prepare ho raha hai…", you: "Aap",
    attach: "Plain-text file attach karein", remove: "Attachment hatayein", invalidFile: "1,500 bytes tak ki plain-text (.txt) file chunein.", attachmentTooLong: "Question chhota karein ya attachment hatayein; total text 2,000 characters tak rakhein.", attachmentLabel: "Text attachment"
  }
} satisfies Record<Language, Record<string, string>>;

// Financial/credential surfaces must never acquire a floating overlay. The
// full AI page remains independent so its existing credit UI is not duplicated.
const isolatedSections = new Set(["admin", "astrologer", "business-workspace", "auth", "login", "signup", "forgot-password", "reset-password", "verify-email"]);
const noOverlaySections = new Set([...isolatedSections, "payment", "checkout", "cart", "report-request", "orders", "puja-booking", "puja-bookings", "ai-astrologer", "chatbot", "talk-to-kundli"]);
const routeLocales = new Set(["hi", "en", "hinglish", "mr", "bn", "es", "fr"]);

function routeParts(pathname: string) {
  const parts = pathname.toLowerCase().split("/").filter(Boolean);
  return routeLocales.has(parts[0] ?? "") ? parts.slice(1) : parts;
}

export function AskAiAstroWidget() {
  const { locale, apiLocale, preview, previewEnabled, hasManualPreference } = useLanguage();
  const widgetDraft=resolveAiWidgetDraft(copy.en,topics,preview?.code,previewEnabled);
  const labels:typeof copy.en=widgetDraft?{...copy[locale],...widgetDraft.labels}:copy[locale];
  const index = locale === "hi" ? 1 : locale === "hinglish" ? 2 : 0;
  const pathname = usePathname() || "/";
  const [section, subSection] = routeParts(pathname);
  const isolated = isolatedSections.has(section ?? "");
  const visible = !noOverlaySections.has(section ?? "") && !(section === "consultation" && subSection === "book");
  const [open, setOpen] = useState(false);
  const [availability, setAvailability] = useState<Availability>("checking");
  const [availabilityAttempt, setAvailabilityAttempt] = useState(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [memory, setMemory] = useState("");
  const [motionPaused, setMotionPaused] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [notice, setNotice] = useState<AiChatNotice | null>(null);
  const [attachment, setAttachment] = useState<{ name: string; text: string } | null>(null);
  const [attachmentError, setAttachmentError] = useState<"invalidFile" | "attachmentTooLong" | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const attachmentVersion = useRef(0);
  const loading = pending !== null;
  const noticeMessage = notice ? aiChatNoticeMessage(notice,locale,preview?.code,previewEnabled,preview?.privateChatNotices) : undefined;

  // Keep the conversation in this tab's root layout, not in browser storage.
  // Do not automatically retrieve or disclose a saved birth profile.
  useEffect(() => {
    if (!visible) setOpen(false);
    if (!isolated) return;
    requestRef.current?.abort();
    requestRef.current = null;
    attachmentVersion.current += 1;
    setMessages([]);
    setMemory("");
    setInput("");
    setPending(null);
    setNotice(null);
    setAttachment(null);
    setAttachmentError(null);
  }, [visible, isolated]);

  useEffect(() => () => { requestRef.current?.abort(); requestRef.current = null; attachmentVersion.current += 1; }, []);

  useEffect(() => {
    if (!open || !visible) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    let active = true;
    setAvailability("checking");
    void fetch("/api/ai/status", { cache: "no-store", credentials: "same-origin", signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (active) setAvailability(response.ok && result?.data?.enabled === true && result?.data?.ready === true ? "ready" : "unavailable");
      })
      .catch(() => { if (active) setAvailability("unavailable"); })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; controller.abort(); window.clearTimeout(timeout); };
  }, [open, visible, availabilityAttempt]);

  useEffect(() => {
    if (open && visible) titleRef.current?.focus({ preventScroll: true });
  }, [open, visible]);

  useEffect(() => {
    if (open && feedRef.current) feedRef.current.scrollTop = messages.length || pending ? feedRef.current.scrollHeight : 0;
  }, [open, messages, pending]);

  useEffect(() => {
    if (!open) return;
    // An external keyboard-focused control takes precedence over the
    // non-modal chat if the two overlap. Do not steal its focus.
    const onFocus = (event: FocusEvent) => {
      const target = event.target;
      const root = rootRef.current;
      if (!(target instanceof HTMLElement) || !root || root.contains(target)) return;
      const panel = root.querySelector('[data-astro-panel]');
      if (!panel) return;
      const a = target.getBoundingClientRect(), b = panel.getBoundingClientRect();
      if (a.width && a.height && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom) setOpen(false);
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, [open]);

  // A report's sticky purchase action must remain clickable as it enters or leaves
  // the viewport. Measure its actual box so translations and text zoom can wrap.
  useEffect(() => {
    const root = rootRef.current, launcher = launcherRef.current;
    if (open || section !== "reports" || !subSection || !root || !launcher) return;
    let lift = 0, frame = 0;
    let observedBar: Element | null = null;
    const observer = new ResizeObserver(schedule);

    function measure() {
      frame = 0;
      const bar = document.querySelector("[data-report-mobile-action]");
      if (bar !== observedBar) {
        if (observedBar) observer.unobserve(observedBar);
        if (bar) observer.observe(bar);
        observedBar = bar;
      }
      const action = bar?.getBoundingClientRect();
      const box = launcher!.getBoundingClientRect();
      const bottom = box.bottom + lift, top = box.top + lift;
      const overlaps = action && action.width > 0 && action.height > 0
        && action.left < box.right && action.right > box.left
        && action.bottom > top - 8 && action.top < bottom + 8;
      const nextLift = overlaps ? Math.ceil(bottom - action.top + 8) : 0;
      if (nextLift !== lift) {
        lift = nextLift;
        root!.style.translate = lift ? `0 -${lift}px` : "";
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    observer.observe(document.body);
    document.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      root.style.translate = "";
    };
  }, [pathname, section, subSection, open]);

  // Keep the panel inside the visual viewport when a mobile keyboard appears.
  useEffect(() => {
    const root = rootRef.current;
    const viewport = window.visualViewport;
    if (!open || !visible || !root || !viewport) return;
    function resize() {
      if (!root || !viewport) return;
      root.style.setProperty("--astro-visible-height", viewport.height + "px");
      root.style.setProperty("--astro-keyboard-inset", Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) + "px");
    }
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
      root.style.removeProperty("--astro-visible-height");
      root.style.removeProperty("--astro-keyboard-inset");
    };
  }, [open, visible]);

  function minimize() {
    setOpen(false);
    launcherRef.current?.focus({ preventScroll: true });
  }

  function clearChat() {
    if (requestRef.current) return;
    attachmentVersion.current += 1;
    setMessages([]);
    setMemory("");
    setInput("");
    setNotice(null);
    setAttachment(null);
    setAttachmentError(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function selectAttachment(event: ChangeEvent<HTMLInputElement>) {
    const version = ++attachmentVersion.current;
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setAttachmentError(null);
    setAttachment(null);
    if (!file.name.toLowerCase().endsWith(".txt") || file.size > 1500 || (file.type && file.type !== "text/plain")) {
      setAttachmentError("invalidFile"); return;
    }
    try {
      const text = (await file.text()).trim();
      if (version !== attachmentVersion.current || requestRef.current) return;
      if (!text || text.includes("\0")) { setAttachmentError("invalidFile"); return; }
      setAttachment({ name: file.name.slice(0, 120), text });
    } catch { if (version === attachmentVersion.current) setAttachmentError("invalidFile"); }
  }

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const question = input.trim();
    if (!question || requestRef.current) return;
    // The disclosed Send action is the affirmative permission; never transmit on typing, topic selection or attachment.
    if (availability !== "ready") { setNotice({ kind: "unavailable", paid: false }); return; }
    const content = attachment ? question + "\n\nText attachment:\n" + attachment.text : question;
    if (content.length > 2000) { setAttachmentError("attachmentTooLong"); return; }
    const requestedPreview=preview?.code;
    const outbound: Message[] = [...messages, { role: "user", content }];
    const controller = new AbortController();
    requestRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 35_000);
    setPending(question);
    setNotice(null);
    setAttachmentError(null);
    try {
      const response = await secureFetch("/api/ai/chat", {
        method: "POST", headers: { "Content-Type": "application/json" }, silent: true, signal: controller.signal,
        body: JSON.stringify({ messages: outbound.slice(-24).map(m => ({ role: m.role, content: m.content.slice(0, 2000) })), language: apiLocale, detectLanguage: !hasManualPreference && !preview, responseLocale:requestedPreview, kundliContext: memory || undefined, consent: true, billing: "free" })
      });
      const json = await response.json().catch(() => null);
      if (requestRef.current !== controller) return;
      const reply=readAiChatReply(json?.data,{paid:false,preview:requestedPreview});
      if (!response.ok || !reply) {
        setNotice(aiChatFailure(response.ok ? 0 : response.status, false));
        return;
      }
      setMessages([...outbound, { role: "assistant", content: reply.answer, requestedLocale:reply.requestedLocale,assessment:reply.assessment } as Message].slice(-24));
      if (typeof json.data.memory === "string") setMemory(json.data.memory.slice(0, 3500));
      setInput("");
      attachmentVersion.current += 1;
      setAttachment(null);
    } catch {
      if (requestRef.current === controller) setNotice({ kind: "unconfirmed", paid: false });
    } finally {
      window.clearTimeout(timeout);
      if (requestRef.current === controller) { requestRef.current = null; setPending(null); }
    }
  }

  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault(); void send();
    }
  }

  if (!visible) return null;

  return (
    <div ref={rootRef} className={styles.root} data-testid="ask-ai-astro-widget" onKeyDown={event => {
      if (event.key === "Escape" && open) { event.stopPropagation(); minimize(); }
    }}>
      {open && (
        <section id="nx-astro-panel" className={styles.panel} data-astro-panel role="dialog" aria-modal="false" aria-labelledby="nx-astro-title" lang={widgetDraft?preview?.code:undefined} dir={widgetDraft?preview?.direction:undefined}>
          <div className={styles.header} data-astro-header>
            <span className={styles.headerArt} aria-hidden="true" />
            <Image src="/images/naksharix-final-logo-symbol.png" alt="" width={44} height={44} unoptimized className={styles.logo} />
            <div className={styles.titleGroup}>
              <h2 id="nx-astro-title" ref={titleRef} tabIndex={-1}>ASK AI ASTRO</h2>
              <p>{labels.subtitle}</p>
            </div>
            <div className={styles.windowActions}>
              <button type="button" aria-label={labels.minimize} onClick={minimize}><Minus size={19} aria-hidden="true" /></button>
              <button type="button" aria-label={labels.close} onClick={minimize}><X size={19} aria-hidden="true" /></button>
            </div>
          </div>

          <div className={styles.body} ref={feedRef}>
            <div className={styles.welcome}>
              <span className={styles.avatar}><Image src="/images/naksharix-final-logo-symbol.png" alt="" width={30} height={30} unoptimized /></span>
              <div><strong>{labels.greeting}</strong><p>{labels.welcome}</p></div>
            </div>
            {!messages.length && !pending && <>
              <div className={styles.topics}>
                {topics.map(({ Icon, names, prompts },topicIndex) => <button key={names[0]} type="button" onClick={() => {
                  const prompt=widgetDraft?.topics[topicIndex].prompt??prompts[index];
                  if (prompt) setInput(prompt); setNotice(null); setAttachmentError(null); inputRef.current?.focus();
                }}><Icon size={18} aria-hidden="true" /><span>{widgetDraft?.topics[topicIndex].name??names[index]}</span></button>)}
              </div>
              <p className={styles.hint}>{labels.hint}</p>
            </>}
            <div role="log" aria-live="polite" aria-relevant="additions text" className={styles.messages}>
              {messages.map((message, i) => <div key={i} data-astro-message={message.role} className={message.role === "user" ? styles.userMessage : styles.assistantMessage}>
                <strong>{message.role === "user" ? labels.you : "AI Astro"}</strong><p dir="auto" lang={chatRequestedLanguageTag(message.requestedLocale)} data-answer-language-requested={message.requestedLocale} data-answer-language-assessment={message.assessment}>{message.content}</p>
              </div>)}
              {pending !== null && <div className={styles.userMessage}><strong>{labels.you}</strong><p dir="auto">{pending}</p></div>}
              {loading && <p className={styles.loading}><Loader2 size={16} aria-hidden="true" />{labels.thinking}</p>}
            </div>
          </div>

          <form onSubmit={send} className={styles.form}>
            <div className={styles.statusBar}>
              <span role="status" className={styles.availability}>{availability === "ready" ? labels.available : availability === "checking" ? labels.checking : labels.unavailable}</span>
              {availability === "unavailable" && <button className={styles.textButton} type="button" onClick={() => setAvailabilityAttempt(n => n + 1)}>{labels.retry}</button>}
              <button type="button" className={styles.textButton} aria-pressed={motionPaused} onClick={() => setMotionPaused(value => !value)}>{motionPaused ? labels.resumeMotion : labels.pauseMotion}</button>
              <button type="button" className={styles.textButton} disabled={loading} onClick={clearChat}><Trash2 size={13} aria-hidden="true" />{labels.clear}</button>
            </div>
            {attachment && <div className={styles.attachment}><span>{labels.attachmentLabel}: {attachment.name}</span><button type="button" aria-label={labels.remove} disabled={loading} onClick={() => { attachmentVersion.current += 1; setAttachment(null); setAttachmentError(null); }}><X size={15} aria-hidden="true" /></button></div>}
            <div className={styles.compose}>
              <input ref={fileRef} type="file" accept=".txt,text/plain" onChange={selectAttachment} className={styles.fileInput} tabIndex={-1} aria-label={labels.attach} />
              <button type="button" className={styles.attach} aria-label={labels.attach} title={labels.attach} onClick={() => fileRef.current?.click()} disabled={loading}><Paperclip size={19} aria-hidden="true" /></button>
              {/* Explicit bg- marker opts out of the legacy global white-input override. */}
              <textarea dir="auto" className={styles.composerInput + " bg-astro-composer"} ref={inputRef} aria-label={labels.placeholder} placeholder={labels.placeholder} value={input} maxLength={2000} rows={1} disabled={loading} onKeyDown={keyDown} onChange={event => { setInput(event.target.value); setNotice(null); setAttachmentError(null); }} />
              <button className={styles.send} type="submit" aria-label={labels.send} aria-describedby="nx-astro-processing" disabled={loading || availability !== "ready" || !input.trim()}>{loading ? <Loader2 size={19} aria-hidden="true" /> : <Send size={19} aria-hidden="true" />}</button>
            </div>
            <p className={styles.processingNotice} id="nx-astro-processing">{labels.processing}</p>
            {preview?<p lang="en" dir="ltr" className={styles.processingNotice}>Free preview response language: <span lang={preview.code} dir={preview.direction}>{preview.nativeName}</span>. Model language quality is not independently verified.</p>:null}
            {attachmentError && <p role="alert" className={styles.error}>{labels[attachmentError]}</p>}
            {noticeMessage && <p role="alert" lang={noticeMessage.lang} dir="auto" className={styles.error}>{noticeMessage.text}</p>}
            <div className={styles.footer}><ShieldCheck size={15} aria-hidden="true" /><span>{labels.safety} <Link href="/privacy-policy">{labels.privacy}</Link> · <Link href="/ai-astrologer">{labels.full}</Link></span></div>
          </form>
        </section>
      )}
      <button ref={launcherRef} type="button" className={styles.launcher} data-testid="ask-ai-astro-launcher"
        aria-label={open ? labels.minimize : labels.open} title={open ? labels.minimize : labels.open} aria-expanded={open} aria-controls={open ? "nx-astro-panel" : undefined}
        onClick={() => { if (open) minimize(); else setOpen(true); }}>
        <AstroWaveMotion paused={open || motionPaused} />
      </button>
    </div>
  );
}
