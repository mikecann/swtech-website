import socialsJson from "./socials.json";

// One entry per Saturday Social. Only date is required; the rest fall back to
// the series defaults below.
interface Social {
  date: string;
  start?: string;
  end?: string;
  time?: string;
  venue?: string;
  rsvp?: string;
  cancelled?: boolean;
}
const socials = socialsJson as Social[];

export const site = {
  name: "Southwest Tech",
  description:
    "Free, friendly tech meetups in Busselton and the South West. Evening Masterminds and Saturday Socials for anyone into tech.",
  facebook: "https://www.facebook.com/groups/621066213543780/user/593661030/",
  group: "https://www.facebook.com/groups/southwestdevs",
  luma: "https://luma.com/SouthwestTech",
  groupEmail: "southwesttech.au@gmail.com",
  email: import.meta.env.PUBLIC_CONTACT_EMAIL || "mike.cann@gmail.com",
  whatsapp: (import.meta.env.PUBLIC_WHATSAPP_NUMBER || "61481092014").replace(
    /\D/g,
    "",
  ),
  city: "Busselton",
};

export type Series = "mastermind" | "social";

export const series = {
  mastermind: {
    name: "Mastermind",
    when: "Second Tuesday of the month, 5:30 to 8pm",
    time: "5:30 to 8pm AWST",
    venue: "Kyst Boardroom",
  },
  social: {
    name: "Saturday Social",
    when: "A Saturday afternoon each month, from 2pm",
    time: "From 2pm AWST",
    venue: "Rocky Ridge",
  },
} as const;

export interface Meetup {
  date: string;
  start: string;
  end: string;
  title: string;
  venue: string;
  series: Series;
  time: string;
  rsvp?: string;
  cancelled: boolean;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Dates (YYYY-MM-DD) of regular Masterminds that won't go ahead. They still
// show in the upcoming list, marked cancelled, but are never the "next" meetup.
export const cancelledDates = new Set(["2026-12-08"]);

function secondTuesday(year: number, month: number) {
  const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const firstTuesday = 1 + ((2 - firstDay + 7) % 7);
  return firstTuesday + 7;
}

// Masterminds follow a fixed second-Tuesday rule, so they are calculated rather
// than listed. That keeps a static deployment showing a future date.
function nextMastermindFor(now: Date): Meetup {
  const perthNow = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const year = perthNow.getUTCFullYear();
  const month = perthNow.getUTCMonth();

  for (let offset = 0; offset < 24; offset += 1) {
    const candidateMonth = month + offset;
    const candidateYear = year + Math.floor(candidateMonth / 12);
    const normalizedMonth = candidateMonth % 12;
    const day = secondTuesday(candidateYear, normalizedMonth);
    const date = `${candidateYear}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const end = `${date}T20:00:00+08:00`;
    if (Date.parse(end) > now.getTime()) {
      return {
        date,
        start: `${date}T17:30:00+08:00`,
        end,
        title: `${MONTHS[normalizedMonth]} Mastermind`,
        venue: series.mastermind.venue,
        series: "mastermind",
        time: series.mastermind.time,
        cancelled: cancelledDates.has(date),
      };
    }
  }

  throw new Error("Could not calculate the next Mastermind");
}

function masterminds(now: Date, count: number) {
  const list: Meetup[] = [];
  let after = now;
  for (let index = 0; index < count; index += 1) {
    const meetup = nextMastermindFor(after);
    list.push(meetup);
    after = new Date(meetup.end);
  }
  return list;
}

// Saturday Socials move around (venue bookings, clashes with SW Makers), so
// each one is listed by hand in socials.json.
function upcomingSocials(now: Date): Meetup[] {
  return socials
    .map((social) => {
      const start = `${social.date}T${social.start || "14:00"}:00+08:00`;
      const end = `${social.date}T${social.end || "17:00"}:00+08:00`;
      return {
        date: social.date,
        start,
        end,
        title: `${MONTHS[Number(social.date.slice(5, 7)) - 1]} Social`,
        venue: social.venue || series.social.venue,
        series: "social" as const,
        time: social.time || series.social.time,
        rsvp: social.rsvp || undefined,
        cancelled: !!social.cancelled,
      };
    })
    .filter((social) => Date.parse(social.end) > now.getTime());
}

// Both series merged by date. Cancelled meetups stay in the list so people can
// see they're off.
export function upcomingMeetupsFor(now = new Date(), count = 3) {
  return [...masterminds(now, count), ...upcomingSocials(now)]
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .slice(0, count);
}

export function nextMeetupFor(now = new Date()) {
  return upcomingMeetupsFor(now, 24).find((meetup) => !meetup.cancelled)!;
}

export const nextMeetup = nextMeetupFor();
export const upcomingMeetups = upcomingMeetupsFor();

// Cancelled meetups before the next one that is going ahead, for a short
// notice next to the next date.
export function cancelledNotice(now = new Date()) {
  const next = nextMeetupFor(now);
  const skipped = upcomingMeetupsFor(now, 24).filter(
    (meetup) =>
      meetup.cancelled && Date.parse(meetup.start) < Date.parse(next.start),
  );
  if (skipped.length === 0) return "";
  return `The ${skipped.map((meetup) => meetup.title).join(" and ")} ${skipped.length > 1 ? "are" : "is"} cancelled.`;
}

export function joinHref(meetup: { series: Series; rsvp?: string }) {
  return meetup.series === "social" ? meetup.rsvp || site.luma : "/join/";
}

export function dateLabel(date: string, weekday = false) {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Perth",
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(weekday ? { weekday: "long" as const } : {}),
  }).format(new Date(`${date}T12:00:00+08:00`));
}
