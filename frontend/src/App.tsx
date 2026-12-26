import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthScreen } from './components/Auth/AuthScreen';
import { LandingPage } from './components/LandingPage';
import { Navbar } from './components/Navbar';
import { DriverView } from './components/Driver/DriverView';
import { MyBookingsView } from './components/Driver/MyBookingsView';
import { HostDashboard } from './components/Host/HostDashboard';
import { ListingWizardModal } from './components/Host/ListingWizardModal';
import { SupervisorDashboard } from './components/Supervisor/SupervisorDashboard';
import { ActiveSessionModal } from './components/Driver/ActiveSessionModal';
import { WalletModal } from './components/Common/WalletModal';
import { ReceiptModal } from './components/Common/ReceiptModal';
import { ChatDrawer } from './components/Common/ChatDrawer';
import { AIAssistantDrawer } from './components/Common/AIAssistantDrawer';
import { BatteryDeliveryModal } from './components/Driver/BatteryDeliveryModal';
import { FranchiseModal } from './components/Franchise/FranchiseModal';
import { V2VReverseChargingModal } from './components/Driver/V2VReverseChargingModal';
import { JourneyPredictionView } from './components/Driver/JourneyPredictionView';
import { InfoPage } from './components/InfoPages';

const MainApp: React.FC = () => {
  const { currentUser, role } = useApp();
  const infoPage = new URLSearchParams(window.location.search).get('page');
  const isStandaloneApp =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true);
  const [authMode, setAuthMode] = useState<'landing' | 'signin' | 'signup'>(isStandaloneApp ? 'signin' : 'landing');

  const [currentTab, setCurrentTab] = useState<'driver' | 'bookings' | 'host' | 'admin' | 'journey'>(() => new URLSearchParams(window.location.search).has('origin') ? 'journey' : 'driver');
  const [showListingWizard, setShowListingWizard] = useState(false);
  const [showActiveSession, setShowActiveSession] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [showAIDrawer, setShowAIDrawer] = useState(false);
  const [showBatteryDeliveryModal, setShowBatteryDeliveryModal] = useState(false);
  const [showFranchiseModal, setShowFranchiseModal] = useState(false);
  const [showV2VModal, setShowV2VModal] = useState(false);

  // Automatically sync initial tab when logging into specific role dashboard
  React.useEffect(() => {
    if (role === 'driver') {
      if (currentTab !== 'driver' && currentTab !== 'bookings' && currentTab !== 'journey') {
        setCurrentTab('driver');
      }
    } else if (role === 'hub') {
      setCurrentTab('host');
    } else if (role === 'supervisor') {
      setCurrentTab('admin');
    }
  }, [role]);

  if (infoPage === 'about' || infoPage === 'contact' || infoPage === 'terms' || infoPage === 'privacy') return <InfoPage page={infoPage} />;

  // If no user is logged in, show AuthScreen directly in installed app mode, or LandingPage on web
  if (!currentUser) {
    if (!isStandaloneApp && authMode === 'landing') return <LandingPage onSignIn={() => setAuthMode('signin')} onCreateAccount={() => setAuthMode('signup')} />;
    return <AuthScreen key={authMode} initialMode={authMode === 'landing' ? 'signin' : authMode} onBack={isStandaloneApp ? undefined : () => setAuthMode('landing')} />;
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#F8FAFC] text-[#0F172A] flex flex-col font-sans selection:bg-[#BAE6FD] selection:text-[#0369A1]">
      
      {/* Top Navigation */}
      <Navbar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onOpenWallet={() => setShowWalletModal(true)}
        onOpenChat={() => setShowChatDrawer(true)}
        onOpenActiveSession={() => setShowActiveSession(true)}
        onOpenAI={() => setShowAIDrawer(true)}
        onOpenBatteryDelivery={() => setShowBatteryDeliveryModal(true)}
        onOpenV2V={() => setShowV2VModal(true)}
        onOpenFranchise={() => setShowFranchiseModal(true)}
      />

      {/* Main Body View */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        
        {/* DRIVER DASHBOARD */}
        {role === 'driver' && (
          <>
            {currentTab === 'bookings' ? (
              <MyBookingsView
                onOpenActiveSession={() => setShowActiveSession(true)}
                onOpenReceipt={() => setShowReceiptModal(true)}
                onOpenChat={() => setShowChatDrawer(true)}
              />
            ) : currentTab === 'journey' ? (
              <JourneyPredictionView />
            ) : (
              <DriverView 
                onOpenActiveSession={() => setShowActiveSession(true)} 
                onNavigateToBookings={() => setCurrentTab('bookings')}
                onOpenBatteryDelivery={() => setShowBatteryDeliveryModal(true)}
                onOpenV2V={() => setShowV2VModal(true)}
                onOpenFranchise={() => setShowFranchiseModal(true)}
              />
            )}
          </>
        )}

        {/* HUB (HOST) DASHBOARD */}
        {role === 'hub' && (
          <HostDashboard
            onOpenListingWizard={() => setShowListingWizard(true)}
            onOpenFranchise={() => setShowFranchiseModal(true)}
          />
        )}

        {/* SUPERVISOR DASHBOARD */}
        {role === 'supervisor' && (
          <SupervisorDashboard />
        )}
      </main>

      {/* Modals & Drawers */}
      {showListingWizard && (
        <ListingWizardModal
          onClose={() => setShowListingWizard(false)}
          onSuccess={() => {
            setShowListingWizard(false);
            setCurrentTab('host');
          }}
        />
      )}

      {showActiveSession && (
        <ActiveSessionModal
          onClose={() => setShowActiveSession(false)}
          onOpenChat={() => setShowChatDrawer(true)}
          onViewReceipt={() => setShowReceiptModal(true)}
        />
      )}

      {showWalletModal && (
        <WalletModal
          onClose={() => setShowWalletModal(false)}
        />
      )}

      {showReceiptModal && (
        <ReceiptModal
          onClose={() => setShowReceiptModal(false)}
        />
      )}

      {showChatDrawer && (
        <ChatDrawer
          onClose={() => setShowChatDrawer(false)}
        />
      )}

      {showAIDrawer && (
        <AIAssistantDrawer
          onClose={() => setShowAIDrawer(false)}
        />
      )}

      {showBatteryDeliveryModal && (
        <BatteryDeliveryModal
          onClose={() => setShowBatteryDeliveryModal(false)}
        />
      )}

      {showFranchiseModal && (
        <FranchiseModal
          onClose={() => setShowFranchiseModal(false)}
        />
      )}

      {showV2VModal && (
        <V2VReverseChargingModal
          onClose={() => setShowV2VModal(false)}
        />
      )}

      <footer className="mt-12 border-t border-[#D7D1C5] bg-[#F4F1E9] px-4 py-7 text-sm text-[#5D5A52] sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <a href="#top" onClick={e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="flex items-center gap-2 font-semibold text-[#1C1917]" aria-label="EVIO, back to top">
            <img src="/icons/evio.svg" alt="" className="h-8 w-8 rounded-xl" /> EVIO
          </a>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <a href="/?page=about" className="transition-colors hover:text-[#1C1917]">About us</a>
            <a href="/?page=terms" className="transition-colors hover:text-[#1C1917]">Terms &amp; Conditions</a>
            <a href="/?page=privacy" className="transition-colors hover:text-[#1C1917]">Privacy Policy</a>
            <a href="/?page=contact" className="transition-colors hover:text-[#1C1917]">Contact us</a>
          </nav>
          <span className="text-xs">© {new Date().getFullYear()} EVIO. All rights reserved.</span>
        </div>
      </footer>

    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
}

export default App;
