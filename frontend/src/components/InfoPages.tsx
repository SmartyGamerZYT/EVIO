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
            <p className="text-sm text-[#625F56]">Last updated: December 2026 · EVIO EV Charging Network</p>
            <p className="leading-7 text-sm text-[#625F56]">
              By registering, accessing, or using the EVIO platform as an EV Driver, Hub Host, or Supervisor,
              you agree to be bound by the following 50 Terms &amp; Conditions.
            </p>
            <ol className="list-decimal pl-5 space-y-2.5 text-sm leading-6">
              <li><strong>Acceptance of Terms:</strong> Accessing or creating an account on EVIO constitutes full acceptance of these Terms &amp; Conditions.</li>
              <li><strong>Eligibility:</strong> Users must be at least 18 years old and legally authorized to operate an electric vehicle or manage a charging premises.</li>
              <li><strong>Accurate Registration:</strong> You agree to provide accurate name, email, phone, and vehicle or hub details during sign-up and keep them updated.</li>
              <li><strong>Role Assignment:</strong> Accounts are permanently bound to their registered role (EV Driver or Hub Host) unless promoted by an authorized Supervisor.</li>
              <li><strong>Supervisor Access:</strong> Administrative and grid-safety Supervisor privileges are restricted strictly to approved owner/admin accounts.</li>
              <li><strong>Account Security:</strong> You are responsible for safeguarding your login credentials, Google OAuth session, and OTP verification codes.</li>
              <li><strong>Single Identity Integrity:</strong> Creating duplicate accounts to manipulate booking queues, ratings, or payment reviews is prohibited.</li>
              <li><strong>Account Suspension:</strong> EVIO may suspend or terminate accounts that violate safety rules, submit fraudulent payments, or abuse the platform.</li>
              <li><strong>Hub Listing Accuracy:</strong> Hub Hosts must accurately list charger power output (kW), connector types, cable length, and pricing rates.</li>
              <li><strong>Electrical Safety Compliance:</strong> Hub Hosts warrant that all listed chargers have certified earthing (&lt; 5 Ohms), surge protection, and valid RCD/MCB breakers.</li>
              <li><strong>Safety Certificates:</strong> Hosts must upload valid inspection/earthing documentation; Supervisors may reject or pause unverified stations.</li>
              <li><strong>Smart Socket Hardware Key (SC Key):</strong> Where a Smart Socket Key is linked, Hosts must ensure only genuine hardware telemetry is pushed to `/api/telemetry`.</li>
              <li><strong>No Telemetry Spoofing:</strong> Sending falsified voltage, ampere, or energy readings to inflate billing or station status is strictly forbidden.</li>
              <li><strong>Private Address Privacy:</strong> Exact gate PINs, parking bay notes, and private addresses are revealed only after a booking is confirmed.</li>
              <li><strong>Public Station Data:</strong> Third-party public stations displayed via Open Charge Map or CSV datasets are walk-in only and not operated by EVIO.</li>
              <li><strong>Maintenance &amp; Vacation Mode:</strong> Hub Hosts must toggle their station to paused/offline whenever a charger is under maintenance or unavailable.</li>
              <li><strong>Advance Slot Booking:</strong> Drivers may reserve available custom date/time slots up to the charger&apos;s simultaneous bay limit.</li>
              <li><strong>No Double Booking:</strong> Once a slot is requested, confirmed, or active, overlapping bookings for the same bay are blocked for other drivers.</li>
              <li><strong>Host Approval &amp; Auto-Pilot:</strong> Bookings require Hub Host acceptance unless the Host has explicitly enabled Auto-Accept mode.</li>
              <li><strong>Queue Priority:</strong> Priority membership applies only to active, verified subscriptions and does not override already-confirmed slots.</li>
              <li><strong>Physical Arrival Requirement:</strong> Drivers must arrive at the station within their booked window before initiating a charging session.</li>
              <li><strong>Dual-Confirmation Start:</strong> A charging session starts only when both the EV Driver and the Hub Host click &ldquo;Start Charging&rdquo; and record the starting battery percentage (%).</li>
              <li><strong>Single-Party Start Wait:</strong> If only one party clicks &ldquo;Start Charging,&rdquo; the session remains pending until the other party confirms.</li>
              <li><strong>Dual-Confirmation End:</strong> A charging session ends only when both the EV Driver and the Hub Host click &ldquo;End Session&rdquo; and enter the ending battery percentage (%).</li>
              <li><strong>Battery Percentage Honesty:</strong> Both Driver and Hub Host agree to enter truthful, vehicle-displayed battery state-of-charge (%) readings at start and end.</li>
              <li><strong>Dynamic Session Calculation:</strong> Final energy (kWh) and payable amount are computed from actual elapsed time, battery percentage gained, vehicle battery capacity, and the station&apos;s tariff.</li>
              <li><strong>Tariff Transparency:</strong> All applicable per-kWh, per-hour, or flat rates are displayed prior to booking confirmation.</li>
              <li><strong>Platform Service Fee:</strong> EVIO charges a transparent 10% network platform fee on the energy/session subtotal.</li>
              <li><strong>Wallet Top-Ups:</strong> Wallet top-ups and subscription upgrades are submitted as manual payment requests and credited only after Supervisor verification.</li>
              <li><strong>Booking Payment Status:</strong> Manual payment requests remain &ldquo;pending&rdquo; until verified or rejected by a platform Supervisor.</li>
              <li><strong>Wallet Balance Check:</strong> Bookings paid via EVIO Wallet require sufficient verified wallet balance at the time of request.</li>
              <li><strong>Host Declines &amp; Refunds:</strong> If a Hub Host declines a wallet-paid booking request, the reserved amount is refunded to the Driver&apos;s EVIO Wallet.</li>
              <li><strong>Completed Session Invoices:</strong> Upon dual-confirmed session completion, a digital receipt/invoice is generated and stored in the database.</li>
              <li><strong>Tax &amp; Compliance:</strong> Hub Hosts are solely responsible for reporting and paying applicable local taxes on their charging payouts.</li>
              <li><strong>Swappable Battery Delivery:</strong> Emergency battery swap deliveries are subject to hub stock availability, rider dispatch, and accurate GPS coordinates.</li>
              <li><strong>V2V Reverse Charging SOS:</strong> Peer-to-peer V2V rescue requests are voluntary; both stranded and donor drivers assume responsibility for compatible bidirectional cables.</li>
              <li><strong>Franchise Applications:</strong> Franchise inquiries and wholesale hardware quotations are non-binding until a formal commercial agreement is executed.</li>
              <li><strong>In-App Chat Conduct:</strong> Messaging between Drivers and Hosts must remain respectful and strictly related to charging access and coordination.</li>
              <li><strong>Dispute Reporting:</strong> Drivers and Hosts may file disputes for billing, connector faults, or access issues for Supervisor review.</li>
              <li><strong>Supervisor Decisions:</strong> Supervisor determinations on safety compliance, payment verification, and dispute resolution are final within the platform.</li>
              <li><strong>Vehicle Compatibility:</strong> Drivers are responsible for verifying connector compatibility (Type 2, CCS-2, GB/T, CHAdeMO, Type 1) before plugging in.</li>
              <li><strong>Parking &amp; Overstay:</strong> Drivers must vacate the charging bay promptly once their session ends or risk additional parking/overstay disputes.</li>
              <li><strong>Property Damage:</strong> Drivers are liable for any physical damage caused to a Hub Host&apos;s charger, cable, or premises due to negligence.</li>
              <li><strong>Prohibited Activities:</strong> Reverse-engineering APIs, bypassing rate limits, scraping data, or injecting malicious payloads is strictly prohibited.</li>
              <li><strong>API &amp; Rate Limits:</strong> Automated polling or excessive requests may be throttled (HTTP 429) to protect platform stability.</li>
              <li><strong>Service Availability:</strong> EVIO strives for high availability but does not guarantee uninterrupted access during network, cloud, or grid outages.</li>
              <li><strong>Third-Party Integrations:</strong> External maps, OAuth providers, and AI assistants are governed by their respective providers&apos; terms and uptime.</li>
              <li><strong>Limitation of Liability:</strong> To the maximum extent permitted by law, EVIO is not liable for indirect, incidental, or consequential damages, vehicle battery degradation, or grid surges.</li>
              <li><strong>Modifications to Terms:</strong> EVIO may update these Terms &amp; Conditions at any time; continued use of the platform constitutes acceptance of the updated terms.</li>
              <li><strong>Governing Law &amp; Contact:</strong> These Terms are governed by the laws of India. Questions or notices may be sent to <a className="font-semibold underline" href="mailto:Kshitijpawar33@gmail.com">Kshitijpawar33@gmail.com</a>.</li>
            </ol>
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
