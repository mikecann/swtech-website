import { test, expect } from "@playwright/test";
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
  expect(calendar).toContain("DTSTART:20261208T093000Z");
  expect(calendar).toContain("DTEND:20261208T120000Z");
  expect(calendar).toContain("RRULE:FREQ=MONTHLY;BYDAY=2TU");
  expect(calendar).toContain("EXDATE:20261208T093000Z");
});
test("a cancelled meetup is marked and skipped as the next one", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-11-23T09:00:00+08:00") });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Tuesday 12 Jan." }),
  ).toBeVisible();
  await expect(page.locator("[data-cancelled-notice]")).toHaveText(
    "The December Mastermind is cancelled.",
  );
  await page.goto("/events/");
  await expect(page.locator("[data-meetup-title]").first()).toHaveText(
    "January Mastermind",
  );
  await expect(page.locator(".event-row.upcoming time")).toHaveText([
    "8 December 2026",
    "12 January 2027",
    "9 February 2027",
  ]);
  await expect(page.locator(".event-row.upcoming.cancelled time")).toHaveText(
    "8 December 2026",
  );
  await expect(
    page.locator(".event-row.upcoming .event-action [data-meetup-action-text]"),
  ).toHaveText(["Cancelled", "Sign up", "Sign up"]);

  // Once the cancelled date has passed, the notice and the row go away.
  await page.clock.setFixedTime(new Date("2026-12-08T20:01:00+08:00"));
  await page.reload();
  await expect(page.locator("[data-cancelled-notice]")).toBeHidden();
  await expect(page.locator(".event-row.upcoming time")).toHaveText([
    "12 January 2027",
    "9 February 2027",
    "9 March 2027",
  ]);
  await expect(page.locator(".event-row.cancelled")).toHaveCount(0);
});
test("next meetup rolls forward after the current one ends", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-10-14T00:00:00+08:00") });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Tuesday 10 Nov." }),
  ).toBeVisible();
  await page.goto("/events/");
  await expect(page.locator("[data-upcoming]").first()).toBeVisible();
  await expect(page.locator("[data-meetup-title]").first()).toHaveText(
    "November Mastermind",
  );
  await expect(page.locator(".event-row.upcoming time")).toHaveText([
    "10 November 2026",
    "8 December 2026",
    "12 January 2027",
  ]);
  await expect(
    page.locator(".event-row.upcoming .event-name p").first(),
  ).toHaveText("Kyst Boardroom, Busselton. 5:30 to 8pm AWST.");

  // A cached static page must advance all three dates, not repeat the next
  // meetup in every row. Masterminds finish around 8pm.
  await page.clock.setFixedTime(new Date("2026-11-10T20:01:00+08:00"));
  await page.reload();
  await expect(page.locator(".event-row.upcoming time")).toHaveText([
    "8 December 2026",
    "12 January 2027",
    "9 February 2027",
  ]);
  await expect(
    page.locator(".event-row.upcoming [data-meetup-title]"),
  ).toHaveText([
    "December Mastermind",
    "January Mastermind",
    "February Mastermind",
  ]);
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
