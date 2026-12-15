import { test, expect } from "@playwright/test";

test("content never flashes visible before its entrance, including delayed scripts", async ({
  page,
}) => {
  await page.route("**/*.js", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });
  await page.addInitScript(() => {
    (window as any).entranceSamples = [];
    const sample = () => {
      const heading = document.querySelector("main h1");
      if (heading) {
        const style = getComputedStyle(heading);
        (window as any).entranceSamples.push(
          style.visibility === "hidden" ? 0 : Number(style.opacity),
        );
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  for (const route of [
    "/",
    "/what-to-expect/",
    "/photos/",
    "/join/",
    "/events/",
    "/code-of-conduct/",
  ]) {
    await page.goto(route);
    await expect
      .poll(() =>
        page
          .locator("main h1")
          .first()
          .evaluate((e) => Number(getComputedStyle(e).opacity)),
      )
      .toBe(1);
    const samples: number[] = await page.evaluate(
      () => (window as any).entranceSamples,
    );
    expect(samples.some((value) => value > 0 && value < 1)).toBe(true);
    // Opacity may only increase: visible -> hidden -> visible was the original bug.
    expect(
      samples.every((value, i) => i === 0 || value >= samples[i - 1] - 0.001),
    ).toBe(true);
    const footer = page.locator("footer");
    await footer.scrollIntoViewIfNeeded();
    await expect
      .poll(() => footer.evaluate((e) => Number(getComputedStyle(e).opacity)))
      .toBe(1);
  }
});

test("failed animation script releases the first-paint guard", async ({
  page,
}) => {
  await page.route("**/*.js", (route) => route.abort());
  await page.goto("/what-to-expect/");
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.locator("html")).not.toHaveClass(/motion-boot/);
});

test("reduced motion and no JavaScript leave content visible", async ({
  browser,
  baseURL,
}) => {
  for (const options of [
    { reducedMotion: "reduce" as const },
    { javaScriptEnabled: false },
  ]) {
    const page = await browser.newPage({ baseURL, ...options });
    await page.goto("/what-to-expect/");
    await expect(page.locator("main h1")).toBeVisible();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await page.close();
  }
});
