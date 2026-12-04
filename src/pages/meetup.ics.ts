import { calendar, site } from "../data/site";

export function GET() {
  return new Response(calendar(new Date(), site.luma), {
    headers: { "Content-Type": "text/calendar; charset=utf-8" },
  });
}
