# Whittaker Farm Records

A small site that replaces Agworld for keeping field records: a satellite map of the farms, records per field and season, draft spray recs that become actuals once sprayed, and a chat that answers questions and reads rec PDFs.

## What's in Stage 1

- **Map**: all 42 fields from the JD Ops Centre export (11 Dec 2026; Killowen F15 + Triangle combined into one), coloured by the crop planted that season. Wingfield and Killowen Aggregation buttons, a field search that knows Ops and Agworld names, and a 📍 button to show where you are.
- **Records per field and season**: plantings, fertiliser, sprays and notes, with PDFs or photos attached.
- **Draft → actual**: a spray rec is saved as a *draft* (yellow). **Mark sprayed** turns it into an actual with what the rig really did (date, area, rates, operator, rig, weather). The rec's planned numbers are kept alongside.
- **Chat**: ask questions about the records, or drop in a rec PDF or photo. The chat only *proposes*: it shows a card, and nothing is saved until someone taps **Save**.
- **Logins**: admins can do everything. Staff can view, add notes and save draft recs, but can't approve, edit or delete.

Not yet: automatic Gmail pickup (Stage 2), the John Deere connection (Stage 3), Agworld history import (waiting on the export), yield and ginning.

## On an iPhone

- Open the site in Safari, tap **Share → Add to Home Screen**. It then opens full-screen like an app.
- Bottom tabs: Map, Fields, Drafts, Ask / rec, More.
- Tap a field for its records; drag the sheet up for everything, down to peek or close.
- Map colours come from each season's **crop plan** (More → Crop plan): tick fields, type the crop, Apply. Colours can be changed under More → Crop colours. A planting record overrides the plan for that field.
- The black **arrow** button (bottom right) uses GPS to open the field you're standing in; the coloured square below it turns NDVI on and off.
- With no signal it shows the last copy the phone saw (marked "No signal"); saving waits until you're back in range.
- Photos of recs are shrunk on the phone before uploading.

## NDVI (crop health)

- Tap the **NDVI** square in the bottom-right corner of the map (same place as Agworld). Pick a date along the strip; ☀️ means clear over the farm, ☁️ shows how much cloud.
- Colours follow Satamap's vegetation index scale as shown in Agworld: white (bare) → yellow → orange → brown → bright green → dark green → blue → navy → magenta → purple → red → dark red (densest). Breaks were matched by eye to Agworld's 7 Dec 2026 image of Wingfield F4/F6/F8; Satamap's index isn't identical to NDVI, so expect close, not exact. **Contrast** stretches each field on its own so weak patches stand out.
- Tap a spot in a field for the NDVI right there. Each field's panel shows its average and a line through the season.
- Imagery: Sentinel-2 L2A (Collection 1) from the free AWS Registry of Open Data, 10 m pixels, a pass every few days. Cloud and shadow are masked using the satellite's own scene classification.
- Each pass is processed **once, on whichever phone or computer opens it first** (`public/ndvi-process.js`, about 1 second per farm), then saved on the server so everyone else gets it instantly. A brand-new season takes about 15 seconds to show its first image. This runs on the phone because Cloudflare's free plan allows only about 10 ms of server CPU per request.
- There's no daily background job any more: new passes are picked up the next time someone opens NDVI.

## Recs from Gmail (Stage 2)

- **More → 📧 Gmail rec pickup** (admin) makes a small Google Apps Script with a private pickup code. Paste it into script.google.com, run `setup` once, and approve Gmail access.
- Every 15 minutes it sends PDFs and photos from emails labelled **Farm recs** to `/api/inbox`, then labels them **Farm recs/sent**. A Gmail filter on the agronomist's address can add the label automatically.
- Emails wait under **Drafts → From email**. **Read & draft** sends the PDF to the chat, which proposes draft spray recs; nothing is saved until someone taps Save. An email only leaves the list once the chat has actually answered.
- Making a new script switches the old pickup code off. Only a hash of the code is stored.

## Backup

**More → 💾 Download backup** (admin) builds a ZIP on the phone or computer: every season, record, crop plan, chat proposal and setting as JSON, plus all rec PDFs and photos. Password hashes, the login signing key and NDVI images (which rebuild from the free satellite data) are left out.

## Where things are

| Path | What |
|---|---|
| `public/` | The web page (plain HTML, CSS and JS, with Leaflet in `public/vendor/`) |
| `lib/api.mjs` | All `/api/*` routes |
| `lib/records.mjs` | Fields, seasons, records, proposals, files |
| `lib/chat.mjs` | The chat: prompt, tools and Claude calls |
| `lib/auth.mjs` | Logins and sessions |
| `lib/store.mjs` | Storage: one key/value table in Cloudflare D1 |
| `lib/inbox.mjs` | Recs sent in by the Gmail pickup script |
| `lib/ndvi.mjs` | Satellite pass list and stored NDVI results |
| `public/ndvi-process.js` | NDVI processing (runs on the phone) |
| `public/vendor/ndvi-lib.js` | geotiff + proj4 bundle, rebuilt with `npm run build:ndvi-lib` |
| `data/fields.json` | Field boundaries and names, built by `scripts/build_fields.py` from the Ops export |
| `worker.mjs`, `wrangler.jsonc` | Cloudflare Worker entry and config |

Field ↔ Agworld name links confirmed by Angus are in `scripts/build_fields.py` (`CONFIRMED`). After a new Ops export, replace the source GeoJSON and run `python3 scripts/build_fields.py`.

## Running it locally

```sh
npm install
echo "ANTHROPIC_API_KEY=..." > .dev.vars   # optional, for the chat
npm run dev
# open http://127.0.0.1:8787 and use the setup code to create the first admin
```

This runs Cloudflare's own runtime locally with a local copy of the database in `.wrangler/`.

## Hosting: Cloudflare Workers (free plan)

Cloudflare deploys automatically from GitHub whenever code is pushed (Workers Builds). One-off setup in the Cloudflare dashboard:

1. **Workers & Pages → Create → Import a repository**, connect GitHub and pick this repo.
2. Project name `dongadrifta` (must match `name` in `wrangler.jsonc`), **root directory** `farm`, deploy command `npx wrangler deploy` (no build command).
3. Set the **production branch** to the branch that holds this code.
4. The first deploy creates the D1 database `whittaker-farm-records` by itself.
5. **Settings → Variables and secrets → Add → Secret:** `ANTHROPIC_API_KEY` (from console.anthropic.com). Secrets aren't stored in the repo and survive later deploys.
6. Open the `*.workers.dev` address it gives you and create the admin login with the setup code Angus was given.

Optional secrets: `SETUP_CODE` overrides the built-in setup code; `SESSION_SECRET` overrides the login signing key that is otherwise generated once and kept in the database.

Data lives in D1, table `kv`: `users.json`, `seasons.json`, `records/<season>.json`, `proposals/`, `convos/`, `files/`, `cropplan/`, `ndvi/`. Files over 1 MB are stored in parts (`key#001`, …).

Passwords: the browser stretches them with PBKDF2 (210,000 rounds) and sends only the result; the server keeps a salted hash of that. Logins made on the old Netlify site don't carry over.

## Costs

- **Cloudflare:** free plan. 100,000 API requests a day, 500 MB of database, deploys don't cost anything. Static files (the page itself, map code) don't count towards the request limit.
- **Claude API:** pay per use. A question costs a cent or two; reading a rec PDF a few cents. Not yet measured on real recs.
