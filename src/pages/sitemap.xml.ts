import events from "../data/events.json";
export function GET({ site }: { site: URL | undefined }) {
  const paths = [
    "",
    "events/",
    "events/2026-09-15/",
    "what-to-expect/",
    "photos/",
    "join/",
    "code-of-conduct/",
    ...events.map((e) => `events/${e.date}/`),
  ];
  const entries = site
    ? paths.map((p) => `<url><loc>${new URL(p, site)}</loc></url>`).join("")
    : "";
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`,
    { headers: { "Content-Type": "application/xml" } },
  );
}
