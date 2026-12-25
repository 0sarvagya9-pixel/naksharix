"use client";

import { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { secureFetch } from "@/lib/security/csrf";
import { useLanguage } from "@/components/language-provider";
import { errorClass, isBlank, scrollToFirstError } from "@/lib/form-validation";
import { publicTarotSpreads } from "@/lib/astrology/tarot-spreads";

import { cardReflection, tarotCardAnchor, parseTarotReading, tarotDisplayLocale, tarotLang, tarotNotes, tarotSpanishLabels,
  type TarotCard, type TarotDisplayLocale, type TarotReading } from "@/lib/astrology/tarot-reading";

type ErrorKind = "required" | "limited" | "failed";
type Stage = "setup" | "shuffled" | "drawn" | "revealed";

export function InteractiveTarot() {
  const { apiLocale, locale, tr, preview, previewEnabled } = useLanguage();
  const display = tarotDisplayLocale(locale, previewEnabled ? preview?.code : undefined);
  const lang = tarotLang(display);
  const notes = tarotNotes[display];
  const label = (key: keyof typeof tarotSpanishLabels) => display === "es" ? tarotSpanishLabels[key] : tr(key);
  const [spread, setSpread] = useState<(typeof publicTarotSpreads)[number]>(publicTarotSpreads[0]);
  const [question, setQuestion] = useState("");
  const [stage, setStage] = useState<Stage>("setup");
  const [reading, setReading] = useState<TarotReading | null>(null);
  const [error, setError] = useState<ErrorKind | null>(null);
  const pending = useRef(false);
  const [loading, setLoading] = useState(false);
  const deckCards = useMemo(() => Array.from({ length: 18 }, (_, index) => index), []);

  function shuffle() {
    if (isBlank(question)) {
      setError("required");
      scrollToFirstError({ tarotQuestion: notes.required });
      return;
    }
    setError(null);
    setReading(null);
    setStage("shuffled");
  }

  function draw() {
    setStage("drawn");
  }

  async function reveal() {
    if (pending.current || stage !== "drawn") return;
    pending.current = true;
    setLoading(true);
    setError(null);
    try {
      const response = await secureFetch("/api/tarot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spread: spread.id, question, locale: apiLocale }),
        silent: true,
        signal: AbortSignal.timeout(30_000)
      });
      if (!response.ok) {
        setError(response.status === 429 ? "limited" : "failed");
        return;
      }
      const json = await response.json();
      const confirmed = parseTarotReading(json?.data?.reading, spread, apiLocale);
      if (!confirmed) {
        setError("failed");
        return;
      }
      setReading(confirmed);
      setStage("revealed");
    } catch {
      setError("failed");
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }

  return (
    <div lang={display === "es" ? "es" : undefined} className="relative overflow-hidden rounded-2xl border border-[rgba(255,255,255,0.22)] bg-[radial-gradient(circle_at_20%_10%,rgba(88,28,135,0.22),transparent_24rem),radial-gradient(circle_at_82%_18%,rgba(0,245,160,0.08),transparent_20rem),linear-gradient(135deg,#080e1e,#020612_88%)] p-4 shadow-[0_24px_80px_rgba(2,6,18,0.45)] sm:p-8">
      <div className="pointer-events-none absolute inset-0 star-field opacity-40" />
      <div className="relative grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#f2c56b]">{label("interactiveTarot")}</p>
            <h2 className="mt-3 font-decorative text-4xl font-black text-[#fffaf0]">{label("shuffleCosmicDeck")}</h2>
            <p className="mt-3 text-sm leading-6 text-[rgba(255,255,255,0.70)]" lang={lang}>{notes.intro}</p>
          </div>
          <div className="grid gap-3">
            {publicTarotSpreads.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={spread.id === item.id}
                disabled={loading}
                onClick={() => { setSpread(item); setStage("setup"); setReading(null); setError(null); }}
                className={`rounded-lg border p-4 text-left transition ${
                  spread.id === item.id
                    ? "border-[#f2c56b]/70 bg-[rgba(242,197,107,0.12)] text-[#fffaf0]"
                    : "border-[rgba(255,255,255,0.18)] bg-[rgba(8,14,30,0.56)] text-[rgba(255,255,255,0.80)] hover:border-[#f2c56b]/55 hover:bg-[rgba(8,14,30,0.78)]"
                }`}
              >
                <span className="font-cinzel font-bold">{label(item.labelKey)}</span>
                <span className="mt-1 block text-xs text-[rgba(255,255,255,0.60)]">{item.positions.map((position) => label(positionKey(position))).join(" | ")}</span>
              </button>
            ))}
          </div>
          <div className="space-y-2">
            <Textarea data-field="tarotQuestion" dir="auto" disabled={loading} maxLength={240} value={question} onChange={(event) => { setQuestion(event.target.value); setError(null); setReading(null); setStage("setup"); }} className={errorClass(error === "required")} placeholder={label("tarotQuestionPlaceholder")} aria-label={label("tarotQuestionPlaceholder")} aria-invalid={error === "required"} aria-describedby={error ? "tarot-question-error" : undefined} />
            {error ? <p id="tarot-question-error" lang={lang} role="alert" className="text-sm text-destructive">{notes[error]}</p> : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Button disabled={loading} onClick={shuffle} className="bg-[#c98924] text-white hover:bg-[#c98924]/90"><Sparkles className="h-4 w-4" />{label("shuffle")}</Button>
            <Button variant="outline" disabled={stage !== "shuffled" || loading} onClick={draw}>{label("drawCards")}</Button>
            <Button variant="secondary" disabled={stage !== "drawn" || loading} onClick={reveal}><WandSparkles className="h-4 w-4" />{loading ? label("revealing") : label("reveal")}</Button>
          </div>
        </div>

        <div className="space-y-8">
          <Deck stage={stage} deckCards={deckCards} />
          <div className="grid gap-4 md:grid-cols-3">
            {spread.positions.map((position, index) => {
              const card = reading?.cards?.[index];
              return <TarotCardView key={position} position={label(positionKey(position))} card={card} display={display} revealed={stage === "revealed"} index={index} />;
            })}
          </div>
          <Card className="border border-[rgba(255,255,255,0.22)] bg-[rgba(8,14,30,0.88)] shadow-lg">
            <CardContent className="p-5">
              <h3 lang={lang} className="font-cinzel text-lg font-bold text-[#fffaf0]">{notes.title}</h3>
              <p lang={lang} className="mt-3 text-sm leading-7 text-[rgba(255,255,255,0.80)]">
                {reading ? notes.prompts[spread.id] : notes.empty}
              </p>
              {reading?.interpretation && reading.interpretationSource !== "editorial" ? (
                <div className="mt-4 border-t border-white/20 pt-4">
                  <h4 lang={lang} className="font-semibold text-[#fffaf0]">{notes.extra}</h4>
                  <p lang={tarotLang(reading.locale)} dir="auto" className="mt-2 whitespace-pre-line text-sm leading-7 text-[rgba(255,255,255,0.80)]">{reading.interpretation}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Deck({ stage, deckCards }: { stage: Stage; deckCards: number[] }) {
  return (
    <div className="relative mx-auto h-48 max-w-md">
      {deckCards.map((_, index) => (
        <motion.div
          key={index}
          className="absolute left-1/2 top-6 h-32 w-20 rounded-lg border border-[#dca956]/25 bg-[linear-gradient(135deg,rgba(88,28,135,0.82),rgba(220,169,86,0.16))] shadow-[0_0_24px_rgba(88,28,135,0.25)]"
          initial={false}
          animate={{
            x: stage === "shuffled" ? Math.sin(index) * 120 : index * 2 - 18,
            y: stage === "shuffled" ? Math.cos(index) * 24 : index * 0.5,
            rotate: stage === "shuffled" ? index * 18 : index * 1.5,
            opacity: stage === "drawn" || stage === "revealed" ? index < 3 ? 1 : 0.18 : 1
          }}
          transition={{ duration: 0.7, type: "spring" }}
        />
      ))}
    </div>
  );
}

function TarotCardView({ position, card, display, revealed, index }: { position: string; card?: TarotCard; display: TarotDisplayLocale; revealed: boolean; index: number }) {
  const { tr } = useLanguage();
  const lang = tarotLang(display);
  const entry = card && cardReflection(card, display);
  const label = (key: "mysticCard" | "reversed" | "upright") => display === "es" ? tarotSpanishLabels[key] : tr(key);
  return (
    <motion.div
      className="min-h-48 rounded-lg border border-[rgba(255,255,255,0.22)] bg-[rgba(8,14,30,0.88)] p-4 text-center [transform-style:preserve-3d]"
      animate={{ rotateY: revealed ? 180 : 0, y: revealed ? 0 : index * 8 }}
      transition={{ duration: 0.7, delay: index * 0.12 }}
    >
      <div aria-hidden={revealed} className="[backface-visibility:hidden]">
        <p className="text-xs uppercase tracking-[0.22em] text-[#f2c56b]">{position}</p>
        <div className="mx-auto mt-5 grid h-28 w-20 place-items-center rounded-lg border border-[rgba(242,197,107,0.30)] bg-[linear-gradient(135deg,rgba(88,28,135,0.76),rgba(242,197,107,0.16))]">
          <Sparkles className="h-6 w-6 text-[#f2c56b]" />
        </div>
      </div>
      <div aria-hidden={!revealed} className="-mt-40 [backface-visibility:hidden] [transform:rotateY(180deg)]">
        <p className="text-xs uppercase tracking-[0.22em] text-[#f2c56b]">{position}</p>
        <h3 lang={lang} className="mt-6 font-cinzel text-xl font-black text-[#fffaf0]">{
          revealed && card && entry
            ? <a href={"#" + tarotCardAnchor(card.name)} className="underline underline-offset-4">{entry.name}</a>
            : entry?.name ?? label("mysticCard")
        }</h3>
        {entry && entry.name !== card?.name ? <p lang="en" className="mt-1 text-xs text-white/75">{card?.name}</p> : null}
        <p className="mt-2 text-xs text-[rgba(255,255,255,0.65)]">{card?.reversed ? label("reversed") : label("upright")}</p>
        {entry ? <p lang={lang} className="mt-3 text-sm leading-6 text-[#fffaf0]">{entry.text}</p> : null}
      </div>
    </motion.div>
  );
}

function positionKey(position: string) {
  const map = {
    Past: "past",
    Present: "present",
    Future: "future",
    Heart: "heart",
    Block: "block",
    Guidance: "guidance",
    Current: "current",
    Challenge: "challenge",
    "Next Step": "nextStep"
  } as const;
  return map[position as keyof typeof map] ?? "guidance";
}
