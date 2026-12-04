// The site is static files; this Worker only adds email. Mail to
// hello@swtech.au (a Cloudflare Email Routing rule sends it here) is forwarded
// to each organiser. Every address must be a verified Email Routing
// destination; one that isn't yet is skipped so the others still get it.
const ORGANISERS = ["mike.cann@gmail.com", "keiran@gmail.com"];

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface IncomingEmail {
  forward(to: string): Promise<void>;
  setReject(reason: string): void;
}

export default {
  // Only reached for requests that match no static file, so the assets
  // binding returns the site's 404 page as before.
  fetch(request: Request, env: Env) {
    return env.ASSETS.fetch(request);
  },
  async email(message: IncomingEmail) {
    const results = await Promise.allSettled(
      ORGANISERS.map((to) => message.forward(to)),
    );
    if (results.every((result) => result.status === "rejected"))
      message.setReject("Could not deliver to any organiser");
  },
};
