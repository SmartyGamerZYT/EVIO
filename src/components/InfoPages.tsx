import React from 'react';

export function SiteFooter() {
  return (
    <footer className="info-footer mt-12 border-t border-[#D7D1C5] bg-[#F4F1EA] px-5 py-6 text-sm text-[#625F56]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
        <a href="/" className="flex items-center gap-2 font-semibold text-[#1C1917]">
          <img src="/icons/evio.svg" alt="" className="h-8 w-8 rounded-xl" /> EVIO
        </a>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <a href="/?page=about" className="hover:underline">About us</a>
          <a href="/?page=terms" className="hover:underline">Terms &amp; Conditions</a>
          <a href="/?page=privacy" className="hover:underline">Privacy Policy</a>
          <a href="/?page=contact" className="hover:underline">Contact us</a>
        </nav>
        <span className="text-xs">© {new Date().getFullYear()} EVIO. All rights reserved.</span>
      </div>
    </footer>
  );
}

export function InfoPage({ page }: { page: 'about' | 'contact' | 'terms' | 'privacy' }) {
  return (
    <div className="info-page flex min-h-screen flex-col bg-[#F4F1EA] text-[#1C1917]">
      <header className="border-b border-[#D7D1C5] px-5 py-4">
        <a href="/" className="mx-auto flex max-w-7xl items-center gap-2 font-semibold">
          <img src="/icons/evio.svg" alt="" className="h-10 w-10 rounded-xl" /> EVIO
        </a>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-12 sm:py-16">
        {page === 'about' && (
          <>
            <h1 className="text-4xl font-semibold tracking-tight">About us</h1>
            <p className="mt-5 max-w-xl leading-7">
              EVIO helps drivers find charging stations, plan journeys, and request charging slots.
              Hub operators can list chargers, manage bookings, and monitor station utilization.
            </p>
          </>
        )}

        {page === 'terms' && (
          <article className="space-y-5">
            <h1 className="text-4xl font-semibold tracking-tight">Terms &amp; Conditions</h1>
            <p className="text-sm text-[#625F56]">Last updated: December 2026</p>
            <section className="space-y-2">
              <h2 className="text-xl font-semibold">1. Platform Usage</h2>
              <p className="leading-7">
                EVIO connects EV drivers with charging hub operators and public charging stations. By creating an
                account, you agree to provide accurate registration details and comply with local electrical and
                parking safety regulations.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-xl font-semibold">2. Hub Listings &amp; Safety Compliance</h2>
              <p className="leading-7">
                Hub operators are responsible for maintaining certified earthing, circuit protection, and accurate
                pricing/availability. EVIO Supervisors reserve the right to pause or reject non-compliant listings.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-xl font-semibold">3. Slot Bookings &amp; Payments</h2>
              <p className="leading-7">
                Slot reservations are subject to hub approval (or auto-confirmation if enabled by the host). Wallet
                top-ups and manual payment verifications are reviewed by platform administrators before credit.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-xl font-semibold">4. Limitation of Liability</h2>
              <p className="leading-7">
                EVIO provides station discovery, booking coordination, and telemetry estimates on an &ldquo;as-is&rdquo;
                basis and is not liable for grid outages, third-party hardware faults, or unauthorized vehicle use.
              </p>
            </section>
          </article>
        )}

        {page === 'privacy' && (
          <article className="space-y-5">
            <h1 className="text-4xl font-semibold tracking-tight">Privacy Policy</h1>
            <p className="text-sm text-[#625F56]">Last updated: December 2026</p>
            <section className="space-y-2">
              <h2 className="text-xl font-semibold">1. Data We Collect</h2>
              <p className="leading-7">
                We store your account profile (name, email, phone, role), charger listings, slot bookings, and
                optional location coordinates used to find nearby chargers and plan routes.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-xl font-semibold">2. How We Use &amp; Protect Data</h2>
              <p className="leading-7">
                Authentication is secured via Neon Auth with encrypted sessions and hashed credentials. Exact
                private hub addresses are shared only with drivers who have a confirmed booking.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-xl font-semibold">3. Data Retention &amp; Contact</h2>
              <p className="leading-7">
                You may request account updates or deletion at any time by contacting{' '}
                <a className="font-semibold underline" href="mailto:Kshitijpawar33@gmail.com">
                  Kshitijpawar33@gmail.com
                </a>.
              </p>
            </section>
          </article>
        )}

        {page === 'contact' && (
          <>
            <h1 className="text-4xl font-semibold tracking-tight">Contact us</h1>
            <dl className="mt-6 space-y-4">
              <div>
                <dt className="text-sm">Phone</dt>
                <dd><a className="font-semibold underline" href="tel:+917304075759">+91 7304075759</a></dd>
              </div>
              <div>
                <dt className="text-sm">Email</dt>
                <dd><a className="font-semibold underline" href="mailto:Kshitijpawar33@gmail.com">Kshitijpawar33@gmail.com</a></dd>
              </div>
              <div>
                <dt className="text-sm">Instagram</dt>
                <dd aria-label="Instagram not provided">—</dd>
              </div>
            </dl>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
