# EVIO working flow

## System overview

```mermaid
flowchart TD
  Visitor[Browser] --> Landing[Landing page]
  Landing --> Auth[Neon Auth]
  Auth --> Google[Google sign-in]
  Auth --> App[React application]
  App --> Context[AppContext]
  Context --> State[Shared records API]
  Context --> Queue[Booking queue API]
  State --> DB[(Neon Postgres)]
  Queue --> DB
  App --> Map[Leaflet and OpenStreetMap tiles]
  Context --> Stations[Station API]
  Stations --> OCM[Open Charge Map]
  Stations --> CSV[Station CSV]
  App --> Images[Mapillary API]
  App --> AI[AI API]
  AI --> Gemini[Gemini]
  AI --> Groq[Groq fallback]
```

## Sign-in and profile

The landing page opens the sign-in or registration screen. Neon Auth handles email credentials and Google sign-in. Registration can display an email verification code form. After a session is returned, EVIO creates the local profile view and opens the appropriate dashboard.

```mermaid
sequenceDiagram
  participant U as User
  participant UI as Auth screen
  participant N as Neon Auth
  participant A as AppContext
  U->>UI: Sign in or register
  UI->>N: Submit credentials or Google sign-in
  N-->>UI: Session or verification result
  UI->>A: Set current profile
  A->>N: Obtain session token
  A->>A: Load application records
```

Profile edits and some preferences are cached in browser storage. Theme and recent searches also use browser storage. A full account profile persistence flow remains incomplete.

## Charger discovery

```mermaid
sequenceDiagram
  participant D as Driver
  participant UI as Discovery view
  participant S as Station API
  participant O as Open Charge Map
  participant M as Mapillary
  D->>UI: Search or update location
  UI->>S: Request nearby stations
  S->>O: Fetch nearby listings
  S->>S: Merge available CSV details
  S-->>UI: Station results
  UI->>M: Request nearby image when needed
  UI-->>D: Map, list and station details
```

Public station data can lack price, power, connector or image information. Nearby street imagery may show the surrounding area. Public availability and pricing require operator confirmation.

## Booking and charging

```mermaid
flowchart LR
  Driver[Driver selects hub charger] --> Request[Booking request]
  Request --> Queue[Queue API and Neon queue]
  Queue --> Host[Hub operator]
  Host --> Decision[Accept or decline]
  Decision --> Queue
  Queue --> Driver
  Driver --> Session[Simulated charging session]
  Session --> Receipt[Receipt and review]
  Session --> Records[Shared records sync]
```

The booking form calculates estimated energy and price. The queue is refreshed periodically. Session readings are simulated in the interface. Payment requests are reviewed manually. There is no connected payment gateway or charger hardware.

## Hub operations

```mermaid
flowchart TD
  Host[Hub dashboard] --> Listing[Listing wizard]
  Listing --> Review[Supervisor listing review]
  Review --> Status[Listing status]
  Host --> Queue[Booking requests]
  Host --> Calendar[Booking calendar]
  Host --> Analytics[Hub analytics]
  Analytics --> Report[Printable report]
  Report --> PDF[Browser Save as PDF]
```

Hub analytics filter bookings by the hub's charger IDs. Charts show booking status and busiest hours. The charger table summarizes sessions, estimated energy, earnings, duration and utilization. Utilization uses booked hours against a weekly capacity estimate.

## Supervisor operations

The supervisor dashboard provides charger inspection, listing approval, hub details, franchise review, payment review and dispute views. Selecting a hub shows its chargers and a report button. Reports use the bookings loaded in the dashboard. Network wide completeness depends on shared record synchronization.

## Additional services

```mermaid
flowchart LR
  UI[Driver or host UI] --> Forms[Service forms]
  Forms --> State[AppContext]
  State --> Battery[Battery delivery requests]
  State --> V2V[V2V requests]
  State --> Franchise[Franchise applications]
  State --> Chat[Booking messages]
  State --> Payments[Manual payment requests]
  State --> Sync[Shared records API]
  Sync --> DB[(Neon Postgres)]
```

Journey prediction supports multiple stops, reordering and share links. Subscription selection is associated with manual payment review. Battery delivery estimates depend on the selected hub and distance. V2V and delivery flows are application simulations without external dispatch integration.

## AI assistant

```mermaid
sequenceDiagram
  participant UI as Assistant drawer
  participant API as AI function
  participant G as Gemini
  participant Q as Groq
  UI->>API: Send prompt and context
  API->>G: Request response
  alt Primary fails
    API->>Q: Request fallback response
    Q-->>API: Response
  else Primary succeeds
    G-->>API: Response
  end
  API-->>UI: Display answer
```

## Persistence and deployment

The shared records API stores collections in the `evio_records` table. The booking queue uses `evio_queue`. An older API stores per-user snapshots in `evio_user_state`. Existing snapshots are not automatically migrated to shared records. The browser also retains some cached data and preferences.

Vercel serves the built Vite interface and functions in `api/`. The README lists the environment variables. Set the public site origin for social previews and redeploy when build-time values change.

## Known limits

Shared records and cross-account updates require end-to-end validation. Analytics and reports use available booking estimates and simulated session readings. Hardware metering, real payments and live dispatch remain future integrations. The report opens a print dialog for PDF export.
