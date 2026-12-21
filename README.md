# EVIO — EV Charging Network

EVIO is a React + TypeScript web app prototype for discovering EV chargers, booking charging time, managing host listings, and exploring additional energy services. The interface uses Vite, Tailwind CSS, Leaflet, and OpenStreetMap.

## Features

### Driver discovery
- Map and list views, location lookup, radius selection, and station filters.
- Nearby public stations fetched from OpenStreetMap through Overpass (no API key or billing). Coverage and response time depend on community data and public service availability.
- Seed/demo charger data is also shown, so not every pin is a real public station.

### Booking and charging session prototype
- Charger detail, connector compatibility display, time/duration selection, estimated energy and price.
- Booking requests and host accept/decline controls.
- Active charging session screen with simulated energy, battery percentage, and cost updates.
- Wallet, payment methods, receipts, and session completion are simulations. No real payment gateway or charger hardware is connected.
- App data is stored in browser localStorage; it is not synchronized across accounts/devices and can be cleared by the user.

### Host dashboard
- Charger listing wizard, host dashboard, booking queue, status controls, and sample operational metrics.
- Listing and booking state currently lives in localStorage; there is no shared database persistence yet.

### Franchise program
- Package selection, site location pin, application submission, supervisor status/quotation controls.
- Applications and review state are local prototype data, not submitted to a backend service.

### Other prototype areas
- Battery delivery, V2V requests, messaging, disputes, admin/supervisor views, heatmap, trip prediction, and AI assistant UI.
- Most are client-side simulations; no live dispatch, payment, messaging transport, vehicle telemetry, or external operational system is connected.

### AI assistant
- Browser calls the Vercel `/api/ai` endpoint. The endpoint tries Gemini first and Groq as fallback.
- Set server-only `GEMINI_API_KEY` and `GROQ_API_KEY` in Vercel. Never prefix these with `VITE_`.
- The endpoint applies a 10-request-per-minute per-process IP limit. Serverless instances do not share this in-memory counter; use a shared rate limiter and authenticated request verification before public production launch.

### Authentication status
- Neon Auth Google OAuth is configured through `VITE_NEON_AUTH_URL` and a Google button is present.
- The prototype still has local/demo account code and profile/session state in localStorage. This is not a production-ready identity/data authorization model. Do not use demo credentials or rely on client-side roles to protect real data.

## Run locally

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env` and fill values. For Vercel import, `.env.vercel` currently lists `GEMINI_API_KEY`, `GROQ_API_KEY`, `VITE_NEON_AUTH_URL`, and `DATABASE_URL`. Keep that file private and out of Git. `DATABASE_URL` is not currently used by application code; database operations need server API routes and authorization before it should be used.

Build and preview:

```bash
npm run build
npm run preview
```

## Deploy to Vercel

Import the Git repository in Vercel. Use `npm run build`; Vite outputs static assets to `dist`. Vercel detects functions in `api/`. Configure the environment variables listed above for each deployment environment, then redeploy. Add the deployed origin to Neon Auth trusted domains and set Google OAuth origins/callback URLs to the exact values shown by Neon and Google.

## Security and production readiness

- Keep `.env`, `.env.vercel`, database config notes, and provider keys out of Git. Rotate any credentials previously committed or shared.
- AI provider keys are server-only. Add a durable shared rate limiter (for example Redis/Upstash) and require a verified Neon Auth JWT/session on `/api/ai` before opening the endpoint to the public.
- Replace local/demo email-password authentication and role selection with server-verified Neon Auth identities and server-enforced authorization.
- Move chargers, bookings, wallet ledger, franchise applications, and user profiles to Postgres through authenticated server routes. Never trust client-supplied prices, balances, user IDs, or roles.
- Add a payment provider, webhook verification, booking conflict checks/transactions, and charger hardware integration before accepting real bookings or payments.

## Tech stack

React 18, TypeScript, Vite, Tailwind CSS, Leaflet, Neon Auth client, Vercel serverless functions, Gemini, Groq, OpenStreetMap/Overpass, Open Charge Map, and Mapillary.

### Public charging station search

Nearby public station specifications combine Open Charge Map results with the supplied `data/charging_stations.csv` dataset. Records within 80 metres are merged when names agree; CSV fills missing OCM connector, power, or pricing fields. The dataset is deployed with the `api/stations.ts` function using `vercel.json`; replace the file to publish a newer export. Set `OCM_API_KEY` locally and in Vercel. OCM data may be incomplete or stale, and public stations do not represent live EVIO reservations.

When an OCM station has no photo, the details panel can show a Mapillary image located within 35 metres. Mapillary imagery is nearby street-level context and is not guaranteed to depict the charger. Set `MAPILLARY_ACCESS_TOKEN` locally and in Vercel as a server-only variable (do not use a `VITE_` prefix). The image links to its Mapillary page and displays attribution. Mapillary does not provide connector or power specifications.
### Social link preview

WhatsApp and other social apps can use the Open Graph tags in the built HTML and the banner at `public/evio-share.png`. Set `VITE_SITE_URL` in Vercel to your public origin, for example `https://your-project.vercel.app`, then redeploy. If unset, the build uses Vercel's production URL when available. Social apps may cache older previews.
