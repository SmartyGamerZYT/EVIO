import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  UserProfile, 
  ChargerListing, 
  Booking, 
  BookingStatus,
  UserRole, 
  ChatMessage, 
  DisputeReport,
  BatteryDeliveryRequest,
  FranchiseApplication,
  V2VReverseChargeRequest,
  ActiveOnlineDriver,
  HeatmapZone,
  LocationPremiseType,
  ManualPaymentRequest
} from '../types';
import { 
  INITIAL_USERS, 
} from '../data/mockData';
import { fetchOpenChargeMapStations } from '../services/openChargeMapService';
import { neonAuthClient } from '../services/neonAuth';

export type Currency = 'USD' | 'EUR' | 'INR' | 'GBP';

interface AppContextType {
  currentUser: UserProfile | null;
  loginUser: (user: UserProfile) => void;
  loginWithCredentials: (email: string, password: string) => { success: boolean; error?: string; user?: UserProfile };
  registerAccount: (account: UserProfile) => { success: boolean; error?: string };
  logoutUser: () => void;
  role: UserRole;
  switchRole: (role: UserRole) => void;
  userCoords: [number, number];
  setUserCoords: (coords: [number, number]) => void;
  currency: Currency;
  setCurrency: (c: Currency) => void;
  formatCurrency: (amount: number) => string;
  chargers: ChargerListing[];
  chargersLoading: boolean;
  loadSeedChargers: () => void;
  clearAllChargers: () => void;
  addChargerListing: (newCharger: Omit<ChargerListing, 'id' | 'createdAt' | 'status' | 'listingStatus'>) => ChargerListing;
  deleteCharger: (chargerId: string) => void;
  updateChargerStatus: (chargerId: string, status: ChargerListing['status']) => void;
  updateChargerSmartSocket: (chargerId: string, smartSocketKey: string, connected: boolean) => void;
  approveChargerListing: (chargerId: string) => void;
  rejectChargerListing: (chargerId: string, reason: string) => void;
  toggleHostVacation: (chargerId: string) => void;
  autoAcceptBookings: boolean;
  toggleAutoAcceptBookings: () => void;
  bookings: Booking[];
  createBooking: (
    charger: ChargerListing,
    startTime: string,
    endTime: string,
    durationHours: number,
    estimatedKwh: number,
    paymentMethod: 'wallet' | 'upi' | 'card',
    slotStartIso?: string,
    slotEndIso?: string
  ) => { success: boolean; error?: string; booking?: Booking };
  fetchOccupiedSlots: (chargerId: string) => Promise<Array<{ bookingId: string; chargerId: string; status: string; isMine?: boolean; startTime: string; endTime: string; durationHours: number; slotStartIso?: string; slotEndIso?: string }>>;
  acceptBookingRequest: (bookingId: string) => void;
  declineBookingRequest: (bookingId: string) => void;
  startChargingSession: (bookingId: string, batteryPct?: number, actor?: 'driver' | 'host') => Promise<{ started: boolean; waitingMessage?: string; error?: string }>;
  activeBooking: Booking | null;
  stopActiveSession: (bookingId?: string, batteryPct?: number, actor?: 'driver' | 'host') => Promise<{ completed: boolean; waitingMessage?: string; error?: string }>;
  topUpWallet: (amount: number) => void;
  chatMessages: ChatMessage[];
  sendChatMessage: (bookingId: string, text: string) => void;
  disputes: DisputeReport[];
  resolveDispute: (disputeId: string) => void;
  batteryDeliveries: BatteryDeliveryRequest[];
  requestBatteryDelivery: (data: Omit<BatteryDeliveryRequest, 'id' | 'createdAt' | 'status'>) => BatteryDeliveryRequest;
  dispatchBatteryDelivery: (requestId: string, deliveryPartnerName?: string) => void;
  completeBatteryDelivery: (requestId: string) => void;
  cancelBatteryDelivery: (requestId: string) => void;
  franchiseApplications: FranchiseApplication[];
  submitFranchiseApplication: (app: Omit<FranchiseApplication, 'id' | 'createdAt' | 'status'>) => FranchiseApplication;
  updateFranchiseStatus: (id: string, status: FranchiseApplication['status']) => void;
  quoteFranchiseApplication: (id: string, quotedRate: number, supervisorNotes: string) => void;
  v2vRequests: V2VReverseChargeRequest[];
  createV2VRequest: (data: Omit<V2VReverseChargeRequest, 'id' | 'createdAt' | 'status'>) => V2VReverseChargeRequest;
  acceptV2VRequest: (requestId: string, donorDriverId: string, donorDriverName: string, donorVehicle: string) => void;
  startV2VTransfer: (requestId: string) => void;
  completeV2VTransfer: (requestId: string, transferredKwh: number) => void;
  cancelV2VRequest: (requestId: string) => void;
  onlineDrivers: ActiveOnlineDriver[];
  sendDirectV2VRequest: (driverId: string, requestedKwh: number, payout: number) => V2VReverseChargeRequest;
  heatmapZones: HeatmapZone[];
  notifications: Array<{ id: string; title: string; desc: string; time: string; read: boolean }>;
  markNotificationsAsRead: () => void;
  paymentRequests: ManualPaymentRequest[];
  submitManualPayment: (kind: ManualPaymentRequest['kind'], amount: number, targetId?: string, plan?: ManualPaymentRequest['plan']) => void;
  reviewManualPayment: (id: string, approved: boolean) => void;
  toggleSavedCharger: (chargerId: string) => void;
  rateBooking: (bookingId: string, rating: number, review?: string) => void;
  sharedQueue: Array<{ booking_id: string; charger_id: string; driver_id: string; host_id: string; priority: boolean; status: string; created_at: string; details: Booking }>;
}

