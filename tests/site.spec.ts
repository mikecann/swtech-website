import { test, expect, type Page } from "@playwright/test";
import { makeSchedule, cancelledDates } from "../src/data/schedule";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
const events = JSON.parse(
  readFileSync(new URL("../src/data/events.json", import.meta.url), "utf8"),
);
const pages = [
  "/",
  "/events/",
  "/what-to-expect/",
  "/photos/",
  "/join/",
  "/code-of-conduct/",
  "/events/2026-07-14/",
  "/events/2026-10-13/",
  "/events/2026-11-10/",
  "/events/2024-03-12/",
  "/events/2026-10-03/",
];
for (const width of [375, 768, 1440]) {
  test(`pages fit viewport and have no serious accessibility violations at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const path of pages) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await page.evaluate(() => document.fonts.ready);
      // The entrance animation deliberately fades text in. Wait for the page
      // heading to reach its steady state before evaluating contrast.
      await expect
        .poll(() =>
          page
            .locator("main h1")
            .first()
            .evaluate((element) => Number(getComputedStyle(element).opacity)),
        )
        .toBe(1);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `overflow ${path} at ${width}`,
      ).toBeTruthy();
      const violations = (
        await new AxeBuilder({ page }).analyze()
      ).violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(
        violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
        path,
      ).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}
test("mobile navigation and photo viewer work with keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Menu" });
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Photos", exact: true })
    .click();
  await expect(page).toHaveURL(/\/photos\/$/);
  const photo = page.locator("[data-photo]").first();
  await photo.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(photo).toBeFocused();
});
test("all archive routes exist and unknown routes return a real 404", async ({
  request,
}) => {
  for (const e of events) {
    expect((await request.get(`/events/${e.date}/`)).status()).toBe(200);
  }
  const missing = await request.get("/not-a-real-page/");
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain("Nothing here.");
  const ics = await request.get("/meetup.ics");
  expect(ics.status()).toBe(200);
  const calendar = await ics.text();
  expect(calendar).toContain("RRULE:FREQ=MONTHLY;BYDAY=2TU");
  expect(calendar).toMatch(/DTSTAMP:\d{8}T\d{6}Z\r\n/);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const locs = sitemap.match(/<loc>[^<]+<\/loc>/g) || [];
  expect(new Set(locs).size).toBe(locs.length);
});

const { upcomingMeetupsFor, nextMeetupFor, nextOfSeries, cancelledNotice } =
  makeSchedule(
    JSON.parse(
      readFileSync(
        new URL("../src/data/socials.json", import.meta.url),
        "utf8",
      ),
    ),
    cancelledDates,
  );
// The upcoming rows, next-meetup heading and notice come from the same
// schedule the site builds from (socials.json included), so these hold however
// many Saturday Socials are listed. schedule.spec.ts checks the dates
// themselves against fixed data.
const label = (date: string) =>
  new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Perth",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00+08:00`));
