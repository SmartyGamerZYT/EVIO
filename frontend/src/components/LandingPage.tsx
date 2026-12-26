import React from 'react';
import { ArrowRight, ArrowUpRight, BatteryCharging, MapPin, Route, Zap } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { SiteFooter } from './InfoPages';

interface LandingPageProps { onSignIn: () => void; onCreateAccount: () => void }

export const LandingPage: React.FC<LandingPageProps> = ({ onSignIn, onCreateAccount }) => (
  <div className="landing-page evio-landing min-h-screen">
    <header className="landing-header">
      <div className="landing-header-inner">
        <a href="#home" className="landing-brand" aria-label="EVIO home"><img src="/icons/evio.svg" alt="" /><span>EVIO</span></a>
        <nav className="landing-nav" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a><a href="#charging">Charging tools</a><a href="#hosts">For hosts</a>
        </nav>
        <div className="landing-header-actions"><ThemeToggle /><button className="landing-signin" onClick={onSignIn}>Sign in <ArrowRight /></button></div>
      </div>
    </header>
    <main id="home">
      <section className="landing-hero">
        <div className="landing-copy">
          <p className="landing-eyebrow"><span /> Your charging network, connected</p>
          <h1>Charge ahead,<br /><em>with confidence.</em></h1>
          <p className="landing-description">Find nearby chargers, plan your journey, and connect with charging hosts on EVIO.</p>
          <div className="landing-cta"><button onClick={onCreateAccount}>Explore EVIO <ArrowRight /></button><a href="#how-it-works">How it works <ArrowUpRight /></a></div>
        </div>
        <div className="landing-art" aria-hidden="true">
          <div className="landing-orbit orbit-outer" /><div className="landing-orbit orbit-inner" /><div className="landing-orbit orbit-fill" />
          <div className="landing-plan-card">
            <div className="landing-card-top"><span className="landing-card-icon"><BatteryCharging /></span><span>YOUR CHARGING PLAN</span></div>
            <h2>Good energy<br />starts here.</h2>
            <div className="landing-card-bottom"><span>One stop at a time</span><span className="landing-card-arrow"><ArrowRight /></span></div>
          </div>
          <div className="landing-float float-top"><span><Zap /></span><div><strong>Charging nearby</strong><small>Find a station</small></div></div>
          <div className="landing-float float-bottom"><span><Route /></span><div><strong>Journey planner</strong><small>Plan your next stop</small></div></div>
        </div>
      </section>
      <section id="how-it-works" className="landing-features">
        <h2>How it works</h2>
        <div className="landing-feature-grid">
          {[
            { id: 'charging', icon: MapPin, title: 'Find a charger', text: 'Explore nearby charging locations.' },
            { id: 'journeys', icon: Route, title: 'Plan your journey', text: 'Plan stops around your battery range.' },
            { id: 'hosts', icon: BatteryCharging, title: 'Host a charger', text: 'Manage listings and booking requests.' },
          ].map(({ id, icon: Icon, title, text }) => <article key={id} id={id}><span className="landing-card-icon"><Icon /></span><h3>{title}</h3><p>{text}</p></article>)}
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>
);