const DEFAULT_ACCOUNTS: UserProfile[] = [];

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [registeredAccounts, setRegisteredAccounts] = useState<UserProfile[]>(() => {
    localStorage.removeItem('evio_accounts');
    return [];
  });

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  React.useEffect(() => {
    let active = true;
    if (!neonAuthClient) return;
    (async () => {
      try {
        const { data, error } = await neonAuthClient.getSession();
        if (!active || error || !data?.user) return;
        const authUser = data.user;
        const isOwnerAccount = authUser.email?.trim().toLowerCase() === 'kshitijpawar33@gmail.com';
        const pendingRole = localStorage.getItem('evio_pending_role');
        localStorage.removeItem('evio_pending_role');

        let profile: UserProfile = {
          id: authUser.id,
          name: authUser.name || authUser.email || 'EVIO user',
          email: authUser.email || '',
          phone: '',
          role: isOwnerAccount ? 'supervisor' : (pendingRole === 'hub' ? 'hub' : 'driver'),
          avatar: authUser.image || '',
          isVerified: Boolean(authUser.emailVerified),
          walletBalance: 0,
        };

        const tokenRes = await neonAuthClient.token();
        const token = tokenRes.error ? null : tokenRes.data?.token || null;
        if (token) {
          const response = await fetch('/api/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({
              role: pendingRole === 'hub' ? 'hub' : 'driver',
              email: authUser.email || '',
              name: authUser.name || authUser.email || 'EVIO user',
              avatar: authUser.image || '',
              isVerified: Boolean(authUser.emailVerified),
            }),
          });
          if (response.ok) {
            const payload = await response.json();
            if (payload?.profile) profile = payload.profile;
          }
        }
        if (active) setCurrentUser(profile);
      } catch (error) {
        console.warn('Neon Auth session restore failed:', error);
      }
    })();
    return () => { active = false; };
  }, []);

  const [userCoords, setUserCoords] = useState<[number, number]>([18.5204, 73.8567]);
  const [currency, setCurrency] = useState<Currency>('INR');

  const [chargers, setChargers] = useState<ChargerListing[]>(() => {
    localStorage.removeItem('evio_chargers');
    return [];
  });
  const [chargersLoading, setChargersLoading] = useState<boolean>(true);

  const [onlineDrivers, setOnlineDrivers] = useState<ActiveOnlineDriver[]>(() => {
    localStorage.removeItem('evio_online_drivers_pool');
    return [];
  });

  const [heatmapZones] = useState<HeatmapZone[]>([]);

  const [bookings, setBookings] = useState<Booking[]>(() => {
    localStorage.removeItem('evio_bookings');
    return [];
  });

  const [disputes, setDisputes] = useState<DisputeReport[]>(() => {
    localStorage.removeItem('evio_disputes');
    return [];
  });

  const [batteryDeliveries, setBatteryDeliveries] = useState<BatteryDeliveryRequest[]>(() => {
    localStorage.removeItem('evio_battery_deliveries');
    return [];
  });

  const [franchiseApplications, setFranchiseApplications] = useState<FranchiseApplication[]>(() => {
    localStorage.removeItem('evio_franchise_apps');
    return [];
  });

  const [v2vRequests, setV2vRequests] = useState<V2VReverseChargeRequest[]>(() => {
    localStorage.removeItem('evio_v2v_requests');
    return [];
  });

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; desc: string; time: string; read: boolean }>>([]);
  const [paymentRequests, setPaymentRequests] = useState<ManualPaymentRequest[]>(() => {
    localStorage.removeItem('evio_manual_payments');
    return [];
  });
  const [sharedQueue, setSharedQueue] = useState<AppContextType['sharedQueue']>([]);
  React.useEffect(() => {
    if (!currentUser || !neonAuthClient) return;
    let active = true;
    const previousStatuses = new Map<string, string>();
    const refresh = async () => {
      const token = await getCloudToken();
      if (!token) return;
      const response = await fetch('/api/queue', { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) return;
      const { rows } = await response.json();
      if (!active || !Array.isArray(rows)) return;
      for (const row of rows) {
        const previous = previousStatuses.get(row.booking_id);
        if (row.driver_id === currentUser.id && previous && previous !== row.status) {
          setNotifications(items => [{ id: `queue-${row.booking_id}-${row.status}`, title: 'Booking updated', desc: `Your booking is now ${row.status}.`, time: 'Just now', read: false }, ...items]);
        }
        previousStatuses.set(row.booking_id, row.status);
      }
      setSharedQueue(rows);
      setBookings(previous => {
        const next = [...previous];
        for (const row of rows) {
          if (row.driver_id !== currentUser.id && row.host_id !== currentUser.id) continue;
          const index = next.findIndex(b => b.id === row.booking_id);
          if (index >= 0) next[index] = { ...next[index], ...(row.details || {}), status: row.status };
          else if (row.details?.id) next.push({ ...row.details, status: row.status });
        }
        return next;
      });
    };
    refresh().catch(() => undefined);
    const timer = window.setInterval(() => refresh().catch(() => undefined), 10000);
    return () => { active = false; window.clearInterval(timer); };
  }, [currentUser?.id]);

  const updateSharedQueue = async (method: 'POST' | 'PATCH', body: any) => {
    const token = await getCloudToken();
    if (!token) return;
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
    if (method === 'POST' && typeof body?.bookingId === 'string') {
      headers['Idempotency-Key'] = `queue-${body.bookingId}`;
    }
    const response = await fetch('/api/queue', { method, headers, body: JSON.stringify(body) });
    if (!response.ok) throw new Error('Shared queue update failed');
    const { rows } = await response.json();
    if (Array.isArray(rows)) setSharedQueue(rows);
  };
  const [cloudOwnerId, setCloudOwnerId] = useState<string | null>(null);

  const stateCollections = {
    chargers: chargers.filter(c => !c.isPublicStation),
    bookings,
    disputes,
    batteryDeliveries,
    franchiseApplications,
    v2vRequests,
    chatMessages,
    onlineDrivers,
    paymentRequests,
  };

  const getCloudToken = async () => {
    if (!neonAuthClient) return null;
    const { data, error } = await neonAuthClient.token();
    return error ? null : data?.token || null;
  };

  const patchProfile = async (updates: Partial<Pick<UserProfile, 'name' | 'phone' | 'avatar' | 'savedChargerIds' | 'autoAcceptBookings' | 'hasV2VCapableVehicle' | 'vehicle'>>) => {
    const token = await getCloudToken();
    if (!token) return;
    try {
      await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(updates),
      });
    } catch (error) {
      console.warn('Profile sync failed:', error);
    }
  };

  React.useEffect(() => {
    let active = true;
    if (!currentUser || !neonAuthClient) { setCloudOwnerId(null); return; }
    setCloudOwnerId(null);
    (async () => {
      const token = await getCloudToken();
      if (!token) return;
      try {
        const response = await fetch('/api/shared-state', { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) throw new Error(`State load failed (${response.status})`);
        const { rows } = await response.json();
        if (!active) return;
        if (Array.isArray(rows)) {
          const state: Record<string, unknown[]> = {};
          for (const row of rows) (state[row.collection] ||= []).push(row.record);
          if (Array.isArray(state.chargers)) {
            setChargers(prev => {
              const publicOnes = prev.filter(c => c.isPublicStation);
              const cloudChargers = state.chargers as ChargerListing[];
              const cloudIds = new Set(cloudChargers.map(c => c.id));
              return [...cloudChargers, ...publicOnes.filter(c => !cloudIds.has(c.id))];
            });
          }
          if (Array.isArray(state.bookings)) setBookings(state.bookings as Booking[]);
          if (Array.isArray(state.disputes)) setDisputes(state.disputes as DisputeReport[]);
          if (Array.isArray(state.batteryDeliveries)) setBatteryDeliveries(state.batteryDeliveries as BatteryDeliveryRequest[]);
          if (Array.isArray(state.franchiseApplications)) setFranchiseApplications(state.franchiseApplications as FranchiseApplication[]);
          if (Array.isArray(state.v2vRequests)) setV2vRequests(state.v2vRequests as V2VReverseChargeRequest[]);
          if (Array.isArray(state.chatMessages)) setChatMessages(state.chatMessages as ChatMessage[]);
          if (Array.isArray(state.onlineDrivers)) setOnlineDrivers(state.onlineDrivers as ActiveOnlineDriver[]);
          if (Array.isArray(state.paymentRequests)) setPaymentRequests(state.paymentRequests as ManualPaymentRequest[]);
        }
        setCloudOwnerId(currentUser.id);
      } catch (error) { console.warn('Neon account data unavailable.', error); }
    })();
    return () => { active = false; };
  }, [currentUser?.id]);

  React.useEffect(() => {
    if (!currentUser || cloudOwnerId !== currentUser.id) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const token = await getCloudToken();
      if (!token || cancelled) return;
      try {
        const response = await fetch('/api/shared-state', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ records: stateCollections }) });
        if (!response.ok) console.warn('Neon state sync failed:', response.status);
      } catch (error) { console.warn('Neon state sync unavailable:', error); }
    }, 700);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [cloudOwnerId, currentUser?.id, chargers, bookings, disputes, batteryDeliveries, franchiseApplications, v2vRequests, chatMessages, onlineDrivers, paymentRequests]);

  useEffect(() => {
    localStorage.removeItem('evio_current_user');
    localStorage.removeItem('evio_accounts');
    localStorage.removeItem('evio_chargers');
    localStorage.removeItem('evio_bookings');
    localStorage.removeItem('evio_disputes');
    localStorage.removeItem('evio_battery_deliveries');
    localStorage.removeItem('evio_franchise_apps');
    localStorage.removeItem('evio_v2v_requests');
    localStorage.removeItem('evio_manual_payments');
  }, []);

  // Real-time Active Online EV Drivers Heartbeat (Keeps tab active in background & syncs across browser sessions)
  useEffect(() => {
    const updatePresence = () => {
      setOnlineDrivers(prev => {
        const now = Date.now();
        let updated = [...prev];

        // If current user is logged in as a driver, register their live session in the pool
        if (currentUser && currentUser.role === 'driver') {
          const myIdx = updated.findIndex(d => d.id === currentUser.id);
          const myDriverData: ActiveOnlineDriver = {
            id: currentUser.id,
            name: currentUser.name,
            phone: currentUser.phone || '+91 98333-44556',
            vehicle: currentUser.vehicle ? `${currentUser.vehicle.make} ${currentUser.vehicle.model}` : 'Tata Nexon EV Max',
            batterySoc: 78,
            hasV2VCable: Boolean(currentUser.hasV2VCapableVehicle ?? true),
            v2vOutputKw: 11,
            lat: userCoords[0] + 0.002,
            lng: userCoords[1] + 0.003,
            highwayCorridor: 'NH-48 Expressway Corridor (Your Live Background Session)',
            isOnline: true,
            lastHeartbeat: now,
            isBackgroundActive: true,
          };

          if (myIdx >= 0) {
            updated[myIdx] = myDriverData;
          } else {
            updated.push(myDriverData);
          }
        }

        // Keep active simulated grid peers alive with fresh timestamps
        updated = updated.map(d => {
          if (d.id.startsWith('drv-online-')) {
            return {
              ...d,
              lastHeartbeat: now,
              isOnline: true,
              isBackgroundActive: true,
            };
          }
          // Real peer tabs timeout after 35 seconds of inactivity
          const isAlive = (now - d.lastHeartbeat) < 35000;
          return { ...d, isOnline: isAlive };
        });

        return updated;
      });
    };

    updatePresence();
    const interval = setInterval(updatePresence, 5000);

    return () => {
      clearInterval(interval);
    };
  }, [currentUser, userCoords]);

  // Open Charge Map real-time public stations integration using API Key
  useEffect(() => {
    let isMounted = true;
    setChargersLoading(true);

    // Fetch around user's active coordinates
    fetchOpenChargeMapStations(userCoords[0], userCoords[1], 50).then(ocmStations => {
      if (!isMounted || ocmStations.length === 0) return;
      setChargers(prev => {
        const existingIds = new Set(prev.map(c => c.id));
        const newStations = ocmStations.filter(s => !existingIds.has(s.id));
        if (newStations.length === 0) return prev;
        const merged = [...prev, ...newStations];
        return merged;
      });
    }).catch(err => console.warn('Open Charge Map sync warning:', err))
      .finally(() => { if (isMounted) setChargersLoading(false); });

    return () => {
      isMounted = false;
    };
  }, [userCoords[0], userCoords[1]]);

  const role: UserRole = currentUser?.role || 'driver';

  const loginUser = (user: UserProfile) => {
    setCurrentUser(user);
    void patchProfile({
      name: user.name,
      phone: user.phone,
      avatar: user.avatar,
      savedChargerIds: user.savedChargerIds,
      autoAcceptBookings: user.autoAcceptBookings,
      hasV2VCapableVehicle: user.hasV2VCapableVehicle,
      vehicle: user.vehicle,
    });
  };

  const toggleSavedCharger = (chargerId: string) => {
    if (!currentUser) return;
    const current = currentUser.savedChargerIds || [];
    loginUser({ ...currentUser, savedChargerIds: current.includes(chargerId) ? current.filter(id => id !== chargerId) : [...current, chargerId] });
  };
  const rateBooking = (bookingId: string, rating: number, review?: string) => {
    if (!currentUser) return;
    setBookings(prev => prev.map(b => b.id === bookingId && b.driverId === currentUser.id && b.status === 'completed' ? { ...b, rating: Math.max(1, Math.min(5, rating)), review: review?.trim().slice(0, 1000) } : b));
  };

  // Password-based dashboard routing: ID can be the same, but password created during registration decides the dashboard
  const loginWithCredentials = (emailInput: string, passwordInput: string) => {
    if (!(import.meta as any).env?.DEV) return { success: false, error: 'Use Google sign-in. Email/password demo accounts are disabled outside development.' };
    const trimmedEmail = emailInput.trim().toLowerCase();
    const match = registeredAccounts.find(
      acc => acc.email.trim().toLowerCase() === trimmedEmail && acc.password === passwordInput
    );

    if (match) {
      setCurrentUser(match);
      setNotifications(prev => [
        {
          id: `notif-${Date.now()}`,
          title: `${match.role.toUpperCase()} Authentication Successful`,
          desc: `Redirected to ${match.role.toUpperCase()} Dashboard as ${match.name}.`,
          time: 'Just now',
          read: false,
        },
        ...prev
      ]);
      return { success: true, user: match };
    }

    return { 
      success: false, 
      error: 'Invalid credentials. No account found for this ID and Password combination. Register or verify your credentials.' 
    };
  };

  const registerAccount = (account: UserProfile) => {
    if (!(import.meta as any).env?.DEV) return { success: false, error: 'Account registration is currently available only through the configured identity provider.' };
    // Check if an account with same email AND same password already exists
    const existing = registeredAccounts.find(
      a => a.email.toLowerCase() === account.email.toLowerCase() && a.password === account.password
    );

    if (existing) {
      return { 
        success: false, 
        error: 'An account with this ID and password already exists. Please choose a different password for this dashboard.' 
      };
    }

    const updated = [account, ...registeredAccounts];
    setRegisteredAccounts(updated);
    setCurrentUser(account);

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Account Registered',
        desc: `New ${account.role.toUpperCase()} account created for ${account.name}. Dashboard initialized.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);

    return { success: true };
  };

  const logoutUser = () => {
    setCurrentUser(null);
    setCloudOwnerId(null);
    setChargers(prev => prev.filter(c => c.isPublicStation));
    setBookings([]);
    setDisputes([]);
    setBatteryDeliveries([]);
    setFranchiseApplications([]);
    setV2vRequests([]);
    setChatMessages([]);
    setPaymentRequests([]);
    setSharedQueue([]);
    localStorage.removeItem('evio_current_user');
    localStorage.removeItem('evio_pending_role');
    if (neonAuthClient) {
      void neonAuthClient.signOut().catch(err => console.warn('Sign out warning:', err));
    }
  };

  const switchRole = (newRole: UserRole) => {
    if (!currentUser) return;
    const updated = { ...currentUser, role: newRole };
    setCurrentUser(updated);
  };

  const loadSeedChargers = () => {};

  const clearAllChargers = () => {
    setChargers([]);
  };

  const formatCurrency = (amount: number): string => {
    switch (currency) {
      case 'EUR':
        return `€${amount.toFixed(2)}`;
      case 'USD':
        return `$${amount.toFixed(2)}`;
      case 'GBP':
        return `£${amount.toFixed(2)}`;
      case 'INR':
      default:
        return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
    }
  };

  const activeBooking = bookings.find(b => b.status === 'active' && b.driverId === currentUser?.id) || null;

  const addChargerListing = (
    newChargerData: Omit<ChargerListing, 'id' | 'createdAt' | 'status' | 'listingStatus'>
  ): ChargerListing => {
    const newCharger: ChargerListing = {
      ...newChargerData,
      id: `NODE-${crypto.randomUUID()}`,
      createdAt: new Date().toISOString().split('T')[0],
      status: 'offline',
      listingStatus: 'pending',
    };

    setChargers(prev => [newCharger, ...prev]);

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Listing Submitted for Compliance Review',
        desc: `Station [${newCharger.title}] queued for electrical verification.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);

    return newCharger;
  };

  const deleteCharger = (chargerId: string) => {
    setChargers(prev => prev.filter(c => c.id !== chargerId));
    setBookings(prev => prev.map(b => b.chargerId === chargerId ? { ...b, status: 'cancelled' } : b));
    void (async () => {
      const token = await getCloudToken();
      if (!token) return;
      await fetch('/api/shared-state', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ collection: 'chargers', recordId: chargerId }),
      });
    })().catch(err => console.warn('Charger delete sync failed:', err));

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Station Deleted',
        desc: `Charging node ${chargerId} permanently removed from the system.`,
        time: 'Just now',
        read: false
      },
      ...prev
    ]);
  };

  const updateChargerStatus = (chargerId: string, status: ChargerListing['status']) => {
    setChargers(prev => prev.map(c => c.id === chargerId ? { ...c, status } : c));
  };

  const updateChargerSmartSocket = (chargerId: string, smartSocketKey: string, connected: boolean) => {
    setChargers(prev => prev.map(c => c.id === chargerId ? { ...c, smartSocketKey: smartSocketKey.trim(), smartSocketConnected: connected } : c));
  };

  const approveChargerListing = (chargerId: string) => {
    setChargers(prev => prev.map(c => c.id === chargerId ? { 
      ...c, 
      listingStatus: 'live', 
      status: 'available',
      safetyCertificateVerified: true 
    } : c));

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Listing Approved & Activated',
        desc: `Charging node ${chargerId} certified by administrator and published live.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);
  };

  const rejectChargerListing = (chargerId: string, reason: string) => {
    setChargers(prev => prev.map(c => c.id === chargerId ? { 
      ...c, 
      listingStatus: 'rejected', 
      rejectionReason: reason 
    } : c));
  };

  const toggleHostVacation = (chargerId: string) => {
    setChargers(prev => prev.map(c => {
      if (c.id !== chargerId) return c;
      const nextStatus = c.listingStatus === 'paused' ? 'live' : 'paused';
      const mapStatus = nextStatus === 'live' ? 'available' : 'offline';
      return { ...c, listingStatus: nextStatus, status: mapStatus };
    }));
  };

  const autoAcceptBookings = currentUser?.autoAcceptBookings ?? false;

  const toggleAutoAcceptBookings = () => {
    if (!currentUser) return;
    const newVal = !currentUser.autoAcceptBookings;
    const updatedUser = { ...currentUser, autoAcceptBookings: newVal };
    setCurrentUser(updatedUser);
    void patchProfile({ autoAcceptBookings: newVal });
    setRegisteredAccounts(prev => prev.map(a => a.id === currentUser.id ? { ...a, autoAcceptBookings: newVal } : a));
    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: newVal ? 'Auto-Accept Enabled' : 'Auto-Accept Disabled',
        desc: newVal 
          ? 'Incoming driver slot requests will now be auto-confirmed instantly.'
          : 'Incoming driver slot requests now require manual approval.',
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);
  };

  const fetchOccupiedSlots = async (chargerId: string) => {
    const token = await getCloudToken();
    if (!token) return [];
    try {
      const response = await fetch(`/api/queue?chargerId=${encodeURIComponent(chargerId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return [];
      const data = await response.json();
      if (!Array.isArray(data?.slots)) return [];
      return data.slots.map((s: any) => ({
        bookingId: String(s.booking_id),
        chargerId: String(s.charger_id),
        status: String(s.status),
        isMine: Boolean(s.is_mine),
        startTime: String(s.start_time || ''),
        endTime: String(s.end_time || ''),
        durationHours: Number(s.duration_hours) || 1,
        slotStartIso: s.slot_start_iso ? String(s.slot_start_iso) : undefined,
        slotEndIso: s.slot_end_iso ? String(s.slot_end_iso) : undefined,
      }));
    } catch {
      return [];
    }
  };

  const createBooking = (
    charger: ChargerListing,
    startTime: string,
    endTime: string,
    durationHours: number,
    estimatedKwh: number,
    paymentMethod: 'wallet' | 'upi' | 'card',
    slotStartIso?: string,
    slotEndIso?: string
  ) => {
    if (!currentUser) {
      return { success: false, error: 'Authentication required. Please sign in.' };
    }

    const rate = charger.priceRate;
    const subtotal = charger.pricingType === 'per-kwh' ? estimatedKwh * rate : durationHours * rate;
    const platformFee = Number((subtotal * 0.10).toFixed(2));
    const totalAmount = Number((subtotal + platformFee).toFixed(2));

    if (paymentMethod === 'wallet' && currentUser.walletBalance < totalAmount) {
      return { success: false, error: `Insufficient wallet balance. Required: ${formatCurrency(totalAmount)}. Current balance: ${formatCurrency(currentUser.walletBalance)}.` };
    }

    // Check if the hub host has auto-accept enabled
    const hostUser = registeredAccounts.find(
      u => u.id === charger.hostId || (charger.hostEmail && u.email.toLowerCase() === charger.hostEmail.toLowerCase())
    );
    const isHostAutoAccept = Boolean(hostUser?.autoAcceptBookings);
    const initialStatus: BookingStatus = isHostAutoAccept ? 'confirmed' : 'requested';

    const newBooking: Booking = {
      id: `BKG-${crypto.randomUUID()}`,
      chargerId: charger.id,
      chargerTitle: charger.title,
      hostId: charger.hostId,
      hostName: charger.hostName,
      driverId: currentUser.id,
      driverName: currentUser.name,
      driverVehicle: currentUser.vehicle ? `${currentUser.vehicle.make} ${currentUser.vehicle.model}` : 'EV Vehicle',
      driverConnector: currentUser.vehicle?.connector || 'Type 2',
      driverBatteryCapacityKwh: currentUser.vehicle?.batteryCapacity || 40,
      startTime,
      endTime,
      slotStartIso,
      slotEndIso,
      durationHours,
      estimatedKwh,
      totalAmount,
      platformFee,
      status: initialStatus,
      paymentMethod,
      paymentStatus: 'pending',
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      queueCreatedAt: new Date().toISOString(),
      priorityMember: Boolean(currentUser.subscriptionTier && currentUser.subscriptionExpiresAt && new Date(currentUser.subscriptionExpiresAt).getTime() > Date.now()),
    };

    setBookings(prev => [newBooking, ...prev]);
    void (async () => {
      await updateSharedQueue('POST', {
        bookingId: newBooking.id,
        chargerId: charger.id,
        hostId: charger.hostId,
        priority: newBooking.priorityMember,
        details: { ...newBooking, simultaneousSlots: charger.simultaneousSlots || 1 },
      });
      if (initialStatus === 'confirmed') await updateSharedQueue('PATCH', { bookingId: newBooking.id, status: 'confirmed' });
    })().catch(err => {
      console.warn('Booking queue sync warning:', err);
    });
    submitManualPayment('booking', totalAmount, newBooking.id);

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: isHostAutoAccept ? 'Slot Booking Auto-Confirmed by Hub' : 'Booking Request Sent to Hub',
        desc: isHostAutoAccept 
          ? `Slot on [${charger.title}] automatically confirmed by Host's smart dispatcher. Scheduled slot: ${startTime}.`
          : `Request for [${charger.title}] sent to host ${charger.hostName}. Slot will be confirmed upon host acceptance.`,
        time: 'Just now',
        read: false
      },
      ...prev
    ]);

    return { success: true, booking: newBooking };
  };

  const acceptBookingRequest = (bookingId: string) => {
    void updateSharedQueue('PATCH', { bookingId, status: 'confirmed' }).catch(() => undefined);
    const target = bookings.find(b => b.id === bookingId);
    if (!target) return;

    setBookings(prev => prev.map(b => {
      if (b.id !== bookingId) return b;
      return {
        ...b,
        status: 'confirmed',
      };
    }));

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Slot Booking Confirmed by Hub',
        desc: `Driver ${target.driverName}'s booking request for ${target.chargerTitle} approved for scheduled slot: ${target.startTime}.`,
        time: 'Just now',
        read: false
      },
      ...prev
    ]);
  };

  const startChargingSession = async (
    bookingId: string,
    batteryPct: number = 20,
    actor: 'driver' | 'host' = currentUser?.role === 'hub' ? 'host' : 'driver'
  ): Promise<{ started: boolean; waitingMessage?: string; error?: string }> => {
    const target = bookings.find(b => b.id === bookingId);
    if (!target) return { started: false, error: 'Booking not found.' };

    const cleanPct = Math.max(0, Math.min(100, Math.round(batteryPct)));

    // Fetch latest queue row so cross-device confirmation is never missed
    let latestDetails: any = { ...target };
    try {
      const token = await getCloudToken();
      if (token) {
        const res = await fetch('/api/queue', { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) {
          const { rows } = await res.json();
          const row = Array.isArray(rows) ? rows.find((r: any) => r.booking_id === bookingId) : null;
          if (row?.details) latestDetails = { ...latestDetails, ...row.details, status: row.status };
        }
      }
    } catch {}

    const alreadyMine = actor === 'driver' ? Boolean(latestDetails.driverStartConfirmed) : Boolean(latestDetails.hostStartConfirmed);
    const otherConfirmed = actor === 'driver' ? Boolean(latestDetails.hostStartConfirmed) : Boolean(latestDetails.driverStartConfirmed);

    if (alreadyMine && !otherConfirmed) {
      return {
        started: false,
        waitingMessage: actor === 'driver'
          ? 'Waiting for Hub Owner: The hub owner has not clicked Start Charging yet.'
          : 'Waiting for EV Driver: The driver has not clicked Start Charging yet.',
      };
    }

    const patch: Record<string, any> = actor === 'driver'
      ? { driverStartConfirmed: true, driverStartBatteryPct: cleanPct }
      : { hostStartConfirmed: true, hostStartBatteryPct: cleanPct };

    if (otherConfirmed) {
      const charger = chargers.find(c => c.id === target.chargerId);
      const power = charger?.powerKw || 22;
      const startPct = actor === 'driver'
        ? cleanPct
        : Number(latestDetails.driverStartBatteryPct ?? cleanPct);
      const activeSession = {
        startedAt: new Date().toISOString(),
        startBatteryPct: startPct,
        currentKwh: 0,
        currentCost: 0,
        batteryPercentage: startPct,
        flowRateKw: power,
      };
      patch.activeSession = activeSession;

      setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, ...patch, status: 'active' } : b));
      updateChargerStatus(target.chargerId, 'in-use');
      void updateSharedQueue('PATCH', { bookingId, status: 'active', detailsPatch: patch }).catch(() => undefined);

      setNotifications(prev => [
        {
          id: `notif-${Date.now()}`,
          title: 'Charging Started (Both Parties Confirmed)',
          desc: `Both driver and hub host confirmed start at ${startPct}% battery on ${target.chargerTitle}.`,
          time: 'Just now',
          read: false
        },
        ...prev
      ]);
      return { started: true };
    }

    setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, ...patch } : b));
    void updateSharedQueue('PATCH', { bookingId, detailsPatch: patch }).catch(() => undefined);
    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: actor === 'driver' ? 'Driver Ready to Start Charging' : 'Hub Owner Ready to Start Charging',
        desc: actor === 'driver'
          ? `You recorded ${cleanPct}% battery. Waiting for the hub owner to click Start Charging.`
          : `You recorded ${cleanPct}% battery. Waiting for the driver to click Start Charging.`,
        time: 'Just now',
        read: false
      },
      ...prev
    ]);
    return {
      started: false,
      waitingMessage: actor === 'driver'
        ? 'Your start confirmation is recorded. Waiting for the hub owner to click Start Charging.'
        : 'Your start confirmation is recorded. Waiting for the driver to click Start Charging.',
    };
  };

  const declineBookingRequest = (bookingId: string) => {
    void updateSharedQueue('PATCH', { bookingId, status: 'rejected' }).catch(() => undefined);
    const target = bookings.find(b => b.id === bookingId);
    if (!target) return;

    // Refund if paid via wallet and the driver is the current user
    if (target.paymentMethod === 'wallet' && currentUser && currentUser.id === target.driverId) {
      setCurrentUser({ ...currentUser, walletBalance: currentUser.walletBalance + target.totalAmount });
    }

    setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'rejected' } : b));

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Booking Request Declined',
        desc: `Booking #${bookingId} was declined by the hub host.`,
        time: 'Just now',
        read: false
      },
      ...prev
    ]);
  };

  const stopActiveSession = async (
    bookingIdParam?: string,
    batteryPct?: number,
    actor: 'driver' | 'host' = currentUser?.role === 'hub' ? 'host' : 'driver'
  ): Promise<{ completed: boolean; waitingMessage?: string; error?: string }> => {
    const target = bookingIdParam ? bookings.find(b => b.id === bookingIdParam) : activeBooking;
    if (!target) return { completed: false, error: 'Active session not found.' };

    const startPct = Number(target.activeSession?.startBatteryPct ?? target.driverStartBatteryPct ?? target.hostStartBatteryPct ?? 0);
    const cleanEndPct = batteryPct !== undefined
      ? Math.max(startPct, Math.min(100, Math.round(batteryPct)))
      : startPct;

    let latestDetails: any = { ...target };
    try {
      const token = await getCloudToken();
      if (token) {
        const res = await fetch('/api/queue', { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) {
          const { rows } = await res.json();
          const row = Array.isArray(rows) ? rows.find((r: any) => r.booking_id === target.id) : null;
          if (row?.details) latestDetails = { ...latestDetails, ...row.details, status: row.status };
        }
      }
    } catch {}

    const alreadyMine = actor === 'driver' ? Boolean(latestDetails.driverEndConfirmed) : Boolean(latestDetails.hostEndConfirmed);
    const otherConfirmed = actor === 'driver' ? Boolean(latestDetails.hostEndConfirmed) : Boolean(latestDetails.driverEndConfirmed);

    if (alreadyMine && !otherConfirmed) {
      return {
        completed: false,
        waitingMessage: actor === 'driver'
          ? 'Waiting for Hub Owner: The hub owner has not clicked End Session yet.'
          : 'Waiting for EV Driver: The driver has not clicked End Session yet.',
      };
    }

    const patch: Record<string, any> = actor === 'driver'
      ? { driverEndConfirmed: true, driverEndBatteryPct: cleanEndPct }
      : { hostEndConfirmed: true, hostEndBatteryPct: cleanEndPct };

    if (otherConfirmed) {
      const endedAt = new Date().toISOString();
      const startedAtMs = target.activeSession?.startedAt ? Date.parse(target.activeSession.startedAt) : Date.now();
      const elapsedHours = Math.max(0.01, Number(((Date.now() - startedAtMs) / 3_600_000).toFixed(2)));
      const finalEndPct = actor === 'driver'
        ? cleanEndPct
        : Number(latestDetails.driverEndBatteryPct ?? cleanEndPct);
      const pctDelta = Math.max(0, finalEndPct - startPct);
      const capacityKwh = target.driverBatteryCapacityKwh || 40;
      const charger = chargers.find(c => c.id === target.chargerId);
      const maxPowerKw = charger?.powerKw || target.activeSession?.flowRateKw || 22;

      // Real calculation from % charged * vehicle battery capacity (bounded by charger power * elapsed time if % > 0)
      const deliveredKwh = Number(((pctDelta / 100) * capacityKwh).toFixed(2));
      const rate = charger?.priceRate ?? 18;
      const subtotal = charger?.pricingType === 'per-hour'
        ? Number((elapsedHours * rate).toFixed(2))
        : charger?.pricingType === 'flat'
          ? Number(rate.toFixed(2))
          : Number((deliveredKwh * rate).toFixed(2));
      const platformFee = Number((subtotal * 0.10).toFixed(2));
      const totalAmount = Number((subtotal + platformFee).toFixed(2));

      const completedSession = {
        ...(target.activeSession || { startedAt: new Date(startedAtMs).toISOString(), flowRateKw: maxPowerKw }),
        endedAt,
        startBatteryPct: startPct,
        endBatteryPct: finalEndPct,
        batteryPercentage: finalEndPct,
        currentKwh: deliveredKwh,
        currentCost: totalAmount,
        flowRateKw: maxPowerKw,
      };

      patch.activeSession = completedSession;
      patch.durationHours = elapsedHours;
      patch.estimatedKwh = deliveredKwh;
      patch.totalAmount = totalAmount;
      patch.platformFee = platformFee;

      setBookings(prev => prev.map(b => b.id === target.id ? { ...b, ...patch, status: 'completed' } : b));
      updateChargerStatus(target.chargerId, 'available');
      void updateSharedQueue('PATCH', { bookingId: target.id, status: 'completed', detailsPatch: patch }).catch(() => undefined);

      setNotifications(prev => [
        {
          id: `notif-${Date.now()}`,
          title: 'Session Completed (Both Parties Confirmed)',
          desc: `${target.chargerTitle}: ${startPct}% → ${finalEndPct}% (${deliveredKwh} kWh in ${elapsedHours}h). Total: ${formatCurrency(totalAmount)}.`,
          time: 'Just now',
          read: false,
        },
        ...prev
      ]);
      return { completed: true };
    }

    setBookings(prev => prev.map(b => b.id === target.id ? { ...b, ...patch } : b));
    void updateSharedQueue('PATCH', { bookingId: target.id, detailsPatch: patch }).catch(() => undefined);
    return {
      completed: false,
      waitingMessage: actor === 'driver'
        ? 'Your end request is recorded. Waiting for the hub owner to click End Session.'
        : 'Your end request is recorded. Waiting for the driver to click End Session.',
    };
  };

  const submitManualPayment = (kind: ManualPaymentRequest['kind'], amount: number, targetId?: string, plan?: ManualPaymentRequest['plan']) => {
    if (!currentUser || amount <= 0) return;
    const request: ManualPaymentRequest = { id: `PAY-${Date.now()}`, userId: currentUser.id, userName: currentUser.name, userEmail: currentUser.email, kind, amount, targetId, plan, status: 'pending', createdAt: new Date().toISOString() };
    setPaymentRequests(prev => [request, ...prev]);
    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Payment sent for admin review',
        desc: `${formatCurrency(amount)} is pending manual verification. No gateway payment was taken.`,
        time: 'Just now',
        read: false
      },
      ...prev
    ]);
  };

  const reviewManualPayment = (id: string, approved: boolean) => {
    const request = paymentRequests.find(item => item.id === id && item.status === 'pending');
    if (!request || currentUser?.role !== 'supervisor') return;
    setPaymentRequests(prev => prev.map(item => item.id === id ? { ...item, status: approved ? 'verified' : 'rejected' } : item));
    if (approved) {
      if (request.kind === 'wallet_topup' || request.kind === 'subscription') {
        void (async () => {
          const token = await getCloudToken();
          if (!token) return;
          await fetch('/api/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({
              action: 'credit_payment',
              targetUserId: request.userId,
              kind: request.kind,
              amount: request.amount,
              plan: request.plan,
            }),
          });
        })().catch(err => console.warn('Payment credit sync failed:', err));
      }
      if (currentUser.id === request.userId) {
        if (request.kind === 'wallet_topup') setCurrentUser(prev => prev ? { ...prev, walletBalance: prev.walletBalance + request.amount } : prev);
        if (request.kind === 'subscription' && request.plan) {
          const expires = new Date();
          if (request.plan === 'monthly') expires.setMonth(expires.getMonth() + 1);
          if (request.plan === 'quarterly') expires.setMonth(expires.getMonth() + 3);
          if (request.plan === 'annual') expires.setFullYear(expires.getFullYear() + 1);
          setCurrentUser(prev => prev ? { ...prev, subscriptionTier: request.plan, subscriptionExpiresAt: expires.toISOString() } : prev);
        }
      }
    }
    if (request.kind === 'booking' && request.targetId) setBookings(prev => prev.map(b => b.id === request.targetId ? { ...b, paymentStatus: approved ? 'paid' : 'refunded' } : b));
    if (request.kind === 'battery_delivery' && request.targetId) {
      if (approved) setBatteryDeliveries(prev => prev.map(d => d.id === request.targetId ? { ...d, status: 'pending' } : d));
      else setBatteryDeliveries(prev => prev.filter(d => d.id !== request.targetId));
    }
    setNotifications(prev => [{ id: `notif-${Date.now()}`, title: approved ? 'Manual payment verified' : 'Manual payment declined', desc: `${request.id}: ${formatCurrency(request.amount)} ${approved ? 'approved by admin' : 'rejected by admin'}.`, time: 'Just now', read: false }, ...prev]);
  };

  const topUpWallet = (amount: number) => submitManualPayment('wallet_topup', amount);

  const sendChatMessage = (bookingId: string, text: string) => {
    if (!currentUser) return;
    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      bookingId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: currentUser.role,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setChatMessages(prev => [...prev, newMsg]);
  };

  const resolveDispute = (disputeId: string) => {
    setDisputes(prev => prev.map(d => d.id === disputeId ? { ...d, status: 'resolved' } : d));
  };

  // Battery Delivery Feature
  const requestBatteryDelivery = (data: Omit<BatteryDeliveryRequest, 'id' | 'createdAt' | 'status'>): BatteryDeliveryRequest => {
    const newReq: BatteryDeliveryRequest = {
      ...data,
      id: `BAT-${Math.floor(1000 + Math.random() * 9000)}`,
      status: 'pending',
      createdAt: 'Just now',
    };

    setBatteryDeliveries(prev => [newReq, ...prev]);
    submitManualPayment('battery_delivery', data.totalCost, newReq.id);

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Emergency Battery Delivery Requested',
        desc: `Dispatch request for ${data.batterySpec} sent to ${data.hubName}. Estimated arrival in ~${data.etaMinutes} mins.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);

    return newReq;
  };

  const dispatchBatteryDelivery = (requestId: string, deliveryPartnerName: string = 'Express Evio Delivery Rider') => {
    setBatteryDeliveries(prev => prev.map(r => r.id === requestId ? { ...r, status: 'dispatched', deliveryPartnerName } : r));
    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Battery Dispatched to Vehicle',
        desc: `Order #${requestId} is out for delivery with ${deliveryPartnerName}.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);
  };

  const completeBatteryDelivery = (requestId: string) => {
    const req = batteryDeliveries.find(r => r.id === requestId);
    if (req && currentUser && currentUser.role === 'hub') {
      // Credit hub operator with swap fee
      setCurrentUser({ ...currentUser, walletBalance: currentUser.walletBalance + req.totalCost });
    }
    setBatteryDeliveries(prev => prev.map(r => r.id === requestId ? { ...r, status: 'delivered' } : r));
    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Battery Swap Successfully Completed',
        desc: `Order #${requestId} fresh battery safely installed into vehicle.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);
  };

  const cancelBatteryDelivery = (requestId: string) => {
    const req = batteryDeliveries.find(r => r.id === requestId);
    if (req && currentUser && currentUser.id === req.driverId) {
      // Refund driver
      setCurrentUser({ ...currentUser, walletBalance: currentUser.walletBalance + req.totalCost });
    }
    setBatteryDeliveries(prev => prev.map(r => r.id === requestId ? { ...r, status: 'cancelled' } : r));
  };

  // Franchise Feature
  const submitFranchiseApplication = (app: Omit<FranchiseApplication, 'id' | 'createdAt' | 'status'>): FranchiseApplication => {
    const newApp: FranchiseApplication = {
      ...app,
      id: `FRAN-${Date.now().toString().slice(-4)}`,
      status: 'submitted',
      createdAt: new Date().toISOString().split('T')[0],
    };

    setFranchiseApplications(prev => [newApp, ...prev]);

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Franchise Hub Application Submitted',
        desc: `Application for ${app.city} (${app.packageType.toUpperCase()} Hub) sent to Supervisor for bulk hardware pricing approval.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);

    return newApp;
  };

  const updateFranchiseStatus = (id: string, status: FranchiseApplication['status']) => {
    setFranchiseApplications(prev => prev.map(a => a.id === id ? { ...a, status } : a));
    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: `Franchise Application ${status.toUpperCase()}`,
        desc: `Franchise order #${id} has been marked as ${status} by the Supervisor.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);
  };

  const quoteFranchiseApplication = (id: string, quotedRate: number, supervisorNotes: string) => {
    setFranchiseApplications(prev => prev.map(a => a.id === id ? {
      ...a,
      status: 'quotation-sent',
      quotedRate,
      supervisorNotes,
    } : a));
    const target = franchiseApplications.find(a => a.id === id);
    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Wholesale Quotation Dispatched to Applicant',
        desc: `Supervisor quoted ₹${quotedRate.toLocaleString('en-IN')} for ${target?.applicantName || 'Applicant'} (${target?.packageType.toUpperCase()} Hub) in ${target?.city}.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);
  };

  // Peer-to-Peer V2V Reverse Charging
  const createV2VRequest = (data: Omit<V2VReverseChargeRequest, 'id' | 'createdAt' | 'status'>): V2VReverseChargeRequest => {
    const newReq: V2VReverseChargeRequest = {
      ...data,
      id: `V2V-${Math.floor(1000 + Math.random() * 9000)}`,
      status: 'broadcasting',
      createdAt: 'Just now',
    };

    setV2vRequests(prev => [newReq, ...prev]);

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'Highway V2V Reverse Charge SOS Broadcasted',
        desc: `Emergency SOS sent to passing EVs on ${data.location.highwayName}. Requesting ${data.requestedKwh} kWh at ${formatCurrency(data.offeredPayout)}.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);

    return newReq;
  };

  const acceptV2VRequest = (requestId: string, donorDriverId: string, donorDriverName: string, donorVehicle: string) => {
    setV2vRequests(prev => prev.map(r => r.id === requestId ? {
      ...r,
      status: 'accepted',
      donorDriverId,
      donorDriverName,
      donorVehicle,
    } : r));

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'V2V Rescue Mission Accepted',
        desc: `${donorDriverName} (${donorVehicle}) is approaching your highway location with bidirectional charging cable.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);
  };

  const startV2VTransfer = (requestId: string) => {
    setV2vRequests(prev => prev.map(r => r.id === requestId ? { ...r, status: 'transferring' } : r));

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'V2V Reverse Charge Transfer Started',
        desc: `Bidirectional DC/AC cable locked. Delivering emergency energy at 11 kW.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);
  };

  const completeV2VTransfer = (requestId: string, transferredKwh: number) => {
    const req = v2vRequests.find(r => r.id === requestId);
    if (req && req.donorDriverId && currentUser && currentUser.id === req.donorDriverId) {
      setCurrentUser({ ...currentUser, walletBalance: currentUser.walletBalance + req.offeredPayout });
    }

    setV2vRequests(prev => prev.map(r => r.id === requestId ? { ...r, status: 'completed', transferredKwh } : r));

    setNotifications(prev => [
      {
        id: `notif-${Date.now()}`,
        title: 'V2V Reverse Charging Completed',
        desc: `Transferred ${transferredKwh} kWh successfully. Reward of ${formatCurrency(req?.offeredPayout || 450)} settled.`,
        time: 'Just now',
        read: false,
      },
      ...prev
    ]);
  };

  const sendDirectV2VRequest = (driverId: string, requestedKwh: number, payout: number): V2VReverseChargeRequest => {
    const targetDriver = onlineDrivers.find(d => d.id === driverId);
    return createV2VRequest({
      strandedDriverId: currentUser?.id || 'usr-driver-demo',
      strandedDriverName: currentUser?.name || 'Stranded EV Driver',
      strandedDriverPhone: currentUser?.phone || '+91 99887-76655',
      strandedVehicle: currentUser?.vehicle ? `${currentUser.vehicle.make} ${currentUser.vehicle.model}` : 'Tata Nexon EV Max',
      location: {
        lat: userCoords[0],
        lng: userCoords[1],
        highwayName: `NH-48 Corridor (Directed to ${targetDriver ? targetDriver.name : 'Active Driver'} at ${targetDriver ? targetDriver.vehicle : 'Passing EV'})`,
      },
      currentSoc: 4,
      requestedKwh,
      offeredPayout: payout,
    });
  };

  const cancelV2VRequest = (requestId: string) => {
    setV2vRequests(prev => prev.map(r => r.id === requestId ? { ...r, status: 'cancelled' } : r));
  };

  const markNotificationsAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        loginUser,
        loginWithCredentials,
        registerAccount,
        logoutUser,
        role,
        switchRole,
        userCoords,
        setUserCoords,
        currency,
        setCurrency,
        formatCurrency,
        chargers,
        chargersLoading,
        loadSeedChargers,
        clearAllChargers,
        addChargerListing,
        deleteCharger,
        updateChargerStatus,
        updateChargerSmartSocket,
        approveChargerListing,
        rejectChargerListing,
        toggleHostVacation,
        autoAcceptBookings,
        toggleAutoAcceptBookings,
        bookings,
        createBooking,
        fetchOccupiedSlots,
        acceptBookingRequest,
        declineBookingRequest,
        startChargingSession,
        activeBooking,
        stopActiveSession,
        topUpWallet,
        chatMessages,
        sendChatMessage,
        disputes,
        resolveDispute,
        batteryDeliveries,
        requestBatteryDelivery,
        dispatchBatteryDelivery,
        completeBatteryDelivery,
        cancelBatteryDelivery,
        franchiseApplications,
        submitFranchiseApplication,
        updateFranchiseStatus,
        quoteFranchiseApplication,
        v2vRequests,
        createV2VRequest,
        acceptV2VRequest,
        startV2VTransfer,
        completeV2VTransfer,
        cancelV2VRequest,
        onlineDrivers,
        sendDirectV2VRequest,
        heatmapZones,
        notifications,
        paymentRequests,
        submitManualPayment,
        reviewManualPayment,
        toggleSavedCharger,
        rateBooking,
        sharedQueue,
        markNotificationsAsRead,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};



