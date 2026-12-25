import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ChargerListing } from '../../types';
import { LiveMap } from '../Map/LiveMap';
import { HeatmapView } from '../Map/HeatmapView';
import { DiscoveryFilters, FilterState } from './DiscoveryFilters';
import { ChargerCard } from './ChargerCard';
import { ChargerDetailModal } from './ChargerDetailModal';
import { Database, PlusCircle, AlertCircle, Truck, Repeat, Radio, Activity } from 'lucide-react';

interface DriverViewProps {
  onOpenActiveSession: () => void;
  onNavigateToBookings?: () => void;
  onOpenBatteryDelivery?: () => void;
  onOpenV2V?: () => void;
  onOpenFranchise?: () => void;
}

export const DriverView: React.FC<DriverViewProps> = ({ 
  onOpenActiveSession,
  onNavigateToBookings,
  onOpenBatteryDelivery,
  onOpenV2V,
  onOpenFranchise,
}) => {
  const { chargers, chargersLoading, userCoords, setUserCoords, currentUser } = useApp();
  const [savedOnly, setSavedOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(12);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('evio_recent_searches') || '[]'); } catch { return []; } });

  const [selectedCharger, setSelectedCharger] = useState<ChargerListing | null>(null);
  const [bookingModalCharger, setBookingModalCharger] = useState<ChargerListing | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  // Auto-detect location on dashboard mount so the map drops a pin right at user's location
  React.useEffect(() => {
    if ('geolocation' in navigator) {
      setIsLocating(true);
      navigator.geolocation.getCurrentPosition(
        pos => {
          setUserCoords([pos.coords.latitude, pos.coords.longitude]);
          setIsLocating(false);
        },
        () => {
          // Fallback location
          setIsLocating(false);
        },
        { timeout: 8000 }
      );
    }
  }, []);

  const [filters, setFilters] = useState<FilterState>({
    searchQuery: '',
    selectedConnectors: [],
    selectedPowerTier: 'all',
    availableOnly: false,
    maxPrice: 50,
    selectedAmenities: [],
    sortBy: 'nearest',
    viewMode: 'map',
    radiusKm: 25,
  });
  const [debouncedQuery, setDebouncedQuery] = useState('');
  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(filters.searchQuery.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [filters.searchQuery]);

  React.useEffect(() => {
    setVisibleCount(12);
  }, [debouncedQuery, filters.selectedConnectors, filters.selectedPowerTier, filters.availableOnly, filters.radiusKm, filters.sortBy, savedOnly]);

  React.useEffect(() => {
    const query = filters.searchQuery.trim();
    if (!query) return;
    const timer = window.setTimeout(() => setRecentSearches(previous => {
      const next = [query, ...previous.filter(item => item.toLowerCase() !== query.toLowerCase())].slice(0, 5);
      localStorage.setItem('evio_recent_searches', JSON.stringify(next));
      return next;
    }), 900);
    return () => window.clearTimeout(timer);
  }, [filters.searchQuery]);

  const handleLocateMe = () => {
    if ('geolocation' in navigator) {
      setIsLocating(true);
      navigator.geolocation.getCurrentPosition(
        pos => {
          setUserCoords([pos.coords.latitude, pos.coords.longitude]);
          setIsLocating(false);
        },
        err => {
          setIsLocating(false);
          alert('Could not acquire GPS coordinates. Please ensure location permissions are enabled in your browser.');
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    } else {
      alert('Geolocation is not supported by your browser.');
    }
  };

  const filteredChargers = useMemo(() => {
    const distanceBetween = (aLat: number, aLng: number, bLat: number, bLng: number) => {
      const rad = (n: number) => n * Math.PI / 180;
      const dLat = rad(bLat - aLat); const dLng = rad(bLng - aLng);
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
      return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    };
    return chargers
      .filter(c => {
        if (savedOnly && !currentUser?.savedChargerIds?.includes(c.id)) return false;
        if (c.listingStatus !== 'live') return false;
        if (distanceBetween(userCoords[0], userCoords[1], c.lat, c.lng) > filters.radiusKm) return false;

        if (debouncedQuery) {
          const q = debouncedQuery.toLowerCase();
          const matchTitle = c.title.toLowerCase().includes(q);
          const matchAddr = c.approxAddress.toLowerCase().includes(q);
          if (!matchTitle && !matchAddr) return false;
        }

        if (filters.selectedConnectors.length > 0) {
          const hasMatchingConnector = filters.selectedConnectors.some(conn =>
            c.connectorTypes.includes(conn)
          );
          if (!hasMatchingConnector) return false;
        }

        if (filters.selectedPowerTier !== 'all') {
          if (c.powerTier !== filters.selectedPowerTier) return false;
        }

        if (filters.availableOnly && c.status !== 'available') {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (filters.sortBy === 'nearest') return distanceBetween(userCoords[0], userCoords[1], a.lat, a.lng) - distanceBetween(userCoords[0], userCoords[1], b.lat, b.lng);
        if (filters.sortBy === 'cheapest') {
          return a.priceRate - b.priceRate;
        }
        if (filters.sortBy === 'rating') {
          return b.hostRating - a.hostRating;
        }
        if (filters.sortBy === 'power') {
          return b.powerKw - a.powerKw;
        }
        return 0;
      });
  }, [chargers, filters.selectedConnectors, filters.selectedPowerTier, filters.availableOnly, filters.radiusKm, filters.sortBy, debouncedQuery, userCoords, savedOnly, currentUser?.savedChargerIds]);

  const paginatedChargers = useMemo(() => filteredChargers.slice(0, visibleCount), [filteredChargers, visibleCount]);

  return (
    <div className="space-y-5">
      
      {/* Quick SOS & Battery Services Banner */}
      <div className="driver-quick-services grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div 
          onClick={onOpenBatteryDelivery}
          className="bg-white border border-[#BAE6FD] hover:border-[#0284C7] p-3.5 rounded-xl shadow-xs flex items-center justify-between cursor-pointer transition-all group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center text-[#0284C7] group-hover:bg-[#0284C7] group-hover:text-white transition-all">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-mono font-bold text-[#0F172A] block group-hover:text-[#0284C7]">
                Doorstep Swappable Battery Delivery
              </span>
            </div>
          </div>
          <span className="text-xs font-mono font-bold text-[#0284C7] group-hover:translate-x-1 transition-transform">
            Order &rarr;
          </span>
        </div>

        <div 
          onClick={onOpenV2V}
          className="bg-white border border-[#FECDD3] hover:border-[#E11D48] p-3.5 rounded-xl shadow-xs flex items-center justify-between cursor-pointer transition-all group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] flex items-center justify-center text-[#E11D48] group-hover:bg-[#E11D48] group-hover:text-white transition-all">
              <Repeat className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-mono font-bold text-[#0F172A] block group-hover:text-[#E11D48]">
                Highway V2V Reverse Charge SOS
              </span>
            </div>
          </div>
          <span className="text-xs font-mono font-bold text-[#E11D48] group-hover:translate-x-1 transition-transform">
            Request &rarr;
          </span>
        </div>
      </div>

      {/* Discovery Filters Bar */}
      <button type="button" aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)} className="rounded-xl border border-[#D7D1C5] bg-white px-4 py-2 text-sm font-semibold">{savedOnly ? 'Show all chargers' : `Saved chargers (${currentUser?.savedChargerIds?.length || 0})`}</button>
      <DiscoveryFilters
        filters={filters}
        setFilters={setFilters}
        onLocateMe={handleLocateMe}
        isLocating={isLocating}
        totalResults={filteredChargers.length}
      />
      {recentSearches.length > 0 && <div className="flex flex-wrap items-center gap-2 text-xs"><span>Recent searches</span>{recentSearches.map(query => <button key={query} onClick={() => setFilters(previous => ({ ...previous, searchQuery: query }))} className="rounded-full border px-3 py-1.5">{query}</button>)}<button onClick={() => { setRecentSearches([]); localStorage.removeItem('evio_recent_searches'); }} className="underline">Clear</button></div>}

      {/* Main Content: Heatmap, Map or List */}
      {filters.viewMode === 'heatmap' ? (
        <HeatmapView onOpenFranchise={onOpenFranchise} />
      ) : filters.viewMode === 'map' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[580px]">
          
          {/* Left Column: 4-Cols Scrollable Results List */}
          <div className="mobile-station-list lg:col-span-5 xl:col-span-4 space-y-4 max-h-[700px] overflow-y-auto pr-1">
            {chargersLoading && filteredChargers.length === 0 ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="bg-white border border-[#BAE6FD] rounded-card p-5 space-y-3 animate-pulse">
                  <div className="h-44 rounded-xl bg-[#E2E8F0]" />
                  <div className="h-4 w-3/4 rounded bg-[#E2E8F0]" />
                  <div className="h-3 w-1/2 rounded bg-[#E2E8F0]" />
                </div>
              ))
            ) : filteredChargers.length === 0 ? (
              <div className="bg-white border border-[#BAE6FD] rounded-card p-8 text-center text-xs text-[#64748B] space-y-3 font-mono shadow-sm">
                <AlertCircle className="w-8 h-8 text-[#0284C7] mx-auto opacity-70" />
                <p className="font-bold text-[#0F172A] text-sm">0 Stations Active in Radius</p>
                <p className="font-sans text-[11px] leading-relaxed">No charging stations were found nearby. Try a wider search radius or another location.</p>
              </div>
            ) : (
              <>
                {paginatedChargers.map(charger => (
                  <ChargerCard
                    key={charger.id}
                    charger={charger}
                    isSelected={selectedCharger?.id === charger.id}
                    onSelect={chg => setSelectedCharger(chg)}
                    onBook={chg => setBookingModalCharger(chg)}
                    distanceKm={Number((Math.sqrt(Math.pow(charger.lat - userCoords[0], 2) + Math.pow(charger.lng - userCoords[1], 2)) * 111).toFixed(1))}
                  />
                ))}
                {visibleCount < filteredChargers.length && (
                  <button
                    type="button"
                    onClick={() => setVisibleCount(c => c + 12)}
                    className="w-full py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-mono font-bold text-[#0F172A] hover:border-[#0284C7]"
                  >
                    Load more stations ({filteredChargers.length - visibleCount} remaining)
                  </button>
                )}
              </>
            )}
          </div>

          {/* Right Column: 8-Cols Live Leaflet Map */}
          <div className="mobile-discovery-map lg:col-span-7 xl:col-span-8 min-h-[500px] lg:min-h-full">
            <LiveMap
              chargers={filteredChargers}
              selectedCharger={selectedCharger}
              onSelectCharger={chg => setSelectedCharger(chg)}
              userCoords={userCoords}
              radiusKm={filters.radiusKm}
            />
          </div>

        </div>
      ) : (
        /* List View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {chargersLoading && filteredChargers.length === 0 ? (
            Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="bg-white border border-[#BAE6FD] rounded-card p-5 space-y-3 animate-pulse">
                <div className="h-44 rounded-xl bg-[#E2E8F0]" />
                <div className="h-4 w-3/4 rounded bg-[#E2E8F0]" />
                <div className="h-3 w-1/2 rounded bg-[#E2E8F0]" />
              </div>
            ))
          ) : filteredChargers.length === 0 ? (
            <div className="col-span-3 bg-white border border-[#BAE6FD] rounded-card p-12 text-center text-xs text-[#64748B] font-mono shadow-sm">
              0 charging stations registered.
            </div>
          ) : (
            <>
              {paginatedChargers.map(charger => (
                <ChargerCard
                  key={charger.id}
                  charger={charger}
                  isSelected={selectedCharger?.id === charger.id}
                  onSelect={chg => setSelectedCharger(chg)}
                  onBook={chg => setBookingModalCharger(chg)}
                />
              ))}
              {visibleCount < filteredChargers.length && (
                <div className="col-span-full flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount(c => c + 12)}
                    className="px-6 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-mono font-bold text-[#0F172A] hover:border-[#0284C7]"
                  >
                    Load more stations ({filteredChargers.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Detail & Booking Modal */}
      {bookingModalCharger && (
        <ChargerDetailModal
          charger={bookingModalCharger}
          onClose={() => setBookingModalCharger(null)}
          onBookingSuccess={() => {
            setBookingModalCharger(null);
            if (onNavigateToBookings) {
              onNavigateToBookings();
            }
          }}
        />
      )}

    </div>
  );
};
