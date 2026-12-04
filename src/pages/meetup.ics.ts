import { cancelledDates, series, site } from "../data/site";
import socials from "../data/socials.json";

const utc = (iso: string) =>
  new Date(iso).toISOString().replace(/[-:]/g, "").replace(".000", "");

export function GET() {
  const stamp = utc(new Date().toISOString());
  const socialEvents = (
    socials as {
      date: string;
      start?: string;
      end?: string;
      venue?: string;
      rsvp?: string;
      cancelled?: boolean;
    }[]
  )
    .filter((social) => !social.cancelled)
    .flatMap((social) => [
      "BEGIN:VEVENT",
      `UID:swtech-social-${social.date}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${utc(`${social.date}T${social.start || "14:00"}:00+08:00`)}`,
      `DTEND:${utc(`${social.date}T${social.end || "17:00"}:00+08:00`)}`,
      "SUMMARY:Southwest Tech - Saturday Social",
      `LOCATION:${social.venue || series.social.venue}\\, Busselton`,
      `DESCRIPTION:Free Saturday Social. RSVP at ${social.rsvp || site.luma}`,
      "END:VEVENT",
    ]);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Southwest Tech//Meetups//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    "UID:swtech-monthly-mastermind",
    `DTSTAMP:${stamp}`,
    "DTSTART:20261208T093000Z",
    "DTEND:20261208T120000Z",
    "RRULE:FREQ=MONTHLY;BYDAY=2TU",
    ...[...cancelledDates].map(
      (date) => `EXDATE:${date.replace(/-/g, "")}T093000Z`,
    ),
    "SUMMARY:Southwest Tech - Monthly Mastermind",
    "LOCATION:Kyst Boardroom\\, Busselton",
    "DESCRIPTION:Free monthly Mastermind. Contact Mike before your first visit.",
    "END:VEVENT",
    ...socialEvents,
    "END:VCALENDAR",
  ];
  return new Response(lines.join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/calendar; charset=utf-8" },
  });
}
