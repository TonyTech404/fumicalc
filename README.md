# FumiCalc

A phone app for structural fumigation measurements. The inspector measures each section of a home (eave, peak, length, width), and FumiCalc checks the numbers and adds up the total cubic feet. It works with no signal, and it can suggest starting measurements from property records, which the inspector confirms or replaces.

**Try it:** [fumigation.buildwithanthony.com](https://fumigation.buildwithanthony.com) (open it on a phone, or tap "Try a sample job")

**Walkthrough (1:42, narrated):** [watch the video](https://github.com/TonyTech404/fumicalc/releases/download/v1.0.0/fumicalc-walkthrough.mp4)

[![FumiCalc walkthrough video](docs/video-poster.jpg)](https://github.com/TonyTech404/fumicalc/releases/download/v1.0.0/fumicalc-walkthrough.mp4)

This is a demo. Addresses and property records are made up, and the aerial footprint is simulated. No login, and nothing leaves the device.

## Screenshots

| New inspection | Suggestions to confirm | Validation |
| --- | --- | --- |
| ![Home screen](docs/screenshots/01-home.png) | ![Suggested values waiting for confirmation](docs/screenshots/02b-confirm-suggestions.png) | ![Peak lower than eave is blocked](docs/screenshots/03-validation-error.png) |

| Property lookup | Aerial footprint (simulated) | Summary for the office |
| --- | --- | --- |
| ![Mock county record](docs/screenshots/02-lookup-suggested.png) | ![Simulated aerial footprint](docs/screenshots/07-aerial.png) | ![Finalized summary](docs/screenshots/05-summary.png) |

## What it does

- **Sections.** Add, rename, duplicate and remove sections ("Main house", "Garage", "Back addition"). Big number fields for thumbs. Each section shows its average height and volume as you type, and the total stays pinned at the bottom.
- **Math.** Average height = (eave + peak) / 2. Volume = average height × length × width. Total = sum of all sections.
- **Checks that stop bad jobs.** Hard errors: peak lower than eave, zero or negative values, heights outside 6–60 ft, length or width outside 5–300 ft. Soft warnings for numbers that are legal but unusual ("Peak is 3.1x the eave. Double-check?"). An inspection can't be finalized while anything is missing, wrong or unconfirmed.
- **Suggest, then confirm.** "Look up" fetches a (mock) property record and suggests starting measurements for the main section. Each suggested value is marked with its source and confidence, and stays unconfirmed until the inspector taps Confirm or types the real number.
- **Summary.** Sections table, total, who measured, timestamps, and which values were measured vs suggested. Copy as text or print.
- **History and offline.** Inspections save on the device as you type. After the first visit the whole app is cached, so it opens and works with no signal.

## Architecture

This is how I'd build the real app. The demo already follows it; the parts marked *next* aren't built yet.

```
 Phone (offline first)                          Server (next)
 ┌──────────────────────────────┐             ┌────────────────────────────┐
 │ UI (Next.js, shadcn/ui)      │             │ Sync API                   │
 │   │                          │   sync      │ Postgres: inspections,     │
 │ Calculation engine (pure TS) │ ──────────▶ │ sections, values + source, │
 │   │                          │ when online │ audit log                  │
 │ Local store (on device)      │             │                            │
 └──────────────────────────────┘             │ Property data API, aerial  │
                                              │ imagery + vision model     │
                                              │ Quote agent                │
                                              └────────────────────────────┘
```

1. **The calculation engine is a small pure module with unit tests, separate from the UI** ([lib/core](lib/core)). Calculation, validation, suggestions and the finalize rules are plain functions over plain JSON. The same code can run in the app, in an API, or as a tool an AI agent calls, so the number on the phone, the number in the office and the number in a quote always match.
2. **Offline first.** Inspections save on the device as the inspector types (localStorage here; IndexedDB once photos are stored). A service worker caches the whole app. *Next:* a sync step pushes inspections to a backend (Postgres) when there's signal. Each inspection has a client-made id and an `updatedAt`, so sync can be retried safely.
3. **Every value stores where it came from.** Each field records its source (`measured`, `property-data` or `ai-vision`), the original suggestion with its confidence and reason, and who confirmed it and when ([types.ts](lib/core/types.ts)). That gives an audit trail for every number on a job, and it lets us measure how good the suggestions are: the summary already counts how many were accepted as-is vs changed after measuring.
4. **AI never writes the final number on its own.** It suggests; a person confirms. A suggested value blocks finalizing until the inspector confirms it or types over it. Typing over it keeps the suggestion on record, which is the data needed to improve the model.
5. **Next steps**
   - A real property data API in place of the mock (same `PropertyRecord` shape).
   - Aerial imagery + a vision model to suggest footprint, and later roof pitch, for each section. These come in as `ai-vision` suggestions with a confidence, through the same confirm flow.
   - The sync API and an office dashboard.
   - An agent that drafts the fumigation quote from the finalized total, using the same engine as a tool.
   - Feet-and-inches input (12' 6"), photos per section, and multi-inspector jobs.

### Why this stack

Next.js (App Router) + TypeScript, Tailwind and shadcn/ui, exported as a static site. There's no server in the demo, so it's hosted for free on Cloudflare's edge and there's nothing to keep running. Tests run with Vitest; CI runs on GitHub Actions.

## Run it locally

Needs Node 20 or newer.

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # unit tests for calculation, validation, suggestions
npm run build        # static export in out/, plus the offline service worker
npm run preview      # serve the build the way Cloudflare does, on :8799
```

The offline cache only runs on the built app (`npm run preview`), not in `npm run dev`.

`scripts/screenshots.mjs` walks through the main flows on a phone-sized screen against `npm run preview` (lookup, confirm, validation, duplicate/remove, finalize, copy, aerial stub, and offline), checks each step, and regenerates the screenshots above. It uses your installed Google Chrome.

## Project layout

```
lib/core/          calculation engine: calc, validate, suggest, inspection ops, mock property data, tests
lib/store.ts       on-device storage
components/app/    screens and parts: home, inspection editor, section card, number field, summary
app/               routes: /, /inspection, /inspection/summary
scripts/           service worker generator, screenshot walkthrough
```
