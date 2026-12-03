import * as Astronomy from "astronomy-engine";
import { normalizeBirthCoordinates } from "../birth-coordinates";

const daySequence = ["Udveg", "Chal", "Labh", "Amrit", "Kaal", "Shubh", "Rog"] as const;
const nightSequence = ["Shubh", "Amrit", "Chal", "Rog", "Kaal", "Labh", "Udveg"] as const;
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export type ChoghadiyaWindow = {
  name: typeof daySequence[number];
  startsAt: string; endsAt: string;
  startsLocal: string; endsLocal: string;
};

// Traditional weekday sequence: https://nadikshatriyasociety.com/index_files/Choghadia.pdf
// Boundaries divide actual elapsed sunrise-to-sunset or sunset-to-sunrise time
// into eight equal parts, including across a local clock change.
function choghadiya(start: Date, end: Date, weekdayIndex: number, daytime: boolean, local: (d: Date) => string) {
  const sequence = daytime ? daySequence : nightSequence;
  const first = daytime ? [0, 3, 6, 2, 5, 1, 4] : [0, 2, 4, 6, 1, 3, 5];
  const edge = (i: number) => new Date(start.getTime() + Math.round((end.getTime() - start.getTime()) * i / 8));
  return Array.from({length: 8}, (_, i): ChoghadiyaWindow => {
    const begin = edge(i), finish = edge(i + 1);
    return {name: sequence[(first[weekdayIndex] + i) % 7],
      startsAt: begin.toISOString(), endsAt: finish.toISOString(),
      startsLocal: local(begin), endsLocal: local(finish)};
  });
}

export function civilPanchangDay(instant: Date, latitude: number, longitude: number, offset: number, zone?: string) {
  const coordinates = normalizeBirthCoordinates(latitude, longitude);
  const observer = new Astronomy.Observer(coordinates.latitude, coordinates.longitude, 0);
  const dayFormat = zone && new Intl.DateTimeFormat("en-CA", {timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit"});
  const clockFormat = zone && new Intl.DateTimeFormat("en-GB", {timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"});
  const shifted = (d: Date) => new Date(d.getTime() + offset * 3_600_000).toISOString();
  const dateLabel = (d: Date) => dayFormat ? dayFormat.format(d) : shifted(d).slice(0, 10);
  const clock = (d: Date) => clockFormat ? clockFormat.format(d) : shifted(d).slice(11, 19);
  const minute = (d: Date) => clock(d).slice(0, 5);
  const localStamp = (d: Date) => dateLabel(d) + " " + minute(d);
  const date = dateLabel(instant);
  const weekday = (d: Date) => new Date(dateLabel(d) + "T12:00:00Z").getUTCDay();
  // Fixed offsets use the exact local midnight interval. Named zones instead
  // filter each observed event by civil date, which also handles midnight DST.
  const eventsOn = (body: Astronomy.Body, civilDate: string) => {
    const anchor = new Date(Date.parse(civilDate + "T12:00:00Z") - (zone ? 0 : offset * 3_600_000));
    return riseSet(body, observer, anchor, civilDate, dayFormat || undefined);
  };
  const events = (body: Astronomy.Body) => eventsOn(body, date);
  const sun = events(Astronomy.Body.Sun);
  let dayWindows = null;
  let dayChoghadiya: ChoghadiyaWindow[] = [];
  if (sun.rise && sun.set && sun.rise < sun.set) {
    const dayIndex = weekday(sun.rise);
    dayWindows = daySegmentWindows(sun.rise, sun.set, dayIndex, minute);
    dayChoghadiya = choghadiya(sun.rise, sun.set, dayIndex, true, localStamp);
  }
  const nightStarting = (sunset: Date) => {
    const crossing = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, 1, sunset, 1.1)?.date;
    const nextRise = crossing && eventsOn(Astronomy.Body.Sun, dateLabel(crossing)).rise;
    return nextRise && nextRise > sunset ? choghadiya(sunset, nextRise, weekday(sunset), false, localStamp) : [];
  };
  const nightChoghadiya = sun.set ? nightStarting(sun.set) : [];
  function atInstant() {
    const iso = instant.toISOString();
    const active = (windows: ChoghadiyaWindow[]) => windows.find(w => w.startsAt <= iso && iso < w.endsAt);
    const found = active(dayChoghadiya) ?? active(nightChoghadiya);
    if (found) return found;
    // Pre-sunrise hours belong to the night that started on the preceding day.
    const priorSet = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, instant, -1.1)?.date;
    const sunset = priorSet && eventsOn(Astronomy.Body.Sun, dateLabel(priorSet)).set;
    return sunset ? active(nightStarting(sunset)) : undefined;
  }
  return {date, vaar: weekdays[weekday(instant)], sun, clock, minute, localStamp, events, dayWindows,
    dayChoghadiya, nightChoghadiya, atInstant};
}

function riseSet(body: Astronomy.Body, observer: Astronomy.Observer, anchor: Date, wanted: string, localDay?: Intl.DateTimeFormat) {
  const hour = 3600_000;
  // Fixed offsets have a 24-hour day. A named-zone date may begin with a gap or fold,
  // or precede a skipped date. Filter actual event instants by their civil date.
  const radius = localDay ? 39 : 12;
  const start = anchor.getTime() - radius * hour;
  const end = anchor.getTime() + radius * hour;
  function find(direction: 1 | -1) {
    let cursor = start;
    while (cursor < end) {
      const event = Astronomy.SearchRiseSet(body, observer, direction, new Date(cursor), (end - cursor) / 86400_000);
      if (!event || event.date.getTime() >= end) return null;
      if (!localDay || localDay.format(event.date) === wanted) return event.date;
      // A small advance excludes the previous crossing even if its root rounds to the same millisecond.
      cursor = Math.max(cursor + 1000, event.date.getTime() + 1000);
    }
    return null;
  }
  return {rise: find(1), set: find(-1)};
}

function daySegmentWindows(sunrise: Date, sunset: Date, weekdayIndex: number, label: (d: Date) => string) {
  const start = sunrise.getTime();
  const duration = sunset.getTime() - start;
  const window = (oneBased: number, divisions: number) => {
    const at = (edge: number) => label(new Date(Math.round((start + duration * edge / divisions) / 60_000) * 60_000));
    return `${at(oneBased - 1)} - ${at(oneBased)}`;
  };
  return {
    rahuKaal: window([8, 2, 7, 5, 6, 4, 3][weekdayIndex], 8),
    yamaganda: window([5, 4, 3, 2, 1, 7, 6][weekdayIndex], 8),
    gulikaKaal: window([7, 6, 5, 4, 3, 2, 1][weekdayIndex], 8),
    abhijitMuhurat: window(8, 15)
  };
}
