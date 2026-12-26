import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  Zap, 
  MapPin, 
  LayoutDashboard, 
  ShieldCheck, 
  Wallet, 
  Bell, 
  MessageSquare, 
  Car, 
  ChevronDown,
  UserCheck,
  CheckCircle2,
  Cpu,
  LogOut,
  DollarSign,
  Truck,
  Building2,
  Repeat,
  Radio,
  Menu,
  X,
  UserRound,
  Map,
  Navigation
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ThemeToggle } from './ThemeToggle';
import { convertFileToWebP } from '../utils/imageUtils';

interface NavbarProps {
  currentTab: 'driver' | 'bookings' | 'host' | 'admin' | 'journey';
  setCurrentTab: (tab: 'driver' | 'bookings' | 'host' | 'admin' | 'journey') => void;
  onOpenWallet: () => void;
  onOpenChat: () => void;
  onOpenActiveSession: () => void;
  onOpenAI: () => void;
  onOpenBatteryDelivery: () => void;
  onOpenV2V: () => void;
  onOpenFranchise: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  onOpenWallet,
  onOpenChat,
  onOpenActiveSession,
  onOpenAI,
  onOpenBatteryDelivery,
  onOpenV2V,
  onOpenFranchise,
}) => {
  const { 
    currentUser,
    loginUser,
    logoutUser,
    role, 
    switchRole, 
    formatCurrency, 
    activeBooking,
    notifications,
    markNotificationsAsRead
    ,submitManualPayment
  } = useApp();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showMobileAccount, setShowMobileAccount] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAvatar, setProfileAvatar] = useState('');
  const [profileSubscriptionTier, setProfileSubscriptionTier] = useState<'none' | 'monthly' | 'quarterly' | 'annual'>('none');

  const unreadNotifications = notifications.filter(n => !n.read).length;

  return (
    <header className="evio-dashboard-header sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#BAE6FD] px-4 lg:px-8 py-3 shadow-xs">
      <div className="header-content max-w-[1800px] mx-auto flex items-center justify-between gap-3">
        
        {/* Brand / Logo */}
        <div className="header-brand flex min-w-0 items-center gap-3">
          <button type="button" className="mobile-menu-trigger" aria-label="Open menu" aria-expanded={showMobileMenu} onClick={() => setShowMobileMenu(true)}><Menu size={22} /></button>
          <div 
            onClick={() => setCurrentTab('driver')}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <img src="/icons/evio.svg" alt="" className="w-10 h-10 rounded-xl transition-transform group-hover:scale-105" />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-bold tracking-tight text-[#0F172A] font-mono">EVIO</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#E0F2FE] text-[#0284C7] font-mono font-bold border border-[#BAE6FD]">NETWORK</span>
              </div>
            </div>
          </div>

          {/* Role-Specific Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1 bg-[#F8FAFC] p-1 rounded-xl border border-[#E2E8F0]">
            {role === 'driver' && (
              <>
                <button
                  onClick={() => setCurrentTab('driver')}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    currentTab === 'driver' 
                      ? 'bg-[#0284C7] text-white shadow-sm font-bold' 
                      : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Find Chargers</span>
                </button>

                <button
                  onClick={() => setCurrentTab('journey')}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    currentTab === 'journey' 
                      ? 'bg-[#0284C7] text-white shadow-sm font-bold' 
                      : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Journey Prediction</span>
                </button>

                <button
                  onClick={() => setCurrentTab('bookings')}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    currentTab === 'bookings' 
                      ? 'bg-[#0284C7] text-white shadow-sm font-bold' 
                      : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white'
                  }`}
                >
                  <Car className="w-3.5 h-3.5" />
                  <span>My Sessions</span>
                </button>
              </>
            )}

            {role === 'hub' && (
              <button
                onClick={() => setCurrentTab('host')}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#16A34A] text-white shadow-sm"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Hub Stations & Telemetry</span>
              </button>
            )}

            {role === 'supervisor' && (
              <button
                onClick={() => setCurrentTab('admin')}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#0284C7] text-white shadow-sm"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Supervisor Safety Operations</span>
              </button>
            )}
          </nav>
        </div>

        {/* Right side controls */}
        <div className="header-actions flex min-w-0 items-center gap-2">
          <ThemeToggle className="hidden sm:inline-flex" />

          {/* Battery Delivery Button (Driver Only) */}
          {role === 'driver' && (
            <button
              onClick={onOpenBatteryDelivery}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0284C7] text-xs font-mono font-bold text-[#0F172A] hover:text-[#0284C7] transition-all shadow-xs"
              title="Order Swappable Battery Delivery"
            >
              <Truck className="w-3.5 h-3.5 text-[#0284C7]" />
              <span className="hidden lg:inline">Battery Delivery</span>
            </button>
          )}

          {/* V2V Highway Reverse Charge SOS (Driver Only) */}
          {role === 'driver' && (
            <button
              onClick={onOpenV2V}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-[#FECDD3] hover:border-[#E11D48] text-xs font-mono font-bold text-[#E11D48] hover:bg-[#FFF1F2] transition-all shadow-xs"
              title="P2P V2V Highway Reverse Charge SOS"
            >
              <Repeat className="w-3.5 h-3.5 text-[#E11D48]" />
              <span className="hidden lg:inline">V2V SOS</span>
            </button>
          )}

          {/* Hub Franchise Partner (Driver & Hub only - Strictly hidden for Supervisor) */}
          {role !== 'supervisor' && (
            <button
              onClick={onOpenFranchise}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F0FDF4] border border-[#86EFAC] hover:border-[#16A34A] text-xs font-mono font-bold text-[#16A34A] transition-all shadow-xs"
              title="Setup Hub Franchise with Bulk Wholesale Chargers"
            >
              <Building2 className="w-3.5 h-3.5 text-[#16A34A]" />
              <span className="hidden md:inline">Franchise</span>
            </button>
          )}

          {/* AI Telemetry Assistant */}
          <button
            onClick={onOpenAI}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E0F2FE] border border-[#BAE6FD] hover:border-[#0284C7] text-xs font-mono font-bold text-[#0284C7] transition-all shadow-xs"
            title="Open AI Route & Charging Assistant"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">AI Assistant</span>
          </button>

          {/* Active Session Indicator (Driver only) */}
          {role === 'driver' && activeBooking && activeBooking.activeSession && (
            <button
              onClick={onOpenActiveSession}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#DCFCE7] border border-[#86EFAC] hover:bg-[#BBF7D0] transition-all text-[#16A34A] text-xs font-mono font-bold shadow-xs"
            >
              <span className="w-2 h-2 rounded-full bg-[#16A34A] animate-pulse"></span>
              <span className="hidden sm:inline">CHARGING:</span>
              <span>{activeBooking.activeSession.batteryPercentage}%</span>
              <span className="text-[#64748B] hidden md:inline">({activeBooking.activeSession.flowRateKw} kW)</span>
            </button>
          )}

          {/* Balance Pill */}
          {currentUser && (
            <button
              onClick={onOpenWallet}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#BAE6FD] hover:border-[#0284C7] transition-all shadow-xs"
              title="Wallet & Balance"
            >
              <Wallet className="w-3.5 h-3.5 text-[#0284C7]" />
              <span className="text-xs font-mono font-bold text-[#0F172A]">
                {formatCurrency(currentUser.walletBalance)}
              </span>
            </button>
          )}

          {/* Chat */}
          <button
            type="button"
            aria-label="Open messages"
            onClick={onOpenChat}
            className="p-2 rounded-xl bg-white border border-[#CBD5E1] text-[#64748B] hover:text-[#0284C7] hover:border-[#0284C7] transition-all shadow-xs"
            title="Messages"
          >
            <MessageSquare className="w-4 h-4" />
          </button>

          {/* Notifications Bell */}
          <div className="relative">
            <button
              type="button"
              aria-label="Open notifications"
              onClick={() => {
                setShowNotifications(!showNotifications);
                if (!showNotifications) markNotificationsAsRead();
              }}
              className="p-2 rounded-xl bg-white border border-[#CBD5E1] text-[#64748B] hover:text-[#0284C7] hover:border-[#0284C7] transition-all shadow-xs relative"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#DC2626]"></span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-white border border-[#BAE6FD] rounded-xl shadow-2xl py-2 z-50">
                <div className="px-4 py-2 border-b border-[#E2E8F0] flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F172A] font-mono uppercase">Activity Feed</span>
                  <span className="text-[10px] text-[#0284C7] font-mono font-bold">LIVE TELEMETRY</span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[#E2E8F0]">
                  {notifications.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[#64748B]">No recent events recorded.</div>
                  ) : (
                    notifications.map(n => (
                      <div key={n.id} className="p-3 hover:bg-[#F0F9FF] transition-colors">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A] mb-1">
                          <span>{n.title}</span>
                          <span className="text-[10px] text-[#64748B] font-mono">{n.time}</span>
                        </div>
                        <p className="text-xs text-[#64748B] leading-relaxed">{n.desc}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Profile */}
          {currentUser && (
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 p-1.5 pl-2.5 rounded-xl bg-white border border-[#BAE6FD] hover:border-[#0284C7] transition-all shadow-xs"
              >
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-semibold text-[#0F172A] leading-tight">{currentUser.name}</p>
                  <p className="text-[10px] text-[#0284C7] font-mono uppercase font-bold tracking-wider">{role}</p>
                </div>
                <div className="w-7 h-7 rounded-lg bg-[#E0F2FE] border border-[#BAE6FD] overflow-hidden flex items-center justify-center font-mono text-xs text-[#0284C7] font-bold">
                  {currentUser.avatar ? <img src={currentUser.avatar} alt="Profile" className="w-full h-full object-cover" /> : currentUser.name.charAt(0)}
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-[#BAE6FD] rounded-xl shadow-2xl p-2 z-50">
                  <div className="p-2 border-b border-[#E2E8F0] mb-2">
                    <p className="text-xs font-bold text-[#0F172A]">{currentUser.name}</p>
                    <p className="text-[11px] text-[#64748B] font-mono">{currentUser.email}</p>
                  </div>

                  <div className="p-2 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] text-[11px] font-mono text-[#64748B]">
                    <div className="text-[10px] uppercase font-bold text-[#94A3B8]">Connected Role</div>
                    <div className="text-[#0F172A] font-bold">
                      {role === 'driver' ? 'EV Driver Account' : role === 'hub' ? 'Charging Hub Operator' : 'Grid Safety Supervisor'}
                    </div>
                  </div>

                  <button onClick={() => { setProfileName(currentUser.name); setProfilePhone(currentUser.phone); setProfileAvatar(currentUser.avatar); setProfileSubscriptionTier(currentUser.subscriptionExpiresAt && new Date(currentUser.subscriptionExpiresAt).getTime() > Date.now() ? currentUser.subscriptionTier || 'none' : 'none'); setShowProfileEditor(true); setShowUserMenu(false); }} className="w-full mt-2 px-2.5 py-2 rounded-lg text-xs text-left font-semibold text-[#0284C7] hover:bg-[#F0F9FF]">Edit profile, photo & subscription</button>

                  <div className="pt-2 mt-2 border-t border-[#E2E8F0]">
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        logoutUser();
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[#DC2626] hover:bg-[#FEF2F2] flex items-center gap-2 font-bold"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

        </div>

      </div>

      {showProfileEditor && currentUser && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Edit profile" onClick={() => setShowProfileEditor(false)}>
          <form className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4" onClick={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); loginUser({ ...currentUser, name: profileName.trim() || currentUser.name, phone: profilePhone.trim(), avatar: profileAvatar || currentUser.avatar }); if (profileSubscriptionTier !== 'none' && profileSubscriptionTier !== currentUser.subscriptionTier) submitManualPayment('subscription', profileSubscriptionTier === 'monthly' ? 299 : profileSubscriptionTier === 'quarterly' ? 799 : 3299, undefined, profileSubscriptionTier); setShowProfileEditor(false); }}>
            <h2 className="text-lg font-bold text-slate-900">Edit your profile</h2>
            <label className="block text-xs font-semibold text-slate-600">Profile photo
              <input type="file" accept="image/*" className="mt-2 block w-full text-xs" onChange={e => { const file = e.target.files?.[0]; if (!file) return; if (file.size > 4 * 1024 * 1024) { alert('Choose an image smaller than 4 MB.'); return; } void convertFileToWebP(file, 512, 0.82).then(setProfileAvatar); }} />
            </label>
            {profileAvatar && <img src={profileAvatar} alt="Profile preview" className="w-20 h-20 rounded-full object-cover" />}
            <label className="block text-xs font-semibold text-slate-600">Name<input value={profileName} onChange={e => setProfileName(e.target.value)} maxLength={80} className="mt-1 w-full rounded-lg border p-2 text-sm" /></label>
            <label className="block text-xs font-semibold text-slate-600">Phone<input value={profilePhone} onChange={e => setProfilePhone(e.target.value)} maxLength={30} className="mt-1 w-full rounded-lg border p-2 text-sm" /></label>
            <fieldset><legend className="mb-2 text-sm font-semibold text-slate-800">Priority membership</legend><div className="grid gap-2 sm:grid-cols-3">{([['monthly','1 month','₹299'],['quarterly','3 months','₹799'],['annual','1 year','₹3,299']] as const).map(([tier,label,price]) => <button key={tier} type="button" onClick={() => setProfileSubscriptionTier(tier)} className={`rounded-xl border p-3 text-left text-sm ${profileSubscriptionTier === tier ? 'border-[#1C1917] bg-[#E8F2D2] text-[#1C1917]' : 'border-slate-300 text-slate-700'}`}><span className="block font-semibold">{label}</span><span className="mt-1 block">{price}</span></button>)}</div></fieldset>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowProfileEditor(false)} className="rounded-lg border px-3 py-2 text-sm">Cancel</button><button className="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white">Save profile</button></div>
          </form>
        </div>,
        document.body
      )}

      {showMobileMenu && <div className="mobile-menu-overlay" onClick={() => setShowMobileMenu(false)}>
        <aside className="mobile-menu-panel" role="dialog" aria-modal="true" aria-label="Navigation" onClick={event => event.stopPropagation()}>
          <div className="mobile-menu-heading"><span className="flex items-center gap-2 font-bold"><img src="/icons/evio.svg" alt="" width="36" height="36" /> EVIO</span><button type="button" aria-label="Close menu" onClick={() => setShowMobileMenu(false)}><X size={22} /></button></div>
          <nav className="mobile-menu-links" aria-label="App navigation">
            {[
              ...(role === 'driver' ? [
                { label: 'Find chargers', icon: Map, action: () => setCurrentTab('driver') },
                { label: 'Journey planner', icon: Navigation, action: () => setCurrentTab('journey') },
                { label: 'My sessions', icon: Car, action: () => setCurrentTab('bookings') },
                { label: 'Order battery swap', icon: Truck, action: onOpenBatteryDelivery },
                { label: 'P2P charging', icon: Repeat, action: onOpenV2V },
              ] : []),
              ...(role === 'hub' ? [{ label: 'Hub dashboard', icon: LayoutDashboard, action: () => setCurrentTab('host') }] : []),
              ...(role === 'supervisor' ? [{ label: 'Admin dashboard', icon: ShieldCheck, action: () => setCurrentTab('admin') }] : []),
              ...(role !== 'supervisor' ? [{ label: 'Franchise', icon: Building2, action: onOpenFranchise }] : []),
              { label: 'Chatbot', icon: Cpu, action: onOpenAI },
              { label: 'Messages', icon: MessageSquare, action: onOpenChat },
              { label: 'Wallet', icon: Wallet, action: onOpenWallet },
            ].map(({ label, icon: Icon, action }) => <button key={label} type="button" onClick={() => { setShowMobileMenu(false); action(); }}><Icon size={20} /><span>{label}</span></button>)}
          </nav>
          {currentUser && <div className="mobile-menu-account"><button type="button" aria-expanded={showMobileAccount} onClick={() => setShowMobileAccount(!showMobileAccount)}><UserRound size={20} /> My account <ChevronDown size={16} /></button>
            {showMobileAccount && <div className="space-y-2 px-3 pb-3 text-sm"><p className="break-all">{currentUser.email}</p><button type="button" onClick={() => { setProfileName(currentUser.name); setProfilePhone(currentUser.phone); setProfileAvatar(currentUser.avatar); setProfileSubscriptionTier(currentUser.subscriptionTier || 'none'); setShowMobileMenu(false); setShowProfileEditor(true); }}>Edit profile</button><button type="button" onClick={() => { setShowMobileMenu(false); logoutUser(); }}>Sign out</button></div>}
          </div>}
        </aside>
      </div>}
      {/* Mobile nav */}
      <div className="md:hidden flex items-center justify-around mt-3 pt-2 border-t border-[#E2E8F0] text-xs font-mono">
        {role === 'driver' && (
          <>
            <button
              onClick={() => setCurrentTab('driver')}
              className={`flex flex-col items-center gap-1 ${currentTab === 'driver' ? 'text-[#0284C7] font-bold' : 'text-[#64748B]'}`}
            >
              <MapPin className="w-4 h-4" />
              <span>Map</span>
            </button>
            <button
              onClick={() => setCurrentTab('journey')}
              className={`flex flex-col items-center gap-1 ${currentTab === 'journey' ? 'text-[#0284C7] font-bold' : 'text-[#64748B]'}`}
            >
              <Navigation className="w-4 h-4" />
              <span>Journey</span>
            </button>
            <button
              onClick={() => setCurrentTab('bookings')}
              className={`flex flex-col items-center gap-1 ${currentTab === 'bookings' ? 'text-[#0284C7] font-bold' : 'text-[#64748B]'}`}
            >
              <Car className="w-4 h-4" />
              <span>Sessions</span>
            </button>
          </>
        )}
        {role === 'hub' && (
          <button
            onClick={() => setCurrentTab('host')}
            className="flex flex-col items-center gap-1 text-[#16A34A] font-bold"
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Hub Dashboard</span>
          </button>
        )}
        {role === 'supervisor' && (
          <button
            onClick={() => setCurrentTab('admin')}
            className="flex flex-col items-center gap-1 text-[#0284C7] font-bold"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Supervisor Console</span>
          </button>
        )}
      </div>
    </header>
  );
};
