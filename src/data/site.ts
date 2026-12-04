import socialsJson from "./socials.json";
import {
  makeSchedule,
  joinHref as joinHrefFor,
  series,
  type Social,
} from "./schedule";

export { series };
export type { Series, Meetup } from "./schedule";

export const site = {
  name: "Southwest Tech",
  description:
    "Free, friendly tech meetups in Busselton and the South West. Evening Masterminds and Saturday Socials for anyone into tech.",
  facebook: "https://www.facebook.com/groups/621066213543780/user/593661030/",
  group: "https://www.facebook.com/groups/southwestdevs",
  luma: "https://luma.com/SouthwestTech",
  groupEmail: "southwesttech.au@gmail.com",
  email: import.meta.env?.PUBLIC_CONTACT_EMAIL || "mike.cann@gmail.com",
  whatsapp: (import.meta.env?.PUBLIC_WHATSAPP_NUMBER || "61481092014").replace(
    /\D/g,
    "",
  ),
  city: "Busselton",
};

// Dates (YYYY-MM-DD) of regular Masterminds that won't go ahead. They still
// show in the upcoming list, marked cancelled, but are never the "next" meetup.
export const cancelledDates = new Set(["2026-12-08"]);

export const { upcomingMeetupsFor, nextMeetupFor, cancelledNotice, calendar } =
  makeSchedule(socialsJson as Social[], cancelledDates);

export const nextMeetup = nextMeetupFor();
export const upcomingMeetups = upcomingMeetupsFor();

export const joinHref = (meetup: Parameters<typeof joinHrefFor>[0]) =>
  joinHrefFor(meetup, site.luma);

export function dateLabel(date: string, weekday = false) {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Perth",
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(weekday ? { weekday: "long" as const } : {}),
  }).format(new Date(`${date}T12:00:00+08:00`));
}
