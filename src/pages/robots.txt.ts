export function GET({ site }: { site: URL | undefined }) {
  return new Response(
    `User-agent: *\n${site ? "Allow: /" : "Disallow: /"}\n${site ? `Sitemap: ${new URL("sitemap.xml", site)}\n` : ""}`,
  );
}
