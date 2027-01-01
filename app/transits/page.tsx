import { CompareReports } from "@/components/report-reading-guide";
import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/section";
import { seo } from "@/lib/seo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { calculateInternalTransitSnapshot, calculateUpcomingTransitTimeline } from "@/lib/astrology/transit/engine";
import { LunarNodesReference } from "@/components/seo/lunar-nodes-reference";

export const metadata: Metadata = seo({
  title: "Current Gochar: Planetary Transit Snapshot",
  description: "Explore planetary transit positions and upcoming changes for traditional reflection using Delhi as the reference location.",
  path: "/transits"
});

const planetMeanings: Record<string, string> = {
  Sun: "identity, vitality, and visible direction",
  Moon: "mood, responsiveness, and emotional rhythm",
  Mars: "drive, courage, and action style",
  Mercury: "thinking, speech, learning, and trade",
  Jupiter: "growth, wisdom, and long-range guidance",
  Venus: "harmony, comfort, love, and aesthetics",
  Saturn: "discipline, responsibility, structure, and maturity",
  Rahu: "worldly focus, amplification, and unfamiliar growth",
  Ketu: "detachment, insight, and inward refinement"
};

export default function TransitsPage() {
  const today = new Date().toISOString().slice(0, 10);
  const snapshot = calculateInternalTransitSnapshot({
    date: today,
    timezone: "+05:30",
    latitude: 28.6139,
    longitude: 77.209,
    place: "Delhi, India",
    ayanamsa: "lahiri"
  });
  const timeline = calculateUpcomingTransitTimeline(snapshot.input!, 45);

  return (
    <Section className="space-y-8">
      <div className="max-w-4xl space-y-4">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#f3d382]">Gochar & Planetary Transits</p>
        <h1 className="font-cinzel text-4xl text-white md:text-5xl">Current Transit Snapshot</h1>
        <p className="max-w-3xl text-slate-300">
          Explore current planetary positions using Delhi as the reference location.
          For personal guidance, consider your full birth chart.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {snapshot.positions.map((position) => (
          <Card key={position.planet} className="border-[#1e293b] bg-[#0f1c3a]">
            <CardHeader>
              <CardTitle as="h2" className="flex items-center justify-between text-lg text-white">
                {position.planet}
                <span className="rounded-full border border-[#dca956]/30 px-3 py-1 text-xs text-[#f3d382]">{position.sign}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-300">
              <p><span className="text-white">Degree:</span> {position.degree == null ? "Unavailable" : `${position.degree.toFixed(2)} deg`}</p>
              <p><span className="text-white">Absolute longitude:</span> {position.absoluteLongitude?.toFixed(2) ?? "Unavailable"} deg</p>
              <p><span className="text-white">Retrograde:</span> {position.retrograde === null ? "Not supported" : position.retrograde ? "Yes" : "No"}</p>
              <p>{planetMeanings[position.planet] ?? "general transit reflection"}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <CompareReports ids={["transit-report", "sade-sati-report", "rahu-ketu-report", "jupiter-transit-report"]}>For a broad overview, compare six monthly checkpoints. For one specific question, focus on Saturn relative to your Moon, the lunar nodes or Jupiter.</CompareReports>
      <LunarNodesReference />

      <Card className="border-[#dca956]/25 bg-[#0a1224]">
        <CardHeader>
          <CardTitle as="h2" className="text-white">Upcoming Planetary Changes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-slate-300">
          {timeline.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {timeline.slice(0, 8).map((event) => (
                <div key={`${event.planet}-${event.eventType}-${event.date}`} className="rounded-lg border border-[#1e293b] bg-[#020612]/60 p-4">
                  <p className="font-semibold text-white">{event.planet} {event.eventType.replaceAll("_", " ")}</p>
                  <p className="text-[#f3d382]">{event.date}</p>
                  <p>{String(event.from ?? "Unavailable")} → {String(event.to ?? "Unavailable")}</p>
                  <p className="mt-2 text-xs text-slate-400">{event.note}</p>
                </div>
              ))}
            </div>
          ) : (
            <p>No major sign or retrograde changes were found in the next 45 days.</p>
          )}
        </CardContent>
      </Card>

      <Card className="border-[#dca956]/25 bg-[#0a1224]">
        <CardHeader>
          <CardTitle as="h2" className="text-white">About these timings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-slate-300">
          
          <p>Transit dates are approximate. Personalized guidance is available through a birth-chart consultation.</p>
          <p>Values may vary slightly by source. Use this for spiritual reflection and cross-check critical decisions with a qualified professional.</p>
          <Link href="/reports" className="inline-flex text-[#f3d382] hover:underline">Explore detailed reports</Link>
        </CardContent>
      </Card>
    </Section>
  );
}
