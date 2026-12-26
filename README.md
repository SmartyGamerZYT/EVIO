# EVIO

EVIO is a full-stack EV charging marketplace and hub-management web & progressive app built with React, TypeScript, Tailwind CSS, Vercel Serverless Functions, Neon Auth, and Neon Postgres. It provides role-based dashboards for **EV Drivers**, **Hub Operators**, and **Supervisors**.

## Features

### Driver Experience
- **Charger Discovery & Map:** Interactive Leaflet map + paginated list view (`12` per page with skeleton loaders) combining EVIO community hubs, Open Charge Map stations, CSV fallback data, and Mapillary street-level imagery.
- **Debounced Search & Filters:** `250ms` debounced search, radius slider (`1–50 km`), connector/power filters, saved chargers, and recent searches.
- **Custom Slot Booking & Conflict Detection:** Pick any custom date, start time, and duration (or quick presets). Live availability check against Postgres `evio_queue` prevents double-booking per bay (`409 Conflict` server-side + **"Slot timings not available"** list below the booking button).
- **Dual-Confirmed Charging Sessions:** No simulated timers — charging starts only when **both** the Driver and Hub Owner click **Start Charging** and enter the current battery `%`. Sessions end only when **both** click **End Session** and enter the ending battery `%`, calculating kWh and final price from actual elapsed time, `%` gained, vehicle capacity, and tariff.
- **Journey Planner, Battery Delivery & V2V SOS:** Multi-stop route planning with shareable links, doorstep swappable battery delivery, and peer-to-peer V2V reverse charging requests.
- **AI Assistant & Messaging:** Built-in charging/route AI assistant (Gemini with Groq fallback) and direct host-driver chat drawer.

### Hub Operators
- **7-Step Charger Listing Wizard:** Clean, un-prefilled form with interactive Leaflet pin placement, WebP photo compression, pricing, availability, and **Smart Socket Key (SC Key)** pairing.
- **Smart Socket Pairing & Live Telemetry:** Hardware puts its key into `ready_to_pair` in the Postgres `socket` table; clicking **Pair** validates and binds the socket. Clicking any charger opens **Live Smart Socket Telemetry** polling `/api/telemetry` every `10s` for real Voltage (V), Ampere (A), Power (kW), Energy (kWh), Temp (°C), and last-received timestamp, plus a **Pair device** button to swap sockets.
- **Booking & Session Management:** Accept/decline requests, toggle Auto-Accept, view booking calendar, confirm Start/End charging with battery `%`, view Hub Analytics, and export printable PDF reports.

### Supervisors
- **Fleet & Safety Authority:** Inspect any charger, approve/reject pending listings, pause/resume stations, browse Hub Operators, review Franchise applications & issue wholesale quotations, resolve disputes, and verify manual payment requests (automatically crediting target user wallets/subscriptions in Postgres).

### Compliance & Auth
- **Persistent Role & Profile (`evio_profiles`):** Email/password and Google OAuth via Neon Auth with database-backed roles (`driver`, `hub`, `supervisor`), Forgot Password OTP reset, and required **Terms & Conditions** (50 terms) + **Privacy Policy** acceptance on registration.
- **Standalone App Mode:** Installed PWA launches directly on Sign In / Sign Up (`AuthScreen`), skipping the marketing landing page.

---

## Technology Stack

| Area | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Tailwind CSS, Lucide Icons |
| Build & Tests | Vite 6, `tsc`, Node.js built-in test runner (`node --test`) |
| Maps & Imagery | Leaflet, OpenStreetMap, Open Charge Map, `data/charging_stations.csv`, Mapillary |
| Auth | Neon Auth (Email/Password, Email OTP, Google OAuth, JWKS JWT verification) |
| Database | Neon Postgres (`evio_profiles`, `evio_records`, `evio_queue`, `evio_idempotency`, `socket`) |
| Backend API | Vercel Serverless Functions in `api/` |
| Caching & Reliability | Upstash Redis REST (with in-memory TTL fallback), circuit breaker, rate limits, `Idempotency-Key`, structured JSON logs |
| AI Assistant | Gemini (`gemini-flash-lite-latest` / `gemini-3.1-flash-lite-preview`) with Groq (`qwen/qwen3.8-27b`) fallback |

---

## Folder Structure

```text
EVIO/
├── frontend/                # React + TypeScript + Vite frontend
│   ├── index.html
│   ├── public/              # Static icons, manifest, share assets
│   └── src/
│       ├── components/      # Auth, Driver, Host, Supervisor, Map, Common, InfoPages
│       ├── context/         # AppContext.tsx (auth, cloud sync, bookings, sessions)
│       ├── services/        # neonAuth.ts, aiService.ts, openChargeMapService.ts
│       ├── types/           # TypeScript domain models
│       └── utils/           # imageUtils.ts (WebP), slotUtils.ts, hubReport.ts
├── backend/                 # Serverless backend handlers
│   ├── ai.ts                # Authenticated AI assistant (Gemini + Groq fallback)
│   ├── mapillary.ts         # Nearby street-level imagery lookup
│   ├── profile.ts           # User profile, role persistence & admin payment credits
│   ├── queue.ts             # Booking queue, overlap checks, dual-confirm & idempotency
│   ├── shared-state.ts      # Batched UNNEST Postgres sync & RBAC records API
│   ├── stations.ts          # OCM + CSV station lookup with Redis cache & circuit breaker
│   └── telemetry.ts         # Smart Socket pairing (`ready_to_pair`) & live telemetry
├── api/                     # Vercel serverless entrypoints re-exporting backend/
├── Document/                # Project documentation (PRD, workflow, design spec)
├── data/                    # charging_stations.csv dataset
├── scripts/                 # Utility scripts
└── tests/                   # Integration tests (`tests/evio.test.mjs`)
```

---

## Run Locally & Test

```bash
npm install
npm test        # Runs integration tests (slot overlap + API auth guards)
npm run build   # Runs TypeScript check (tsc) + Vite production build
npm run dev     # Starts Vite dev server on port 3000
```

## Environment Variables

Configure in `.env` (local) and Vercel Project Settings:

| Variable | Purpose |
| --- | --- |
| `VITE_NEON_AUTH_URL` | Neon Auth browser endpoint |
| `VITE_SITE_URL` | Deployed HTTPS origin for social metadata |
| `DATABASE_URL` | Neon Postgres connection string |
| `NEON_AUTH_JWKS_URL` | Neon Auth JWKS URL for server JWT verification |
| `EVIO_ADMIN_USER_IDS` | Optional comma-separated supervisor user IDs |
| `OCM_API_KEY` | Open Charge Map API key |
| `MAPILLARY_ACCESS_TOKEN` | Mapillary street imagery token |
| `GEMINI_API_KEY` | Primary AI provider key |
| `GROQ_API_KEY` | Fallback AI provider key |
| `UPSTASH_REDIS_REST_URL` | Optional Upstash Redis REST URL for `/api/stations` caching |
| `UPSTASH_REDIS_REST_TOKEN` | Optional Upstash Redis REST token |