async function expectScheduleAt(page: Page, iso: string) {
  const now = new Date(iso);
  const upcoming = upcomingMeetupsFor(now);
  const next = nextMeetupFor(now);
  await page.goto("/events/");
  await expect(page.locator("[data-meetup-title]").first()).toHaveText(
    next.title,
  );
  await expect(page.locator(".next-event time")).toHaveAttribute(
    "datetime",
    next.start,
  );
  await expect(page.locator(".event-row.upcoming time")).toHaveText(
    upcoming.map((m) => label(m.date)),
  );
  await expect(
    page.locator(".event-row.upcoming [data-meetup-title]"),
  ).toHaveText(upcoming.map((m) => m.title));
  await expect(
    page.locator(".event-row.upcoming .event-action [data-meetup-action-text]"),
  ).toHaveText(upcoming.map((m) => (m.cancelled ? "Cancelled" : "Sign up")));
  await expect(page.locator(".event-row.upcoming.cancelled")).toHaveCount(
    upcoming.filter((m) => m.cancelled).length,
  );
  const notice = cancelledNotice(now);
  if (notice)
    await expect(page.locator("[data-cancelled-notice]")).toHaveText(notice);
  else await expect(page.locator("[data-cancelled-notice]")).toBeHidden();
  return upcoming;
}
test("a cancelled meetup is marked and skipped as the next one", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-11-23T09:00:00+08:00") });
  const upcoming = await expectScheduleAt(page, "2026-11-23T09:00:00+08:00");
  expect(upcoming[0].title).toBe("December Mastermind");
  expect(upcoming[0].cancelled).toBe(true);
  await page.goto("/");
  await expect(page.locator("[data-cancelled-notice]")).toContainText(
    "The December Mastermind",
  );

  // Once the cancelled date has passed, the notice and the row go away.
  await page.clock.setFixedTime(new Date("2026-12-08T20:01:00+08:00"));
  await expectScheduleAt(page, "2026-12-08T20:01:00+08:00");
});
test("next meetup rolls forward after the current one ends", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-10-14T00:00:00+08:00") });
  await expectScheduleAt(page, "2026-10-14T00:00:00+08:00");
  await expect(
    page.locator(".event-row.upcoming .event-name p").first(),
  ).toHaveText("Kyst Boardroom, Busselton. 5:30 to 8pm AWST.");

  // A cached static page must advance all three dates, not repeat the next
  // meetup in every row.
  await page.clock.setFixedTime(new Date("2026-11-10T20:01:00+08:00"));
  await page.reload();
  await expectScheduleAt(page, "2026-11-10T20:01:00+08:00");
});
test("newcomers can find examples and the right links in the FAQ", async ({
  page,
}) => {
  await page.goto("/what-to-expect/");
  const answers = page.locator(".faq > div");
  await expect(
    answers.filter({ hasText: "What do you talk about?" }),
  ).toContainText("Home Assistant");
  await expect(
    answers.filter({ hasText: "Where and when?" }).getByRole("link"),
  ).toHaveAttribute("href", "/events/");
  const joining = answers.filter({ hasText: "How do I join?" });
  await expect(joining).toContainText("you can just turn up");
  await expect(joining.getByRole("link")).toHaveAttribute("href", "/join/");
});
test("Saturday Social shows its next date, or says dates are coming", async ({
  page,
}) => {
  const social = nextOfSeries("social");
  for (const path of ["/", "/events/"]) {
    await page.goto(path);
    await expect(page.locator(".social-soon")).toHaveCount(1);
    if (social) await expect(page.locator(".social-soon")).toBeHidden();
    else await expect(page.locator(".social-soon")).toBeVisible();
  }
  await page.goto("/join/");
  const box = page.locator('[data-next-series="social"]');
  if (social) {
    await expect(box.locator("[data-has-dates]")).toBeVisible();
    await expect(box.locator("[data-no-dates]")).toBeHidden();
  } else {
    await expect(box.locator("[data-no-dates]")).toContainText(
      "dates coming soon",
    );
    await expect(box.locator("[data-has-dates]")).toBeHidden();
    await expect(
      box.getByRole("link", { name: "RSVP on Luma" }),
    ).toHaveAttribute("href", "https://luma.com/SouthwestTech");
  }
});
test("local page links and assets resolve", async ({ page, request }) => {
  const paths = new Set<string>();
  for (const route of pages) {
    await page.goto(route);
    await page
      .locator("img")
      .evaluateAll((imgs) => imgs.forEach((img) => (img.loading = "eager")));
    const links = await page
      .locator("a[href]")
      .evaluateAll((els) =>
        els
          .map((a) => a.getAttribute("href")!)
          .filter((h) => h.startsWith("/") && !h.startsWith("//")),
      );
    links.forEach((h) => paths.add(h));
    await expect
      .poll(() =>
        page
          .locator("img:not(dialog img)")
          .evaluateAll((imgs) =>
            imgs.every(
              (img) =>
                (img as HTMLImageElement).complete &&
                (img as HTMLImageElement).naturalWidth > 0,
            ),
          ),
      )
      .toBeTruthy();
  }
  for (const path of paths)
    expect((await request.get(path)).ok(), path).toBeTruthy();
});
