# EVIO

EVIO is a web application for discovering EV charging stations, planning journeys, requesting charging slots and managing charging hubs. It includes driver, hub operator and supervisor dashboards.

## Features

### Driver experience

- Find nearby public charging stations on a map or in a list. Search by location, adjust the radius and filter by connector and power.
- View station details, photos, pricing and connector information when available. Public station details come from Open Charge Map and the included station CSV. Nearby Mapillary imagery can provide street context.
- Save chargers and revisit recent searches.
- Request a charging slot at an EVIO hub, track booking status, and view the queue and estimated wait.
- Start and finish simulated charging sessions, view receipts and submit charger ratings and reviews.
- Plan journeys with multiple stops and reorder stops. Share trip plans through a link.
- Request battery delivery or a vehicle to vehicle energy transfer through the respective forms.
- Use the AI assistant for charging and journey questions.
- Edit the profile and profile picture, change language and switch between light and dark themes.

### Hub operators

- Create charger listings with photos, location, connector types, power, rates and opening hours.
- Review listing approval status, pause listings and manage chargers.
- Accept or decline booking requests and view a booking calendar.
- View hub analytics for energy and earnings estimates, booking status, busiest hours, average duration and charger utilization.
- Open the formatted hub report and use the print dialog to save it as a PDF.

### Supervisors

- Review charger listings and safety documents, approve or reject listings, and inspect individual chargers.
- Browse hub operators and open a selected hub's details.
- Review franchise applications and prepare quotations.
- Review manual payment requests and disputes.
- View booking status and network summary estimates from the records loaded in the dashboard.
- Open the selected hub's report and save it as a PDF through the browser print dialog.

### Additional workflows

- Priority subscriptions offer 1 month for ₹299, 3 months for ₹799 and 1 year for ₹3,299. Priority is intended to start after manual verification.
- Manual payment requests cover wallet top-ups, subscriptions, bookings and battery delivery. A supervisor reviews them before approval.
- Booking messages, notifications, battery delivery requests and V2V requests are represented in the application.
- Social previews use Open Graph metadata and the EVIO share banner. Preview availability depends on the deployed image URL and the receiving app's cache.

## Technology stack

| Area | Technology |
| --- | --- |
| Interface | React 18, TypeScript, Tailwind CSS, Lucide |
| Build | Vite |
| Maps | Leaflet, OpenStreetMap tiles, Open Charge Map, station CSV, Mapillary |
| Identity | Neon Auth with email and Google sign-in |
| Data | Neon Postgres, Neon serverless driver |
| API | Vercel functions in `api/` |
| Assistant | Gemini 2.5 Flash Lite with Groq Llama 3.1 8B Instant fallback |
| Reports | Printable HTML and browser PDF export |

## Run locally

Install Node.js and run the following commands from the project folder.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. The Vite development server serves the interface. Vercel functions require a compatible local function runtime or a Vercel deployment.

Build the production interface with the following commands.

```bash
npm run build
npm run preview
```

## Environment variables

Configure these in the local environment file and in Vercel Project Settings for the relevant deployment environments.

| Variable | Purpose |
| --- | --- |
| `VITE_NEON_AUTH_URL` | Neon Auth endpoint used by the browser |
| `DATABASE_URL` | Neon Postgres connection string |
| `NEON_AUTH_JWKS_URL` | Neon Auth token verification endpoint used by server functions |
| `EVIO_ADMIN_USER_IDS` | Comma separated Neon Auth user IDs used by the shared records API |
| `VITE_SITE_URL` | Public origin of the deployed website for social previews |
| `OCM_API_KEY` | Open Charge Map lookup |
| `MAPILLARY_ACCESS_TOKEN` | Nearby street imagery lookup |
| `GEMINI_API_KEY` | Primary AI provider |
| `GROQ_API_KEY` | AI fallback provider |

Values beginning with `VITE_` are included in the browser build. Keep connection strings and provider credentials in server environment variables. Never commit populated environment files.

## Deploy to Vercel

1. Import the repository as a Vercel project.
2. Use the Vite preset and `npm run build` as the build command. The output directory is `dist`.
3. Add the environment variables above and deploy.
4. Set `VITE_SITE_URL` to the public HTTPS origin and redeploy after changing it. The share metadata points to `/evio-share.svg`.
5. Configure the deployed origin and Google callback in Neon Auth and Google Cloud using the values shown by the providers.

## Data and operational limits

Neon Auth manages identities. The app uses Neon API routes for queue records and shared records. The shared records route currently uses an `evio_records` table with JSON records grouped by collection. Older per-user records may remain in `evio_user_state` and have not been automatically migrated.

The browser still retains preferences, recent searches, cached profiles and some application data. Shared record synchronization and cross-account workflows need further validation. The admin dashboard only sees data returned to its session.

Charging sessions, energy readings, utilization and earnings are estimates or simulations. No charger hardware or payment gateway is connected. Manual payment approval is a review workflow. PDF reports use the records available to the dashboard and the browser print dialog. Public station availability, prices and images should be confirmed with the operator.

## Project structure

- `src/components/` contains dashboard, authentication, map and feature views.
- `src/context/AppContext.tsx` coordinates application state and API calls.
- `src/services/` contains browser integrations.
- `src/types/` defines the data models.
- `src/utils/hubReport.ts` formats printable reports.
- `api/` contains Vercel functions.
- `data/charging_stations.csv` supplies additional public station information.
- `working-flow.md` describes the system and feature flows.
