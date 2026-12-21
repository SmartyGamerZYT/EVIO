# EVIO website working flow

## System map

```mermaid
flowchart TD
  Visitor[Visitor opens EVIO in browser] --> Web[React + Vite UI]
  Web --> Auth{Sign-in path}
  Auth -->|Google button| NeonAuth[Neon Auth managed service]
  NeonAuth --> Google[Google OAuth]
  Google --> NeonAuth
  NeonAuth --> Profile[Client maps session to driver profile]
  Auth -->|Demo email/password| Demo[Local demo-account logic]
  Profile --> AppState[AppContext client state]
  Demo --> AppState
  AppState --> Storage[(Browser localStorage)]
  Web --> Map[Leaflet map + OpenStreetMap tiles]
  Map --> Overpass[Public Overpass API]
  Overpass --> Map
  Web --> AIUI[AI assistant drawer]
  AIUI --> AIFunction[Vercel /api/ai]
  AIFunction --> Gemini[Gemini primary]
  AIFunction --> Groq[Groq fallback]
  AppState --> Booking[Booking and session simulation]
  Booking --> Storage
  AppState --> Franchise[Franchise applications and supervisor review]
  Franchise --> Storage
  AppState --> Extras[Wallet, chat, V2V, battery delivery, disputes]
  Extras --> Storage
  DB[(Neon Postgres)] -. DATABASE_URL configured but no app query routes yet .- AIFunction
```

## Driver discovery and booking

```mermaid
sequenceDiagram
  participant D as Driver UI
  participant C as AppContext
  participant O as Overpass API
  participant L as localStorage
  D->>C: request location / update search center
  C->>O: nearby charging_station query
  O-->>C: OSM nodes, ways, relations and tags
  C->>C: map station tags to charger cards
  C-->>D: merge public results with seed/local chargers
  D->>C: create booking with selected time, duration and payment method
  C->>C: calculate displayed estimate and simulated wallet adjustment
  C->>L: save booking and client state
  C-->>D: show requested/confirmed booking
  Note over C,L: There is no server-side reservation lock, real payment, or hardware session.
```

## Host and franchise

```mermaid
flowchart LR
  Host[Host opens listing wizard] --> Listing[Create charger listing in app state]
  Listing --> Local[(localStorage)]
  DriverReq[Driver booking request] --> Local
  Local --> HostQueue[Host dashboard reads local request]
  HostQueue --> Accept[Accept / decline in client state]
  Accept --> Local
  Applicant[Franchise applicant fills package and site form] --> Submit[Submit application]
  Submit --> Local
  Local --> Review[Supervisor screen reads local applications]
  Review --> Quote[Update status or add quote]
  Quote --> Local
```

## AI request

```mermaid
sequenceDiagram
  participant UI as Assistant drawer
  participant API as Vercel /api/ai
  participant G as Gemini
  participant Q as Groq
  UI->>API: POST prompt and current UI context
  API->>API: validate method, request size, prompt, basic IP rate limit
  API->>G: generateContent (server-only GEMINI_API_KEY)
  alt Gemini responds
    G-->>API: answer
  else Gemini error or quota exhausted
    API->>Q: chat completion (server-only GROQ_API_KEY)
    Q-->>API: fallback answer
  end
  API-->>UI: answer or service error
```

## Current boundaries

- Neon Auth handles the Google identity flow, but local/demo auth code and browser-stored user state remain in the app.
- Neon Postgres connection string is configured for future server routes; current app data does not query it.
- In-memory API throttling is per function instance, not globally shared. Authentication and a shared limiter are still needed for robust AI endpoint protection.
- Booking, payment, franchise review, messaging, V2V, and session telemetry are prototype workflows stored in the browser.
