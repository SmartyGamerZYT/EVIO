import React from 'react';

export function SiteFooter() {
  return <footer className="info-footer mt-12 border-t border-[#D7D1C5] bg-[#F4F1EA] px-5 py-6 text-sm text-[#625F56]">
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
      <a href="/" className="flex items-center gap-2 font-semibold"><img src="/icons/evio.svg" alt="" className="h-8 w-8" /> EVIO</a>
      <nav aria-label="Footer" className="flex gap-5"><a href="/?page=about">About us</a><a href="/?page=contact">Contact us</a></nav>
      <span className="text-xs">© {new Date().getFullYear()} EVIO</span>
    </div>
  </footer>;
}

export function InfoPage({ page }: { page: 'about' | 'contact' }) {
  return <div className="info-page flex min-h-screen flex-col bg-[#F4F1EA] text-[#1C1917]">
    <header className="border-b border-[#D7D1C5] px-5 py-4"><a href="/" className="mx-auto flex max-w-7xl items-center gap-2 font-semibold"><img src="/icons/evio.svg" alt="" className="h-10 w-10" /> EVIO</a></header>
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-12 sm:py-20">
      {page === 'about' ? <><h1 className="text-4xl font-semibold tracking-tight">About us</h1><p className="mt-5 max-w-xl leading-7">EVIO helps drivers find charging stations, plan journeys and request charging slots. Hub operators can list chargers and manage bookings.</p></> : <><h1 className="text-4xl font-semibold tracking-tight">Contact us</h1><dl className="mt-6 space-y-4"><div><dt className="text-sm">Phone</dt><dd><a className="font-semibold underline" href="tel:+917304075759">+91 7304075759</a></dd></div><div><dt className="text-sm">Email</dt><dd><a className="font-semibold underline" href="mailto:Kshitijpawar33@gmail.com">Kshitijpawar33@gmail.com</a></dd></div><div><dt className="text-sm">Instagram</dt><dd aria-label="Instagram not provided">—</dd></div></dl></>}
    </main><SiteFooter />
  </div>;
}
