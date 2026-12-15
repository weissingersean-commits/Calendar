# CLAUDE.md — Homelight Project Context

## What This Is
Homelight is a free, self-hosted Skylight Calendar alternative. It's a single-page React app that runs on GitHub Pages as a PWA. Users install it on Android/iOS tablets as a family command center.

## Architecture
- **Single-file app**: Everything lives in `index.html` — React 18.3.1 and @babel/standalone 8.0.9 are pinned copies in `vendor/` (not a CDN), Babel compiles JSX in-browser
- **Screensaver photos**: self-hosted in `photos/{nature,art,space}/NN.jpg` with credits in `photos/index.json`; `PHOTO_SETS` in index.html must match the file counts
- **No build step**: No webpack, no npm, no node_modules. Just static files served by GitHub Pages
- **State management**: React useState + localStorage persistence (all keys prefixed `hl4_`)
- **Styling**: Inline styles with a theme context system (dark/light themes)
- **APIs used**:
  - Open-Meteo (weather forecast, no API key needed): `api.open-meteo.com/v1/forecast`
  - Open-Meteo Geocoding (city search): `geocoding-api.open-meteo.com/v1/search`
  - Nominatim (reverse geocoding for auto-detect): `nominatim.openstreetmap.org/reverse`
- **Calendar sync**: Parses iCal (.ics) feeds via custom inline parser. Supports Google Calendar and iCloud public URLs
- **PWA**: `manifest.json` enables "Add to Home Screen" on mobile

## File Structure
```
index.html      — The entire app (React + all components + styles)
manifest.json   — PWA manifest for installable app experience
README.md       — Setup guide and documentation
CLAUDE.md       — This file (project context for Claude Code)
```

## Key Features
- Multi-calendar sync (Google Calendar, iCloud, any iCal URL)
- Live weather with geolocation + manual city search
- Day/Week/Month calendar views with color-coded events
- Full event CRUD (add/edit/delete) with category system
- ICS export (download .ics to add events to phone)
- Tasks and grocery checklists
- Weekly meal planner
- Photo screensaver with upload support (base64 in localStorage)
- Dark/Light theme toggle
- Auto-screensaver timer for wall-mounted tablets

## Theme System
Two themes defined in `THEMES` object: `dark` and `light`. All components use `useT()` hook to access current theme. Colors are referenced as `t.accent`, `t.text`, `t.card`, etc.

## Category Colors
Defined in `CATS` object: personal (blue), work (yellow), health (green), social (purple), errand (red), family (pink). Synced calendar events use `feedColor` from the feed config.

## Persistence
`useP(key, default)` hook wraps useState + localStorage. All keys prefixed `hl4_`. Important keys:
- `hl4_events` — array of event objects
- `hl4_todos` — array of task objects
- `hl4_grocery` — array of grocery items
- `hl4_meals` — object keyed by day-of-week (0-6); the Meals tab shows it as a rolling 7 days starting today
- `hl4_mealPlan` — dinners from the ✨ weekly planner, keyed by date `{"YYYY-MM-DD": title}`; `applyMealPlan` moves each into `hl4_meals` once it is within the next 7 days
- `hl4_mealPlanPrefs` — planner settings `{nights, family, busy:[weekday numbers], newIdeas}`; `hl4_mealHistory` — last 6 planned weeks, used to avoid repeats
- `hl4_recipes` — the 📖 Cookbook: `{id,name,ingredients[],steps[],category,servings,totalTime,from,notes,source,fav,createdAt}` (older entries may only have `id,name,ingredients`). Filled by photo scan (Gemini vision), manual entry, or saving from the web recipe finder
- `hl4_choresOnCal` — which repeating chores show on the calendar grid: "off" | "weekly" (default) | "all"; a member filter chip always shows that member's chores. Per-device, not synced
- `hl4_showHolidays` — show the built-in US holidays (computed by `usHolidays(year)`, never stored). Per-device, not synced
- `hl4_voiceEngine` — per-device voice input method ("native" | "record"); device setting, not synced
- `hl4_feeds` — array of calendar feed configs
- `hl4_loc` — weather location {name, lat, lon}
- `hl4_theme` — "dark" or "light"
- `hl4_photos` — array of base64 image strings
- `hl4_ssDelay` — screensaver delay in minutes (0 = off)

## Event Object Shape
```js
{
  id: string,          // unique ID
  title: string,
  date: "YYYY-MM-DD",
  hour: number,        // 0-23
  minute: number,      // 0-59
  duration: number,    // hours (e.g. 1.5)
  category: string,    // "personal"|"work"|"health"|"social"|"errand"|"family"|"synced"
  location: string,    // optional
  synced: boolean,     // true = from iCal feed (read-only)
  feedId: string,      // which feed it came from (if synced)
  feedColor: string,   // hex color from feed config (if synced)
}
```

## Deployment
GitHub Pages from the `main` branch, root folder. Repo: `weissingersean-commits/Calendar`

The project is worked on from two machines: a work laptop (where it started) and a home desktop. Pull before starting work on either one so they don't drift apart. The desktop has the GitHub CLI (`gh`) logged in; check a deploy with `gh run list --limit 3`.

## Fonts
- Display/body: Outfit (Google Fonts)
- Monospace/clock: JetBrains Mono (Google Fonts)

## Important Notes
- App starts blank (no sample data) — users add their own content
- Synced events are read-only in the UI
- iCal sync auto-refreshes every 15 minutes
- Photos stored as base64 in localStorage (size-limited)
- Calendar feeds that block CORS (Google, iCloud) go through our own Cloudflare Worker `homelight-ical` (source: `workers/ical-proxy.js`, deployed manually via the Cloudflare dashboard). corsproxy.io no longer works for production sites (403).
- AI features (🎤 Ask voice assistant, meal-plan ingredients, recipe finder) call Gemini through our Cloudflare Worker `homelight-gemini` (`GEMINI_PROXY` in index.html; source: `workers/gemini-proxy.js`, deployed manually via the Cloudflare dashboard; key in worker secret `GEMINI_API_KEY`). It forwards the request body as-is, so Google Search grounding (`tools:[{google_search:{}}]`) works. Default model `gemini-2.5-flash-lite`; `gemini-2.5-flash` is retired. Ask Gemini to paraphrase recipe steps — verbatim requests get blocked with finishReason `RECITATION`.
- Data lives in localStorage; optional **Cloud Sync** (Settings) mirrors it to Cloudflare D1 via the `homelight-sync` worker (`workers/sync/`, deploy with `npx wrangler@4 login` then `npx wrangler@4 deploy` from that folder; on the work laptop, log out afterwards with `npx wrangler@4 logout`; on the home desktop staying logged in is fine). Families are identified by a secret code `HL-XXXX-XXXX-XXXX-XXXX` (only its hash is stored). Only keys in `SYNC_KEYS` sync; feed-synced events and feed status fields stay per-device. Daily snapshots are kept 30 days. Any new family-data `useP` key should be added to `SYNC_KEYS`.
- Bump `APP_VERSION` in index.html on each deploy (shown at the bottom of Settings next to the Force Update button) so we can tell which build a device is running
- `sw.js` only caches unpkg + Google Fonts + same-origin files; every other API is network-only by default, so new APIs need no SW changes
