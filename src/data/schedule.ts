// Meetup dates for both series. Plain TypeScript with no Astro or JSON imports,
// so the tests can run it directly with their own data.

export type Series = "mastermind" | "social";

// Dates (YYYY-MM-DD) of regular Masterminds that won't go ahead. They still
// show in the upcoming list, marked cancelled, but are never the "next" meetup.
export const cancelledDates = new Set(["2026-12-08"]);

export const series = {
  mastermind: {
    name: "Mastermind",
    time: "5:30 to 8pm AWST",
    venue: "Kyst Boardroom",
    map: "https://www.google.com/maps/search/?api=1&query=KYST%2C+1+Foreshore+Parade%2C+Busselton+WA+6280",
  },
  social: {
    name: "Saturday Social",
    venue: "Rocky Ridge",
    map: "https://www.google.com/maps/search/?api=1&query=Rocky+Ridge%2C+10+Marine+Terrace%2C+Busselton+WA+6280",
    start: "14:00",
    hours: 3,
  },
} as const;

// One entry per Saturday Social in socials.json. Only date is required.
export interface Social {
  date: string;
  start?: string;
  end?: string;
  time?: string;
  venue?: string;
  rsvp?: string;
  cancelled?: boolean;
}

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

export const MONTHS = [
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

function secondTuesday(year: number, month: number) {
  const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const firstTuesday = 1 + ((2 - firstDay + 7) % 7);
  return firstTuesday + 7;
}

const clock = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hour = h % 12 || 12;
  return m
    ? `${hour}:${String(m).padStart(2, "0")}${suffix}`
    : `${hour}${suffix}`;
};

// Turn a socials.json entry into a meetup, refusing anything that would
// publish a wrong date: a bad date or time, a day that isn't a Saturday, or an
// end before the start. The build fails with the entry named instead.
export function socialMeetup(social: Social): Meetup {
  const fail = (why: string) => {
    throw new Error(`socials.json entry ${JSON.stringify(social)}: ${why}`);
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(social.date || ""))
    fail("date must be YYYY-MM-DD");
  const day = new Date(`${social.date}T12:00:00Z`);
  if (
    Number.isNaN(day.getTime()) ||
    day.toISOString().slice(0, 10) !== social.date
  )
    fail("date is not a real date");
  if (day.getUTCDay() !== 6) fail("date is not a Saturday");
  for (const field of ["start", "end"] as const) {
    const value = social[field];
    if (value !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
      fail(`${field} must be HH:MM (24-hour)`);
  }
  const startClock = social.start || series.social.start;
  const start = `${social.date}T${startClock}:00+08:00`;
  const end = social.end
    ? `${social.date}T${social.end}:00+08:00`
    : new Date(
        Date.parse(start) + series.social.hours * 3600_000,
      ).toISOString();
  if (Date.parse(end) <= Date.parse(start)) fail("end must be after start");
  return {
    date: social.date,
    start,
    end,
    title: `${MONTHS[day.getUTCMonth()]} Social`,
    venue: social.venue || series.social.venue,
    series: "social",
    time:
      social.time ||
      (social.end
        ? `${clock(startClock)} to ${clock(social.end)} AWST`
        : `From ${clock(startClock)} AWST`),
    rsvp: social.rsvp || undefined,
    cancelled: !!social.cancelled,
  };
}

export function makeSchedule(socials: Social[], cancelledDates: Set<string>) {
  const socialMeetups = socials.map(socialMeetup);

  // Masterminds follow a fixed second-Tuesday rule, so they are calculated
  // rather than listed. That keeps a static deployment showing a future date.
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

  const upcomingSocials = (now: Date) =>
    socialMeetups.filter((social) => Date.parse(social.end) > now.getTime());

  // Both series merged by date. Cancelled meetups stay in the list so people
  // can see they're off.
  function upcomingMeetupsFor(now = new Date(), count = 3) {
    return [...masterminds(now, count), ...upcomingSocials(now)]
      .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
      .slice(0, count);
  }

  function nextMeetupFor(now = new Date()) {
    return upcomingMeetupsFor(now, 24).find((meetup) => !meetup.cancelled)!;
  }

  // The next meetup of one series that is going ahead, if any is scheduled.
  function nextOfSeries(kind: Series, now = new Date()) {
    return upcomingMeetupsFor(now, 24).find(
      (meetup) => meetup.series === kind && !meetup.cancelled,
    );
  }

  // Cancelled meetups before the next one that is going ahead, for a short
  // notice next to the next date.
  function cancelledNotice(now = new Date()) {
    const next = nextMeetupFor(now);
    const skipped = upcomingMeetupsFor(now, 24).filter(
      (meetup) =>
        meetup.cancelled && Date.parse(meetup.start) < Date.parse(next.start),
    );
    if (skipped.length === 0) return "";
    return `The ${skipped.map((meetup) => meetup.title).join(" and ")} ${skipped.length > 1 ? "are" : "is"} cancelled.`;
  }

  // The Add to calendar download: the Mastermind as one recurring event, plus
  // each Saturday Social that hasn't happened yet.
  function calendar(now = new Date(), luma = "") {
    const utc = (iso: string) =>
      new Date(iso)
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}/, "");
    const text = (value: string) =>
      value.replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");
    const stamp = utc(now.toISOString());
    const socialEvents = upcomingSocials(now)
      .filter((social) => !social.cancelled)
      .flatMap((social) => [
        "BEGIN:VEVENT",
        `UID:swtech-social-${social.date}`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${utc(social.start)}`,
        `DTEND:${utc(social.end)}`,
        "SUMMARY:Southwest Tech - Saturday Social",
        `LOCATION:${text(`${social.venue}, Busselton`)}`,
        `DESCRIPTION:${text(`Free Saturday Social. RSVP at ${social.rsvp || luma}`)}`,
        "END:VEVENT",
      ]);
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Southwest Tech//Meetups//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      // Same UID as the old South West Devs download, so people who imported
      // that one get the series updated rather than duplicated.
      "UID:southwestdevs-monthly-mastermind",
      `DTSTAMP:${stamp}`,
      "DTSTART:20261208T093000Z",
      "DTEND:20261208T120000Z",
      "RRULE:FREQ=MONTHLY;BYDAY=2TU",
      ...[...cancelledDates].map(
        (date) => `EXDATE:${date.replace(/-/g, "")}T093000Z`,
      ),
      "SUMMARY:Southwest Tech - Monthly Mastermind",
      `LOCATION:${text("Kyst Boardroom, Busselton")}`,
      "DESCRIPTION:Free monthly Mastermind. Contact Mike before your first visit.",
      "END:VEVENT",
      ...socialEvents,
      "END:VCALENDAR",
    ];
    return lines.join("\r\n") + "\r\n";
  }

  return {
    upcomingMeetupsFor,
    nextMeetupFor,
    nextOfSeries,
    cancelledNotice,
    calendar,
  };
}

// Where an upcoming meetup's links go: Luma for a Social, the join page for a
// Mastermind, and the events list for anything cancelled.
export function joinHref(
  meetup: { series: Series; rsvp?: string; cancelled?: boolean },
  luma: string,
) {
  if (meetup.cancelled) return "/events/";
  return meetup.series === "social" ? meetup.rsvp || luma : "/join/";
}
