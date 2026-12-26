# EVIO Design System, Layout & Motion Specification

## 1. Visual Philosophy & Color Tokens

EVIO uses a **three-tone warm editorial palette** in both light and dark modes, with high-contrast action controls and semantic status accents:

| Token | Light Mode (`data-theme="light"`) | Dark Mode (`data-theme="dark"`) | Usage |
| --- | --- | --- | --- |
| `--bg-canvas` | `#F4F1EA` | `#171815` | Page canvas & leaflet backdrop |
| `--surface-raised` | `#FAF8F3` | `#22231F` | Cards, panels, modals, drawers |
| `--ink-primary` | `#1C1917` | `#F4F1EA` | Primary headings, body text, KPI values |
| `--ink-muted` | `rgba(28, 25, 23, 0.65)` | `rgba(244, 241, 234, 0.68)` | Secondary labels, timestamps, metadata |
| `--border-subtle` | `rgba(28, 25, 23, 0.15)` | `rgba(244, 241, 234, 0.16)` | Card hairlines, dividers |
| `--accent-lime` | `#A3E635` | `#A3E635` | Active role chips, analytics bars, primary highlights |
| Landing Bg (`--landing-bg`) | `#EEEBE5` | `#22231F` | Editorial landing page surface |
| Landing Accent | `#658223` | `#A7C96B` | Italic serif hero emphasis (`Playfair Display`) |
| Focus Outline | `#0284C7` (`2px solid`, `2px` offset) | `#0284C7` | Global `:focus-visible` keyboard ring |

### Theme Override Rules (`src/index.css`)
- **Primary Dark Buttons (`bg-[#1C1917]`, `bg-[#0F172A]`):** Explicitly forced to `#1C1917` with `#F4F1EA` / `#FFFFFF` text in light mode, and `#F4F1EA` with `#1C1917` text in dark mode (so buttons like **Approve**, **Pair**, **Pair device**, and **Download PDF report** always stay high-contrast).
- **Accent Action Buttons (`bg-[#0284C7]`, `bg-[#16A34A]`):** Styled in `#1C1917` with `#F4F1EA` text in header/primary controls, or `#A3E635` with `#1C1917` text for active toggles and chart bars.
- **Semantic Badges:**
  - Public stations: `#7C3AED` (violet) with `#FFFFFF` text.
  - Errors / End Session / Reject: `#DC2626` / `#E11D48` with `#FFFFFF` text.
  - Live telemetry / Approved: `#DCFCE7` / `#16A34A`.

---

## 2. Typography

- **UI & Headings:** `Inter`, sans-serif (`clamp()` fluid scaling on landing hero `46px → 92px`, `letter-spacing: -0.075em`).
- **Editorial Serif Accent:** `Playfair Display`, Georgia, serif (italic hero emphasis and landing preview card title).
- **Telemetry, KPIs, Rates & IDs:** Monospace (`font-mono`) for kW, Voltage (V), Ampere (A), Energy (kWh), Temp (°C), currency values, booking IDs, and timestamps.

---

## 3. Website & App Layout Architecture

### A. Entry Routing (`src/App.tsx`)
- **Browser Visit:** Shows `LandingPage` first, transitioning to `AuthScreen` on **Sign in** or **Explore EVIO**.
- **Installed App (`display-mode: standalone` or iOS `navigator.standalone`):** Skips `LandingPage` and opens directly on `AuthScreen` (with `env(safe-area-inset-bottom)` padding).
- **Static Info Routes:** `/?page=about`, `/?page=terms` (50 Terms & Conditions), `/?page=privacy` (Privacy Policy), and `/?page=contact` render `InfoPage` with `SiteFooter`.

### B. Landing Page (`src/components/LandingPage.tsx`)
- **Sticky Header (`.landing-header`):** 3-column grid (`brand | nav links | ThemeToggle + Sign in button`). Collapses nav links into compact mobile header below `900px`.
- **Hero Grid (`.landing-hero`):** `1.03fr / 0.97fr` split on desktop; single-column stack below `900px`:
  - Left: Eyebrow status dot, headline, description, and CTA pair (**Explore EVIO** + **How it works**).
  - Right: Concentric `.landing-orbit` rings, `.landing-plan-card`, and two floating status cards (`.float-top`, `.float-bottom`).
- **Feature Grid (`.landing-features`):** 3-column card grid (`Find a charger`, `Plan your journey`, `Host a charger`) collapsing to 1 column on mobile.
- **Footer (`SiteFooter`):** Brand mark, links (`About us`, `Terms & Conditions`, `Privacy Policy`, `Contact us`), and copyright.

### C. Auth Screen (`src/components/Auth/AuthScreen.tsx`)
- Centered `.auth-card` (`max-w-md`) inside `.auth-page` with:
  - Theme toggle and optional `← Back to EVIO` link (hidden in standalone app mode).
  - Role selector on Sign Up (`EV Driver` / `Hub Host`).
  - Required **Terms & Conditions and Privacy Policy** checkbox on Sign Up (enforced for both email and Google OAuth).
  - **Forgot password?** link on Sign In (triggers Neon Auth OTP email reset flow).
  - Footer navigation links at the bottom of the screen.

