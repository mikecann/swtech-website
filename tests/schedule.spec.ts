import { test, expect } from "@playwright/test";
import { makeSchedule, joinHref, socialMeetup } from "../src/data/schedule";

const luma = "https://luma.com/SouthwestTech";
const at = (iso: string) => new Date(iso);
const cancelled = new Set(["2026-12-08"]);

test("Masterminds follow the second Tuesday and skip cancelled dates", () => {
  const { upcomingMeetupsFor, nextMeetupFor, cancelledNotice } = makeSchedule(
    [],
    cancelled,
  );
  const now = at("2026-11-23T09:00:00+08:00");
  expect(upcomingMeetupsFor(now).map((m) => m.date)).toEqual([
    "2026-12-08",
    "2027-01-12",
    "2027-02-09",
  ]);
  expect(nextMeetupFor(now).title).toBe("January Mastermind");
  expect(cancelledNotice(now)).toBe("The December Mastermind is cancelled.");
  // Rolls forward once a Mastermind ends at 8pm.
  expect(
    upcomingMeetupsFor(at("2026-11-10T20:01:00+08:00")).map((m) => m.date),
  ).toEqual(["2026-12-08", "2027-01-12", "2027-02-09"]);
});

test("Saturday Socials merge into the list by date", () => {
  const { upcomingMeetupsFor, nextMeetupFor } = makeSchedule(
    [{ date: "2027-01-16", rsvp: "https://luma.com/jan" }],
    cancelled,
  );
  const now = at("2026-11-23T09:00:00+08:00");
  const upcoming = upcomingMeetupsFor(now);
  expect(upcoming.map((m) => m.title)).toEqual([
    "December Mastermind",
    "January Mastermind",
    "January Social",
  ]);
  const social = upcoming[2];
  expect(social).toMatchObject({
    start: "2027-01-16T14:00:00+08:00",
    venue: "Rocky Ridge",
    time: "From 2pm AWST",
  });
  expect(joinHref(social, luma)).toBe("https://luma.com/jan");
  // After the January Mastermind, the Social is next.
  expect(nextMeetupFor(at("2027-01-12T20:01:00+08:00")).title).toBe(
    "January Social",
  );
});

test("a Social's shown time follows its start and end", () => {
  expect(socialMeetup({ date: "2027-01-16", start: "15:00" }).time).toBe(
    "From 3pm AWST",
  );
  const evening = socialMeetup({ date: "2027-01-16", start: "18:00" });
  expect(Date.parse(evening.end)).toBeGreaterThan(Date.parse(evening.start));
  expect(
    socialMeetup({ date: "2027-01-16", start: "14:30", end: "17:00" }).time,
  ).toBe("2:30pm to 5pm AWST");
  expect(
    socialMeetup({ date: "2027-01-16", time: "Afternoon" }).time,
  ).toBe("Afternoon");
});

test("bad Social entries fail with the entry named", () => {
  expect(() => socialMeetup({ date: "2027-13-16" })).toThrow(/2027-13-16/);
  expect(() => socialMeetup({ date: "2027-01-17" })).toThrow(/not a Saturday/);
  expect(() => socialMeetup({ date: "2027-01-16", start: "3pm" })).toThrow(
    /HH:MM/,
  );
  expect(() =>
    socialMeetup({ date: "2027-01-16", start: "15:00", end: "14:00" }),
  ).toThrow(/after start/);
});

test("a cancelled Social is marked, skipped as next and not linked to Luma", () => {
  const { upcomingMeetupsFor, nextMeetupFor, cancelledNotice } = makeSchedule(
    [{ date: "2027-01-16", rsvp: "https://luma.com/jan", cancelled: true }],
    new Set(),
  );
  const now = at("2027-01-12T20:01:00+08:00");
  const social = upcomingMeetupsFor(now)[0];
  expect(social.cancelled).toBe(true);
  expect(joinHref(social, luma)).toBe("/events/");
  expect(nextMeetupFor(now).title).toBe("February Mastermind");
  expect(cancelledNotice(now)).toBe("The January Social is cancelled.");
});

test("the calendar download is valid and only lists Socials still to come", () => {
  const { calendar } = makeSchedule(
    [
      { date: "2026-11-14" },
      { date: "2027-01-16", venue: "Rocky Ridge, upstairs" },
      { date: "2027-01-30", cancelled: true },
    ],
    cancelled,
  );
  const ics = calendar(at("2026-12-04T01:58:10.552Z"), luma);
  expect(ics).toContain("DTSTAMP:20261204T015810Z\r\n");
  expect(ics).not.toMatch(/DTSTAMP:[^\r]*\./);
  expect(ics).toContain("UID:southwestdevs-monthly-mastermind");
  expect(ics).toContain("DTSTART:20261208T093000Z");
  expect(ics).toContain("EXDATE:20261208T093000Z");
  expect(ics).not.toContain("swtech-social-2026-11-14");
  expect(ics).not.toContain("swtech-social-2027-01-30");
  expect(ics).toContain("UID:swtech-social-2027-01-16");
  expect(ics).toContain("DTSTART:20270116T060000Z");
  expect(ics).toContain("DTEND:20270116T090000Z");
  expect(ics).toContain("LOCATION:Rocky Ridge\\, upstairs\\, Busselton");
  expect(ics).toContain("LOCATION:Kyst Boardroom\\, Busselton");
});
