import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

// A committed image keeps link previews available without JavaScript or a runtime.
// Regenerate from the real event photos with: node scripts/render-social-image.mjs
const data = async (path, type) =>
  `data:${type};base64,${(await readFile(new URL("../" + path, import.meta.url))).toString("base64")}`;
const serif = await data(
  "node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2",
  "font/woff2",
);
const sans = await data(
  "node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  "font/woff2",
);
const hand = await data(
  "node_modules/@fontsource/caveat/files/caveat-latin-600-normal.woff2",
  "font/woff2",
);
const july = await data("assets/events/2026-07-14.jpg", "image/jpeg");
const rocky = await data("assets/events/2025-07-08.jpg", "image/jpeg");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  await page.setContent(`<!doctype html><html><head><style>
  @font-face{font-family:Fraunces;src:url('${serif}');font-weight:100 900}
  @font-face{font-family:DM;src:url('${sans}');font-weight:100 900}
  @font-face{font-family:Caveat;src:url('${hand}');font-weight:600}
  *{box-sizing:border-box}body{margin:0;background:#1b1714;color:#f5ede0;font-family:DM;width:1200px;height:630px;overflow:hidden}
  .copy{position:absolute;left:60px;top:78px;width:545px}h1{font-family:Fraunces;font-variation-settings:'opsz' 144;font-size:94px;font-weight:650;letter-spacing:-5px;line-height:.98;margin:0 0 34px}
  p{font-size:27px;line-height:1.45;margin:0;color:#d8cfc3;width:480px}.welcome{color:#e8a33d;font-size:25px;margin-top:28px}
  .url{position:absolute;bottom:38px;left:60px;font-size:20px;color:#b7aa9b}
  figure{position:absolute;margin:0;background:#f5ede0;padding:13px 13px 0;box-shadow:0 18px 35px #0007;width:420px;right:58px;top:44px;transform:rotate(5deg)}
  img{display:block;width:394px;height:265px;object-fit:cover}figcaption{font-size:17px;color:#1b1714;padding:12px 0 15px}
  .back{width:355px;top:340px;right:100px;transform:rotate(-8deg);z-index:-0}.back img{width:329px;height:190px}
  .front{z-index:1}.note{position:absolute;left:570px;top:380px;color:#e8a33d;font:600 30px Caveat;transform:rotate(-7deg)}svg{display:block;width:140px;height:70px;margin-left:50px}
  </style></head><body>
  <div class="copy"><h1>Southwest<br>Tech</h1><p>Tuesday evening Masterminds.<br>Saturday afternoon Socials.<br>Tech people, together.</p><p class="welcome">Free meetups in Busselton.</p></div>
  <figure class="back"><img src="${rocky}"><figcaption>Rocky Ridge Busselton</figcaption></figure>
  <figure class="front"><img src="${july}"><figcaption>Kyst Busselton</figcaption></figure>
  <div class="note">come along!<svg viewBox="0 0 140 70" fill="none" stroke="#e8a33d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10C42 70 81 52 65 34C51 16 50 56 126 48M114 39L128 48L117 59"/></svg></div>
  <div class="url">swtech.au</div>
  </body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page
    .locator("img")
    .evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
  const facebookCover = process.argv.includes("--facebook-cover");
  if (facebookCover) {
    // Facebook crops the top and bottom on desktop. Keep key content in the centre.
    await page.addStyleTag({
      content: `
      .copy { top: 122px; left: 80px; }
      h1 { font-size: 76px; margin-bottom: 22px; }
      p { font-size: 22px; line-height: 1.35; }
      .welcome { font-size: 21px; margin-top: 20px; }
      .url { bottom: 108px; left: 80px; }
      figure.front { top: 112px; right: 75px; transform: rotate(5deg) scale(.72); transform-origin: top right; }
      figure.back { top: 310px; right: 140px; transform: rotate(-8deg) scale(.72); transform-origin: top right; }
      .note { left: 565px; top: 345px; font-size: 27px; }
    `,
    });
  }
  await page.screenshot({
    path: new URL(
      facebookCover
        ? "../designs/current/facebook-cover.png"
        : "../public/social-preview.png",
      import.meta.url,
    ).pathname,
  });
} finally {
  await browser.close();
}
