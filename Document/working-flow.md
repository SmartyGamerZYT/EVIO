# EVIO Working Flow

## 1. System Overview

```mermaid
flowchart TD
  Visitor[Browser / Installed App] -->|Web| Landing[LandingPage]
  Visitor -->|Standalone PWA| Auth[AuthScreen]
  Landing --> Auth
  Auth -->|Email / OTP / Google| NeonAuth[Neon Auth]
  NeonAuth -->|JWT| ProfileAPI["/api/profile"]
  ProfileAPI --> DB[(Neon Postgres)]
  App[React App + AppContext] --> SharedAPI["/api/shared-state"]
  App --> QueueAPI["/api/queue"]
  App --> TelemetryAPI["/api/telemetry"]
  SharedAPI --> DB
  QueueAPI --> DB
  TelemetryAPI --> DB
  App --> StationsAPI["/api/stations"]
  StationsAPI --> Cache[(Redis / Memory Cache)]
  StationsAPI --> OCM[Open Charge Map]
  StationsAPI --> CSV[data/charging_stations.csv]
  App --> MapillaryAPI["/api/mapillary"]
  App --> AIAPI["/api/ai"]
  AIAPI --> Gemini[Gemini]
  AIAPI --> Groq[Groq Fallback]
```

---

## 2. Authentication, Role Persistence & Password Reset

1. **Web vs. Installed App:** On a normal browser visit, `App.tsx` shows `LandingPage`; when running in `display-mode: standalone`, it opens directly on `AuthScreen`.
2. **Sign Up:** Users select `EV Driver` or `Hub Host`, accept the **50 Terms & Conditions and Privacy Policy**, and register via email/OTP or Google OAuth.
3. **Database Profile (`evio_profiles`):** `AuthScreen` and `AppContext` call `/api/profile` with the Neon Auth JWT. On sign-in (including switching between email and Google with the same email), `/api/profile` preserves the stored `role` (`driver`, `hub`, or `supervisor`) so a Hub account never reverts to Driver on refresh.
4. **Forgot Password:** Users click **Forgot password?** on Sign In to receive a Neon Auth OTP code and set a new password.

---

## 3. Charger Discovery & Caching

1. `DriverView` debounces search queries (`250ms`), shows skeleton loaders while fetching, and paginates results (`12` stations per page).
2. `/api/stations` checks Upstash Redis (or in-memory TTL cache) first. On a cache miss, it queries Open Charge Map with an `8s` timeout and a 3-failure circuit breaker that falls back to `data/charging_stations.csv`.
3. `ChargerCard` lazy-loads WebP/station images (`loading="lazy"`) and `ChargerDetailModal` fetches nearby Mapillary imagery when a public station lacks photos.

---

## 4. Custom Slot Booking & Conflict Prevention

```mermaid
sequenceDiagram
  participant D as Driver
  participant UI as ChargerDetailModal
  participant Q as /api/queue
  participant DB as evio_queue
  D->>UI: Open EVIO Hub charger
  UI->>Q: GET /api/queue?chargerId=...
  Q-->>UI: Occupied slot timings (Booked by other / Your booking)
  D->>UI: Pick custom Date, Start Time & Duration
  UI->>UI: Live overlap check vs simultaneousSlots
  D->>UI: Click Request Slot Approval
  UI->>Q: POST /api/queue (with Idempotency-Key)
  Q->>DB: Server-side overlap check + INSERT
  Q-->>UI: 200 OK (or 409 Conflict if already booked)
```

---

## 5. Dual-Confirmed Charging Session (No Simulation)

1. **Booking Confirmed:** Hub Host accepts the request (or Auto-Accept confirms it immediately).
2. **Start Charging (Both Required):**
   - Driver arrives at the hub, enters current battery `%`, and clicks **Start Charging** (`MyBookingsView`).
   - Hub Owner enters the vehicle's battery `%` and clicks **Start Charging** (`HostDashboard`).
   - If only one party has clicked, EVIO displays a waiting message (`"Waiting for Hub Owner..."` / `"Waiting for EV Driver..."`).
   - Once **both** confirm, the session transitions to `active` in `evio_queue` with `startedAt` and `startBatteryPct`.
3. **End Session & Billing (Both Required):**
   - Driver (`ActiveSessionModal`) and Hub Owner (`HostDashboard`) each enter the ending battery `%` and click **End Session**.
   - When **both** confirm, EVIO computes elapsed time, energy delivered (`(endPct - startPct) / 100 * vehicleCapacityKwh`), and final price (`per-kwh`, `per-hour`, or `flat` + `10%` platform fee), marks the booking `completed`, and generates the receipt.

---

## 6. Smart Socket Pairing & 10-Second Live Telemetry

```mermaid
sequenceDiagram
  participant HW as Smart Socket Hardware
  participant API as /api/telemetry
  participant DB as socket table
  participant HUB as Hub Dashboard
  HW->>API: POST { socketKey, mode: "pairing" }
  API->>DB: Save socketKey in ready_to_pair
  HUB->>API: POST { action: "pair", socketKey }
  API->>DB: Check ready_to_pair == socketKey
  API->>DB: Clear ready_to_pair, set paired = true
  API-->>HUB: "Paired successfully" (or "Socket is not in pairing mode")
  loop Every 10 seconds
    HW->>API: POST { socketKey, voltage, ampere, powerKw, energyKwh, temperatureC }
    API->>DB: Upsert live readings + last_seen
    HUB->>API: GET /api/telemetry?socketKey=...
    API-->>HUB: Voltage, Ampere, Live Power, Energy, Temp & timestamp
  end
```

Hub Owners can also click **Pair device** in the top-right corner of the **Live Smart Socket Telemetry** card in `ChargerInspectionModal` to pair a replacement socket at any time.

---

## 7. Supervisor Operations & Manual Payments

- `GET /api/shared-state` returns all `evio_records` to Supervisors (`kshitijpawar33@gmail.com` or `EVIO_ADMIN_USER_IDS`), allowing them to approve/reject charger listings, pause/resume stations, quote franchise applications, resolve disputes, and approve/reject manual payment requests.
- Approving a wallet top-up or subscription calls `POST /api/profile` (`action: 'credit_payment'`) to credit the target user directly in Postgres.
