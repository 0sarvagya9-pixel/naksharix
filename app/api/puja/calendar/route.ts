import { NextResponse } from "next/server";
import { nextTwoYearsPujaCalendar } from "@/lib/puja/observances";
import { normalizeLocale } from "@/lib/i18n";
import { reminderEventName } from "@/lib/calendar/reminder-copy";
export const dynamic = "force-dynamic";
// Informational public feed only, no live vendor import or auto-booking.
export async function GET(request?: Request) {
  const locale = normalizeLocale(request ? new URL(request.url).searchParams.get("locale") ?? "en" : "en");
  const feed = nextTwoYearsPujaCalendar();
  const events = feed.events.map(event => {
    const name = reminderEventName(event, locale);
    return {...event, name, nameLocale: name === event.name ? "en" : locale};
  });
  return NextResponse.json({ data: {...feed, events, locale} }, {
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" }
  });
}
