import React from 'react';
import { ArrowDownRight, ArrowRight, BatteryCharging, MapPin, ShieldCheck, Zap } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

interface LandingPageProps { onSignIn: () => void; onCreateAccount: () => void }

const features = [
  { icon: MapPin, title: 'Find a charger', text: 'Explore nearby charging locations and compare station details before you travel.' },
  { icon: BatteryCharging, title: 'Plan your stop', text: 'Review connector and power information, then request a charging time.' },
  { icon: ShieldCheck, title: 'Host a station', text: 'List your charger and manage booking requests from one place.' },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onSignIn, onCreateAccount }) => (
  <div className="landing-page min-h-screen bg-[#F4F1EA] text-[#1C1917]">
    <header className="sticky top-0 z-30 border-b border-[#E3EBE6] bg-[#F7FAF8]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-10">
        <a href="#home" className="flex items-center gap-3" aria-label="EVIO home">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#DCEFE8] text-[#28715A]"><Zap className="h-5 w-5 fill-current" /></span>
          <span className="text-xl font-bold tracking-tight">EVIO <span className="font-medium text-[#648176]">Network</span></span>
        </a>
        <nav className="hidden items-center gap-8 text-sm text-[#536A60] md:flex" aria-label="Main navigation">
          <a className="hover:text-[#247456]" href="#discover">Find chargers</a>
          <a className="hover:text-[#247456]" href="#hosting">For hosts</a>
          <a className="hover:text-[#247456]" href="#how-it-works">How it works</a>
        </nav>
        <div className="flex items-center gap-2"><ThemeToggle /><button onClick={onSignIn} className="rounded-xl bg-[#1C1917] px-5 py-3 text-sm font-semibold text-[#F4F1EA] transition hover:opacity-90">Sign in <ArrowRight className="ml-2 inline h-4 w-4" /></button></div>
      </div>
    </header>

    <main id="home">
      <section className="mx-auto grid min-h-[690px] max-w-7xl items-center gap-10 px-5 py-16 md:grid-cols-2 lg:px-10 lg:py-20">
        <div className="relative z-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#D8E6DE] bg-white px-4 py-2 text-sm font-medium text-[#58756A]"><span className="h-2 w-2 rounded-full bg-[#56A27E]" /> A simpler way to charge</div>
          <h1 className="max-w-xl text-5xl font-semibold leading-[1.05] tracking-[-0.045em] text-[#1C1917] sm:text-6xl lg:text-7xl">Your next charge, <span className="hero-accent font-serif italic text-[#6D8B24]">within reach.</span></h1>
          <p className="mt-7 max-w-lg text-lg leading-8 text-[#667B71]">Discover EV charging locations, plan a stop, or share your charger with the EVIO community.</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <button onClick={onCreateAccount} className="rounded-xl border border-[#1C1917] bg-[#A3E635] px-6 py-4 text-base font-semibold text-[#1C1917] transition hover:brightness-95">Get started <ArrowRight className="ml-3 inline h-5 w-5" /></button>
            <a href="#how-it-works" className="rounded-xl px-6 py-4 text-base font-semibold text-[#315D4D] hover:bg-white">See how it works <ArrowDownRight className="ml-2 inline h-5 w-5" /></a>
          </div>
          <p className="mt-5 text-xs text-[#87988F]">Station details come from community map data and may need verification.</p>
        </div>

        <div className="relative mx-auto flex min-h-[440px] w-full max-w-xl items-center justify-center sm:min-h-[520px]">
          <div className="absolute h-[390px] w-[390px] rounded-full border border-[#D9E6DE] sm:h-[490px] sm:w-[490px]" />
          <div className="hero-lime-orbit absolute h-[320px] w-[320px] rounded-full border border-[#D9E6DE] bg-[#E9F0E8] sm:h-[410px] sm:w-[410px]" />
          <div className="relative w-[min(82%,430px)] rotate-[-2deg] rounded-[30px] border border-[#E7ECE7] bg-white p-7 shadow-[0_28px_80px_rgba(47,83,66,0.14)] sm:p-10">
            <div className="flex items-center justify-between"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E9F2EB] text-[#4B896A]"><BatteryCharging className="h-6 w-6" /></span><span className="rounded-full bg-[#EEF5EF] px-3 py-1.5 text-[10px] font-bold tracking-[0.14em] text-[#5B886D]">EVIO NETWORK</span></div>
            <h2 className="mt-10 font-serif text-3xl font-semibold leading-tight text-[#304D40] sm:text-4xl">A better stop<br />for the road ahead.</h2>
            <div className="my-7 h-px bg-[#E7ECE7]" />
            <div className="flex items-center justify-between text-sm text-[#71847A]"><span>Discover. Connect. Charge.</span><span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#316A53] text-white"><ArrowRight className="h-5 w-5" /></span></div>
          </div>
          <div className="absolute right-0 top-[21%] rounded-2xl border border-[#E5EBE6] bg-white px-4 py-3 shadow-lg shadow-slate-900/5"><span className="flex items-center gap-2 text-sm font-semibold text-[#3F5F50]"><MapPin className="h-4 w-4 text-[#58886D]" /> Find nearby stations</span></div>
          <div className="absolute bottom-[14%] left-0 rounded-2xl border border-[#E5EBE6] bg-white px-4 py-3 shadow-lg shadow-slate-900/5"><span className="flex items-center gap-2 text-sm font-semibold text-[#3F5F50]"><Zap className="h-4 w-4 text-[#58886D]" /> Built for EV drivers</span></div>
        </div>
      </section>

      <section id="how-it-works" className="border-y border-[#E5ECE7] bg-white py-20">
        <div className="mx-auto max-w-7xl px-5 lg:px-10">
          <div className="max-w-2xl"><p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#5B8A70]">A connected charging experience</p><h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#243A31] sm:text-4xl">Everything starts with a better connection.</h2></div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {features.map((feature, index) => <article key={feature.title} id={index === 0 ? 'discover' : index === 2 ? 'hosting' : undefined} className="rounded-2xl border border-[#E4EBE6] bg-[#FBFCFA] p-7"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E5F0E8] text-[#39765B]"><feature.icon className="h-5 w-5" /></span><p className="mt-6 text-xs font-semibold tracking-[0.12em] text-[#8A9B91]">0{index + 1}</p><h3 className="mt-2 text-xl font-semibold text-[#263C32]">{feature.title}</h3><p className="mt-3 text-sm leading-6 text-[#718078]">{feature.text}</p></article>)}
          </div>
        </div>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-5 py-16 sm:flex-row sm:items-center lg:px-10"><div><h2 className="text-3xl font-semibold tracking-tight text-[#243A31]">Make your next stop count.</h2><p className="mt-2 text-[#718078]">Join EVIO and explore a more connected charging network.</p></div><button onClick={onCreateAccount} className="rounded-xl bg-[#28634F] px-6 py-4 font-semibold text-white hover:bg-[#1D5140]">Create your account <ArrowRight className="ml-2 inline h-4 w-4" /></button></section>
    </main>
    <footer className="border-t border-[#E3EBE6] px-5 py-6 text-center text-xs text-[#87988F]">EVIO Network · Explore charging with confidence</footer>
  </div>
);
