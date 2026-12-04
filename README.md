# Southwest Tech

The website for [Southwest Tech](https://swtech.au), free tech meetups in Busselton and the South West of Western Australia. It's South West Devs and Southwest Tech merged into one group, with two kinds of meetup:

- **Mastermind**: second Tuesday of the month, 5:30 to 8pm, Kyst Boardroom. Show and tell, bring a problem, report back next month.
- **Saturday Social**: a Saturday afternoon each month, usually from 2pm at Rocky Ridge. RSVPs on [Luma](https://luma.com/SouthwestTech).

Built with [Astro](https://astro.build) as a static site, hosted on Cloudflare Workers.

## Run locally

Needs Node.js 24 (pinned in `.node-version`).

```sh
npm ci
npm run dev
```

## Changing things

Edit, commit and push to `main`. Cloudflare builds and deploys every push to `main` within a minute or two.

- **Add a Saturday Social**: add an entry to `src/data/socials.json`. Only `date` is needed (it must be a Saturday); the rest default to 2pm to 5pm at Rocky Ridge, and the time shown on the site follows `start` and `end` unless you set `time`.

  ```json
  [
    {
      "date": "2027-01-16",
      "rsvp": "https://luma.com/your-event",
      "start": "14:00",
      "end": "17:00",
      "venue": "Rocky Ridge"
    }
  ]
  ```

  Set `"cancelled": true` to show it as called off. A typo (a bad date, a day that isn't a Saturday, an end before the start) fails the build with the entry named, so the live site stays as it was. Past entries drop off the upcoming list and the calendar download on their own. To keep one in the archive, add it to `src/data/events.json`, for example `{ "date": "2027-01-16", "title": "January Social", "venue": "Rocky Ridge", "evidence": "calendar", "series": "social", "rsvp": "https://luma.com/your-event" }`.
- **Masterminds** are worked out from the second-Tuesday rule in `src/data/schedule.ts`, so there's nothing to add. To call one off, add its date to `cancelledDates` in the same file.
- **Past meetups**: `src/data/events.json`. Photos are in `assets/events/` and wired up in `src/data/photos.ts`.
- **Pages**: `src/pages/`. The code of conduct is `src/pages/code-of-conduct.astro`.
- **Contact details**: the top of `src/data/site.ts`.
- **Styles**: `src/styles/site.css`.

## Tests

```sh
npm run build
npm run preview   # serves dist/ on http://localhost:8787
npm test          # in another terminal; first run: npx playwright install chromium
```

They check layouts at phone, tablet and desktop widths, accessibility, keyboard use, links, the 404 page and that upcoming dates roll forward.

## Social preview

`public/social-preview.png` is the image shown when the site is shared. To change it, edit `scripts/render-social-image.mjs` and run `node scripts/render-social-image.mjs`, then commit the PNG.

## Hosting

Cloudflare Workers Builds is connected to this repo: each push to `main` runs `npm run build` then `npx wrangler deploy`, which publishes `dist/` as static assets on the `swtech` Worker. `swtech.au` and `www.swtech.au` are custom domains in `wrangler.jsonc`. The domain is registered at VentraIP and uses Cloudflare nameservers.

## Email

hello@swtech.au uses Cloudflare Email Routing. A routing rule sends it to this Worker (`worker/index.ts`), which forwards each message to every address in `ORGANISERS`. To add someone, add their address there and add it under Email Routing > Destination addresses in Cloudflare; it only starts receiving once they click the confirm email Cloudflare sends them.