### D. Dashboard Shell (`src/components/Navbar.tsx` + `src/App.tsx`)
- **Desktop Header (`.evio-dashboard-header`):** Sticky top bar with brand logo, role-specific navigation tabs (`Find Chargers`, `Journey Prediction`, `My Sessions` for Drivers; `Hub Stations & Telemetry` for Hub Hosts; `Supervisor Safety Operations` for Supervisors), and right-hand action pills (Theme toggle, Battery Delivery, V2V SOS, Franchise, AI Assistant, Wallet, Chat, Notifications, User menu).
- **Compact Laptop Breakpoint (`768px–1450px`):** Action pill text labels auto-hide leaving crisp icons so the header never wraps.
- **Mobile Navigation (`< 768px`):** Header collapses to a hamburger trigger (`.mobile-menu-trigger`) opening a slide-in drawer (`.mobile-menu-overlay` + `.mobile-menu-panel`).
- **Main Container:** `max-w-7xl mx-auto p-4 sm:p-6 lg:p-8`, followed by the global footer with `About us`, `Terms & Conditions`, `Privacy Policy`, and `Contact us`.

### E. Role Dashboards
- **Driver Discovery (`DriverView.tsx`):** Search bar (`250ms` debounce), recent search chips, saved-chargers toggle, filter bar, skeleton loaders (`4` cards in map view, `6` in list view), paginated station cards (`12` per page + **Load more stations**), and split `5/7` (or `4/8`) Leaflet map layout (re-ordered so the map appears first on mobile).
- **Hub Operator (`HostDashboard.tsx`):** Collapsible booking calendar, `Auto-Accept` toggle, 4 KPI cards, listed chargers grid, Hub Analytics (with **Download PDF report**, booking status bars, busiest hours bars, and per-charger table), incoming booking requests, live & ready sessions (with battery `%` input + **Start Charging** / **End Session**), battery swap orders, and chronological payout log.
- **Supervisor (`SupervisorDashboard.tsx`):** 8-tab operations console (`All Chargers Fleet`, `Safety Approvals`, `Hub Operators`, `Franchise Network`, `Grid Telemetry`, `Disputes`, `Audit Log`, `Payments for Review`) with search, inspection, approval/rejection, and wholesale quotation modals.

---

## 4. Button Design & States

- **Primary Action Button:** Rounded `xl` (`12px`), `font-semibold` / `font-mono font-bold`, high-contrast `#1C1917` fill with `#F4F1EA` text (dark `#F4F1EA` fill with `#1C1917` text in dark mode).
- **Secondary / Outline Button:** `1px solid var(--border-subtle)`, `bg-white` (or `var(--surface-raised)`), transitions border to `#0284C7` on hover.
- **Danger / End Session Button:** `#DC2626` fill, white text, `hover:bg-[#B91C1C]`.
- **Disabled State:** `disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed` or `disabled:opacity-60`.
- **Interactive Press Feedback:** Every button and `[role="button"]` scales to `0.98` on `:active` (`180ms ease`), and trailing arrow/icon SVGs nudge `+2px` on `:hover` (unless marked `.no-motion`).
- **Accessible Labels:** Icon-only buttons (`Messages`, `Notifications`, `Close`, `Send`, `Hide/Show password`, `Open menu`) include explicit `aria-label` attributes.

---

## 5. Modals & Drawers (React Portals)

All overlays render via `createPortal(..., document.body)` at `z-[9999]` with `bg-black/60 backdrop-blur-sm` and backdrop click-to-close so parent CSS transforms or sticky headers never clip or offset them:
- `ChargerInspectionModal` (live Smart Socket telemetry + **Pair device** + power graph + receipts)
- `ChargerDetailModal` (custom date/time slot picker + live conflict check + occupied slots list)
- `ActiveSessionModal` (dual-confirmed live session + ending battery `%` + **End Session**)
- `WalletModal` (real payment request history + top-up request form)
- `ChatDrawer` (right-aligned slide-over drawer)
- `Edit Profile` modal in `Navbar.tsx`

---

## 6. Animations & Transitions

All animations respect `@media (prefers-reduced-motion: reduce)` (collapsing durations to `0.01ms`):

| Class / Selector | Keyframe / Property | Timing & Easing | Purpose |
| --- | --- | --- | --- |
| `main > *` | `evio-page-enter` (`opacity: 0, translateY(10px)` → `1, 0`) | `380ms cubic-bezier(.2,.75,.25,1)` | Smooth page & tab entrance |
| `.booking-success` | `evio-page-enter` | `450ms cubic-bezier(.2,.75,.25,1)` | Booking confirmation reveal |
| `.receipt-mark` | `evio-mark-pop` (`scale(.65) rotate(-12deg)` → `1.08` → `1`) | `550ms cubic-bezier(.16,1,.3,1)` | Confirmation badge pop |
| `.receipt-mark-ring` | `evio-ring` (`scale(.78)` → `1.35`, `opacity: .8` → `0`) | `1100ms ease-out 180ms` | Outer confirmation pulse ring |
| `.landing-float` | `evio-float` (`translateY(0)` ↔ `translateY(-8px)`) | `5s ease-in-out infinite` (staggered `-2.5s`) | Subtle floating hero cards |
| `.chart-reveal` | `chart-reveal` (`clip-path: inset(0 100% 0 0)` → `0`) | `800ms ease-out` | Left-to-right chart reveal |
| `button, a, [role="button"]` | `color, background-color, border-color, transform, box-shadow` | `180ms ease` (`scale(.98)` on `:active`) | Tactile button feedback |
| `article, .rounded-card` | `border-color, box-shadow, transform` | `200ms ease` | Card hover elevation |
| `img[src="/icons/evio.svg"]` | `transform` (`rotate(-5deg) scale(1.04)` on hover) | `250ms ease` | Brand mark micro-interaction |
