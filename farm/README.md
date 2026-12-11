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
- Each pass is processed once on the server (about 1 second per farm) and kept, so it's quick after that. A daily job (`netlify/functions/ndvi-daily.mjs`) processes new passes.

## Where things are

| Path | What |
|---|---|
| `public/` | The web page (plain HTML, CSS and JS, with Leaflet in `public/vendor/`) |
| `lib/api.mjs` | All `/api/*` routes |
| `lib/records.mjs` | Fields, seasons, records, proposals, files |
| `lib/chat.mjs` | The chat: prompt, tools and Claude calls |
| `lib/auth.mjs` | Logins and sessions |
| `lib/store.mjs` | Storage: Netlify Blobs online, `.data/` folder locally |
| `data/fields.json` | Field boundaries and names, built by `scripts/build_fields.py` from the Ops export |
| `netlify/functions/api.mjs` | The Netlify function that serves `/api/*` |

Field ↔ Agworld name links confirmed by Angus are in `scripts/build_fields.py` (`CONFIRMED`). After a new Ops export, replace the source GeoJSON and run `python3 scripts/build_fields.py`.

## Running it locally

```sh
npm install
SETUP_CODE=pick-one ANTHROPIC_API_KEY=... node dev-server.mjs
# open http://localhost:8888 and use the setup code to create the first admin
```

## Putting it on Netlify (free plan)

1. Create a Netlify site from this repo with **base directory** `farm`.
2. In **Site configuration → Environment variables**, add `ANTHROPIC_API_KEY` (a Claude API key from console.anthropic.com, scope: Functions), then redeploy.
3. Open the site and create the admin login with the setup code Angus was given. Add staff logins from the ⋯ menu.

Optional: `SETUP_CODE` overrides the built-in setup code, and `SESSION_SECRET` overrides the login signing key that is otherwise generated once and kept in Blobs.

Data lives in Netlify Blobs (store `farm`): `users.json`, `seasons.json`, `records/<season>.json`, `proposals/`, `convos/` and `files/`.

## Costs

- **Netlify:** the free plan's 300 credits a month should cover this; each chat message uses a fraction of a credit of function time.
- **Claude API:** pay per use. A question costs a cent or two; reading a rec PDF a few cents. Not yet measured on real recs.
