import React, { useEffect, useState } from 'react';
import { 
  X, 
  Zap, 
  MapPin, 
  ShieldCheck, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  Wallet, 
  CreditCard, 
  Smartphone, 
  Info,
  Car,
  Check,
  Navigation,
  Building2,
  Home,
  Briefcase,
  ShoppingBag,
  Hotel
} from 'lucide-react';
import { ChargerListing } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  OccupiedSlot,
  countOverlappingSlots,
  formatSlotLabel,
  toLocalDateInput,
  toLocalTimeInput,
} from '../../utils/slotUtils';

interface ChargerDetailModalProps {
  charger: ChargerListing;
  onClose: () => void;
  onBookingSuccess: () => void;
}

export const ChargerDetailModal: React.FC<ChargerDetailModalProps> = ({
  charger,
  onClose,
  onBookingSuccess,
}) => {
  const { currentUser, bookings, formatCurrency, createBooking, fetchOccupiedSlots, topUpWallet } = useApp();

  const defaultStart = React.useMemo(() => {
    const d = new Date();
    d.setMinutes(Math.ceil(d.getMinutes() / 30) * 30, 0, 0);
    if (d.getTime() <= Date.now()) d.setMinutes(d.getMinutes() + 30);
    return d;
  }, []);

  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [selectedDuration, setSelectedDuration] = useState<number>(1.0);
  const [slotDate, setSlotDate] = useState<string>(() => toLocalDateInput(defaultStart));
  const [slotTime, setSlotTime] = useState<string>(() => toLocalTimeInput(defaultStart));
  const [occupiedSlots, setOccupiedSlots] = useState<OccupiedSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<'wallet' | 'upi' | 'card'>('wallet');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingComplete, setBookingComplete] = useState(false);
  const [bookingAutoConfirmed, setBookingAutoConfirmed] = useState(false);
  const [confirmedSlotLabel, setConfirmedSlotLabel] = useState<string>('');
  const [nearbyPhoto, setNearbyPhoto] = useState<{ id: string; url: string; distanceMeters: number; creatorName: string } | null>(null);

  useEffect(() => {
    if (charger.isPublicStation) return;
    let active = true;
    setLoadingSlots(true);
    fetchOccupiedSlots(charger.id)
      .then(slots => { if (active) setOccupiedSlots(slots); })
      .finally(() => { if (active) setLoadingSlots(false); });
    return () => { active = false; };
  }, [charger.id, charger.isPublicStation]);

  const allOccupiedSlots = React.useMemo(() => {
    const map = new Map<string, OccupiedSlot>();
    for (const s of occupiedSlots) map.set(s.bookingId, s);
    for (const b of bookings) {
      if (b.chargerId === charger.id && ['requested', 'confirmed', 'active'].includes(b.status) && !map.has(b.id)) {
        map.set(b.id, {
          bookingId: b.id,
          chargerId: b.chargerId,
          status: b.status,
          isMine: b.driverId === currentUser?.id,
          startTime: b.startTime,
          endTime: b.endTime,
          durationHours: b.durationHours,
          slotStartIso: b.slotStartIso,
          slotEndIso: b.slotEndIso,
        });
      }
    }
    return Array.from(map.values());
  }, [occupiedSlots, bookings, charger.id, currentUser?.id]);

  const selectedStartDate = React.useMemo(() => {
    const parsed = new Date(`${slotDate}T${slotTime}:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }, [slotDate, slotTime]);

  const selectedEndDate = React.useMemo(() => {
    if (!selectedStartDate) return null;
    return new Date(selectedStartDate.getTime() + selectedDuration * 3600 * 1000);
  }, [selectedStartDate, selectedDuration]);

  const formattedSlot = React.useMemo(() => {
    if (!selectedStartDate || !selectedEndDate) return { startLabel: 'Select date & time', endLabel: '' };
    return formatSlotLabel(selectedStartDate, selectedEndDate);
  }, [selectedStartDate, selectedEndDate]);

  const maxBays = Math.max(1, charger.simultaneousSlots || 1);
  const overlappingSlots = React.useMemo(() => {
    if (!selectedStartDate || !selectedEndDate) return [];
    return countOverlappingSlots(selectedStartDate.getTime(), selectedEndDate.getTime(), allOccupiedSlots);
  }, [selectedStartDate, selectedEndDate, allOccupiedSlots]);

  const isSlotConflict = overlappingSlots.length >= maxBays;

  const quickPresets = React.useMemo(() => {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const makePreset = (label: string, dateObj: Date, hhmm: string) => ({
      label,
      date: toLocalDateInput(dateObj),
      time: hhmm,
    });
    return [
      makePreset('Today, 02:00 PM', today, '14:00'),
      makePreset('Today, 04:30 PM', today, '16:30'),
      makePreset('Today, 07:00 PM', today, '19:00'),
      makePreset('Tomorrow, 09:30 AM', tomorrow, '09:30'),
    ];
  }, []);

  useEffect(() => {
    if (!charger.isPublicStation || charger.photos.length || !Number.isFinite(charger.lat) || !Number.isFinite(charger.lng)) return;
    let active = true;
    fetch(`/api/mapillary?lat=${encodeURIComponent(charger.lat)}&lng=${encodeURIComponent(charger.lng)}`)
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (active && data?.images?.[0]) setNearbyPhoto(data.images[0]); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [charger.id, charger.isPublicStation, charger.lat, charger.lng, charger.photos.length]);

  const userConnector = currentUser?.vehicle?.connector || 'Type 2';
  const isCompatible = charger.connectorTypes.length > 0 && charger.connectorTypes.includes(userConnector);

  const estimatedKwh = Math.min(
    currentUser?.vehicle?.batteryCapacity || 60,
    Number((charger.powerKw * selectedDuration * 0.85).toFixed(1))
  );

  const subtotal = charger.pricingType === 'per-kwh' 
    ? Number((estimatedKwh * charger.priceRate).toFixed(2))
    : Number((selectedDuration * charger.priceRate).toFixed(2));

  const platformFee = Number((subtotal * 0.10).toFixed(2));
  const totalAmount = Number((subtotal + platformFee).toFixed(2));

  const handleBook = async () => {
    setBookingError(null);
    if (!selectedStartDate || !selectedEndDate) {
      setBookingError('Please select a valid date and start time.');
      return;
    }

    // Re-check latest occupied slots from database before submitting
    setIsSubmitting(true);
    const latestSlots = await fetchOccupiedSlots(charger.id);
    setOccupiedSlots(latestSlots);
    const mergedMap = new Map<string, OccupiedSlot>();
    for (const s of latestSlots) mergedMap.set(s.bookingId, s);
    for (const s of allOccupiedSlots) if (!mergedMap.has(s.bookingId)) mergedMap.set(s.bookingId, s);
    const conflicts = countOverlappingSlots(
      selectedStartDate.getTime(),
      selectedEndDate.getTime(),
      Array.from(mergedMap.values())
    );
    if (conflicts.length >= maxBays) {
      setIsSubmitting(false);
      setBookingError('Someone has already booked this slot. Please choose another date or time.');
      return;
    }

    const { startLabel, endLabel } = formatSlotLabel(selectedStartDate, selectedEndDate);
    const result = createBooking(
      charger,
      startLabel,
      endLabel,
      selectedDuration,
      estimatedKwh,
      paymentMethod,
      selectedStartDate.toISOString(),
      selectedEndDate.toISOString()
    );

    setIsSubmitting(false);

    if (result.success) {
      setConfirmedSlotLabel(startLabel);
      setBookingAutoConfirmed(result.booking?.status === 'confirmed');
      setBookingComplete(true);
    } else {
      setBookingError(result.error || 'Failed to submit booking request.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in font-sans">
      <div className="bg-white rounded-2xl border border-[#BAE6FD] max-w-4xl w-full overflow-hidden shadow-2xl my-auto">
        
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-[#BAE6FD] bg-[#F8FAFC] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              charger.isPublicStation ? 'bg-[#F3E8FF] text-[#7C3AED]' : 'bg-[#E0F2FE] text-[#0284C7]'
            }`}>
              <Zap className="w-4 h-4 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-base text-[#0F172A]">{charger.title}</h2>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider ${
                  charger.isPublicStation 
                    ? 'bg-[#F3E8FF] text-[#7C3AED] border border-[#D8B4FE]' 
                    : 'bg-[#E0F2FE] text-[#0284C7] border border-[#BAE6FD]'
                }`}>
                  {charger.isPublicStation ? 'Public Station' : 'EVIO Hub'}
                </span>
                {charger.locationType && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]">
                    {charger.locationType}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#64748B] font-mono mt-0.5">{charger.approxAddress}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-[#CBD5E1] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] flex items-center justify-center transition-colors shadow-xs"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {bookingComplete ? (
          <div className="booking-success mx-auto max-w-xl px-6 py-12 text-center sm:py-16">
            <div className="receipt-mark relative mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-[#E8F2D2]">
              <span className="receipt-mark-ring absolute inset-0 rounded-full border-2 border-[#A3E635]" />
              <CheckCircle2 className="h-12 w-12 text-[#1C1917]" />
            </div>
            <img src="/icons/evio.svg" alt="EVIO" className="mx-auto mb-4 h-10 w-10 rounded-xl" />
            <p className="text-xs font-bold uppercase tracking-[.2em] text-[#687A32]">{bookingAutoConfirmed ? 'Slot confirmed' : 'Request submitted'}</p>
            <h3 className="mt-2 text-3xl font-semibold tracking-tight text-[#1C1917]">{bookingAutoConfirmed ? 'You’re on the schedule.' : 'Your request is in.'}</h3>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#625F56]">{bookingAutoConfirmed ? 'The host has auto-confirmed your selected time.' : 'The hub host needs to approve the selected time. You can follow its status in My Sessions.'}</p>
            <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-[#D7D1C5] bg-[#F8F6F0] p-4 text-left text-sm">
              <div className="flex justify-between gap-4"><span className="text-[#716E65]">Station</span><strong className="text-right text-[#1C1917]">{charger.title}</strong></div>
              <div className="mt-2 flex justify-between gap-4"><span className="text-[#716E65]">Time</span><strong className="text-right text-[#1C1917]">{confirmedSlotLabel || formattedSlot.startLabel}</strong></div>
              <div className="mt-2 flex justify-between gap-4"><span className="text-[#716E65]">Estimate</span><strong className="text-[#1C1917]">{formatCurrency(totalAmount)}</strong></div>
            </div>
            <p className="mt-4 text-xs text-[#716E65]">Payment is a local demo simulation. No external payment was processed.</p>
            <button onClick={onBookingSuccess} className="mt-7 inline-flex items-center justify-center rounded-xl bg-[#1C1917] px-6 py-3 font-semibold text-[#F4F1EA] hover:bg-[#302D28]">View my sessions</button>
          </div>
        ) : <div className="grid grid-cols-1 lg:grid-cols-12 max-h-[80vh] overflow-y-auto">
          
          {/* Left Column: 7 Cols Photos & Tech Details */}
          <div className="lg:col-span-7 p-5 sm:p-6 space-y-5">
            
            {/* Main Photo & Thumbs */}
            <div className="space-y-2">
              <div className="relative h-56 sm:h-64 rounded-xl overflow-hidden bg-[#F1F5F9] border border-[#CBD5E1]">
                <img 
                  src={charger.photos[activePhotoIndex] || nearbyPhoto?.url || '/icons/charger-placeholder.svg'}
                  alt={charger.title} 
                  className="w-full h-full object-cover"
                />
                {!charger.photos.length && nearbyPhoto && <a href={`https://www.mapillary.com/app/?pKey=${encodeURIComponent(nearbyPhoto.id)}`} target="_blank" rel="noreferrer" className="absolute bottom-2 right-2 rounded-md bg-black/75 px-2 py-1 text-[10px] text-white">Image by {nearbyPhoto.creatorName} · © Mapillary · CC BY-SA</a>}
                <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg text-white font-mono text-[11px] border border-white/20">
                  {charger.powerKw > 0 ? `${charger.powerKw} kW` : '—'} • {charger.connectorTypes.length ? charger.connectorTypes.join(' / ') : '—'}
                </div>
              </div>

              {charger.photos.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {charger.photos.map((url, i) => (
                    <button
                      key={i}
                      onClick={() => setActivePhotoIndex(i)}
                      className={`relative w-16 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                        activePhotoIndex === i ? 'border-[#0284C7] ring-2 ring-[#0284C7]/30' : 'border-[#CBD5E1] opacity-70'
                      }`}
                    >
                      <img src={url} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Compatibility Alert */}
            <div>
              {charger.connectorTypes.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-xs text-[#475569]">Connector information is not available for this station.</div>
              ) : isCompatible ? (
                <div className="p-3.5 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
                  <div className="text-xs">
                    <p className="font-bold text-[#0F172A] font-mono">Full Compatibility Confirmed</p>
                    <p className="text-[#475569]">
                      Your vehicle supports {userConnector}. This charger provides compatible {charger.connectorTypes.join(', ')}.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#FEF2F2] border-l-4 border-l-[#DC2626] border border-[#FECACA] flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0" />
                  <div className="text-xs">
                    <p className="font-bold text-[#DC2626] font-mono">Connector Incompatibility Warning</p>
                    <p className="text-[#B91C1C]">
                      Your vehicle requires {userConnector}. This station supplies {charger.connectorTypes.join(', ')}.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Specs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] uppercase font-mono font-bold block">Peak Output</span>
                <span className="font-mono text-base font-bold text-[#0284C7]">{charger.powerKw > 0 ? `${charger.powerKw} kW` : '—'}</span>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] uppercase font-mono font-bold block">Cable Length</span>
                <span className="font-mono text-base font-bold text-[#0F172A]">{charger.cableLengthMeters}m</span>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] uppercase font-mono font-bold block">Charge Bays</span>
                <span className="font-mono text-base font-bold text-[#0F172A]">{charger.simultaneousSlots}</span>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[10px] text-[#64748B] uppercase font-mono font-bold block">Property Type</span>
                <span className="font-mono text-base font-bold text-[#16A34A] uppercase">{charger.locationType || 'Hub'}</span>
              </div>
            </div>
            {charger.dataSources?.length ? <p className="text-[11px] text-[#64748B]">Specs from {charger.dataSources.join(' + ')}{charger.dataUpdatedAt ? ` · Dataset updated ${new Date(charger.dataUpdatedAt).toLocaleDateString()}` : ''}{charger.sourceUrl ? <> · <a href={charger.sourceUrl} target="_blank" rel="noreferrer" className="underline">Operator details</a></> : null}</p> : null}

            {/* Description & Amenities */}
            <div className="space-y-2">
              <span className="text-xs font-mono font-bold text-[#0F172A] uppercase tracking-wider block">Station Details</span>
              <p className="text-xs text-[#64748B] leading-relaxed">{charger.description}</p>
              
              <div className="flex flex-wrap gap-1.5 pt-2">
                {charger.amenities.map(a => (
                  <span key={a} className="px-2.5 py-1 rounded-lg bg-[#F0F9FF] border border-[#BAE6FD] text-[11px] font-mono text-[#0284C7]">
                    ✓ {a}
                  </span>
                ))}
              </div>
            </div>

            {/* Location & Access Note */}
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center gap-2.5 text-xs text-[#64748B]">
              <Info className="w-4 h-4 text-[#0284C7] shrink-0" />
              <span>
                <strong>Station Navigation:</strong> Exact address & gate access passcode are displayed upon booking or direct arrival.
              </span>
            </div>

          </div>

          {/* Right Column: Branching for Public Station vs EVIO Hub */}
          {charger.isPublicStation ? (
            /* Public Station: Walk-in / Drive-in Only */
            <div className="lg:col-span-5 p-6 bg-[#FAF5FF] flex flex-col justify-between space-y-6 border-l border-[#E9D5FF]">
              <div className="space-y-5">
                <div className="border-b border-[#E9D5FF] pb-4">
                  <span className="px-2.5 py-1 rounded-full bg-[#7C3AED] text-white text-[10px] font-mono font-bold inline-block mb-2 shadow-xs">
                    PUBLIC THIRD-PARTY STATION
                  </span>
                  <h3 className="text-xl font-bold text-[#0F172A]">
                    {charger.operatorBrand || 'Public Fast EV Grid'}
                  </h3>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="font-mono text-3xl font-extrabold text-[#7C3AED]">
                      {charger.priceRate > 0 ? formatCurrency(charger.priceRate) : '—'}
                    </span>
                    <span className="text-xs text-[#64748B] font-mono">
                      per kWh at terminal
                    </span>
                  </div>
                </div>

                {/* Public Station Notice */}
                <div className="p-4 rounded-xl bg-white border border-[#D8B4FE] space-y-2">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#7C3AED]">
                    <Info className="w-4 h-4 shrink-0" />
                    <span>No Advance Slot Reservation Required</span>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    This is a pre-existing public fast charging facility. Drivers can drive directly to the station bays and charge on a first-come, first-served basis.
                  </p>
                  <div className="pt-2 border-t border-[#F3E8FF] text-[11px] text-[#64748B] space-y-1">
                    <p>• <strong>Payment:</strong> RFID card, operator mobile app, or terminal UPI.</p>
                    <p>• <strong>Advance booking:</strong> Only EVIO Community Hubs support advance slot booking.</p>
                  </div>
                </div>

                {/* Exact Location & Bay Access */}
                <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] space-y-1">
                  <span className="text-[10px] font-mono font-bold text-[#64748B] uppercase block">Exact Station Bay Address</span>
                  <p className="text-xs font-bold text-[#0F172A]">{charger.exactAddress}</p>
                  <p className="text-[11px] text-[#64748B] font-mono">{charger.accessNotes}</p>
                </div>
              </div>

              {/* Direct Navigation Button */}
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${charger.lat},${charger.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-mono font-bold text-xs tracking-wider shadow-md shadow-[#7C3AED]/25 active:scale-98 transition-all flex items-center justify-center gap-2"
              >
                <Navigation className="w-4 h-4" />
                <span>NAVIGATE VIA GOOGLE MAPS / GPS</span>
              </a>
            </div>
          ) : (
            /* EVIO Community Hub: Full Slot Booking Workflow */
            <div className="lg:col-span-5 p-6 bg-[#F0F9FF] flex flex-col justify-between space-y-6 border-l border-[#BAE6FD]">
              
              <div className="space-y-5">
                
                {/* Tariff banner */}
                <div className="border-b border-[#BAE6FD] pb-4">
                  <span className="text-xs text-[#64748B] uppercase font-mono font-bold tracking-wider block mb-1">
                    Charging Rate
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-3xl font-extrabold text-[#0284C7]">
                      {formatCurrency(charger.priceRate)}
                    </span>
                    <span className="text-xs text-[#64748B] font-mono">
                      per {charger.pricingType === 'per-kwh' ? 'kWh delivered' : 'hour'}
                    </span>
                  </div>
                </div>

                {/* Arrival Slot (Custom + Quick Presets) */}
                <div className="space-y-3">
                  <label className="text-xs font-mono font-bold text-[#0F172A] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
                    <span>Select Custom Charging Slot</span>
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-[10px] font-mono font-bold text-[#475569] uppercase">
                      Date
                      <input
                        type="date"
                        value={slotDate}
                        min={toLocalDateInput(new Date())}
                        onChange={e => { setSlotDate(e.target.value); setBookingError(null); }}
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-mono text-[#0F172A] outline-none focus:border-[#0284C7]"
                      />
                    </label>
                    <label className="block text-[10px] font-mono font-bold text-[#475569] uppercase">
                      Start Time
                      <input
                        type="time"
                        value={slotTime}
                        onChange={e => { setSlotTime(e.target.value); setBookingError(null); }}
                        className="mt-1 w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-mono text-[#0F172A] outline-none focus:border-[#0284C7]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {quickPresets.map(preset => {
                      const isActive = slotDate === preset.date && slotTime === preset.time;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => { setSlotDate(preset.date); setSlotTime(preset.time); setBookingError(null); }}
                          className={`p-2 rounded-lg border text-[11px] text-left font-mono transition-all ${
                            isActive
                              ? 'bg-white border-[#0284C7] text-[#0284C7] font-bold shadow-xs'
                              : 'bg-white/80 border-[#CBD5E1] text-[#64748B] hover:text-[#0F172A]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className={`p-2.5 rounded-xl border text-xs font-mono flex items-center gap-2 ${
                    isSlotConflict
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                      : 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
                  }`}>
                    {isSlotConflict ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
                    <span>
                      {isSlotConflict
                        ? `Someone has already booked this slot (${formattedSlot.startLabel}). Please choose another time.`
                        : `Slot available: ${formattedSlot.startLabel}`}
                    </span>
                  </div>
                </div>

                {/* Duration selector */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="font-bold text-[#0F172A]">Charging Duration:</span>
                    <span className="text-[#0284C7] font-bold">{selectedDuration} hours</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {[0.5, 1.0, 1.5, 2.0, 3.0].map(dur => (
                      <button
                        key={dur}
                        type="button"
                        onClick={() => setSelectedDuration(dur)}
                        className={`flex-1 py-1.5 rounded-lg border text-xs font-mono transition-all ${
                          selectedDuration === dur
                            ? 'bg-[#0284C7] border-[#0284C7] text-white font-bold'
                            : 'bg-white border-[#CBD5E1] text-[#64748B] hover:border-[#0284C7]'
                        }`}
                      >
                        {dur}h
                      </button>
                    ))}
                  </div>
                </div>

                {/* Payment Selection */}
                <div className="space-y-2">
                  <label className="text-xs font-mono font-bold text-[#0F172A] block">Payment Method</label>
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('wallet')}
                      className={`w-full p-2.5 rounded-xl border text-xs font-mono flex items-center justify-between transition-all ${
                        paymentMethod === 'wallet' 
                          ? 'bg-white border-[#0284C7] text-[#0F172A] shadow-xs' 
                          : 'bg-white/70 border-[#CBD5E1] text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-[#0284C7]" />
                        <span>Evio Pay Wallet</span>
                      </div>
                      <span className="font-bold text-[#16A34A]">
                        {formatCurrency(currentUser?.walletBalance || 0)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('upi')}
                      className={`w-full p-2.5 rounded-xl border text-xs font-mono flex items-center justify-between transition-all ${
                        paymentMethod === 'upi' 
                          ? 'bg-white border-[#0284C7] text-[#0F172A] shadow-xs' 
                          : 'bg-white/70 border-[#CBD5E1] text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-[#0284C7]" />
                        <span>Instant UPI / Apple Pay</span>
                      </div>
                      <span className="text-[10px] text-[#64748B]">Zero Fee</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`w-full p-2.5 rounded-xl border text-xs font-mono flex items-center justify-between transition-all ${
                        paymentMethod === 'card' 
                          ? 'bg-white border-[#0284C7] text-[#0F172A] shadow-xs' 
                          : 'bg-white/70 border-[#CBD5E1] text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-[#0284C7]" />
                        <span>Credit / Debit Card</span>
                      </div>
                      <span className="text-[10px] text-[#64748B]">Visa/MC</span>
                    </button>
                  </div>
                </div>

                {/* Cost breakdown */}
                <div className="pt-3 border-t border-[#BAE6FD] space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between text-[#64748B]">
                    <span>Energy Subtotal ({estimatedKwh} kWh)</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#64748B]">
                    <span>Network Platform Fee (10%)</span>
                    <span>{formatCurrency(platformFee)}</span>
                  </div>
                  <div className="flex justify-between text-[#0F172A] font-bold pt-2 border-t border-[#BAE6FD]">
                    <span className="text-sm">Total Amount</span>
                    <span className="text-base text-[#0284C7]">{formatCurrency(totalAmount)}</span>
                  </div>
                </div>

                {bookingError && (
                  <div className="p-3 rounded-xl bg-[#FEF2F2] border-l-4 border-l-[#DC2626] text-xs text-[#DC2626] font-mono">
                    <div className="flex items-center justify-between">
                      <span>{bookingError}</span>
                      {bookingError.includes('Insufficient') && (
                        <button
                          onClick={() => topUpWallet(500)}
                          className="underline font-bold text-[#0F172A] ml-2"
                        >
                          Request ₹500 Top-up
                        </button>
                      )}
                    </div>
                  </div>
                )}

              </div>

              {/* Action */}
              <div className="space-y-3">
                <button
                  onClick={handleBook}
                  disabled={isSubmitting || charger.status === 'offline' || isSlotConflict}
                  className="w-full py-3.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed text-white font-mono font-bold text-xs tracking-wider shadow-md shadow-[#0284C7]/25 active:scale-98 transition-all flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4 fill-white" />
                  <span>{isSlotConflict ? 'SLOT ALREADY BOOKED — PICK ANOTHER TIME' : isSubmitting ? 'CHECKING AVAILABILITY…' : 'REQUEST SLOT APPROVAL FROM HUB'}</span>
                </button>

                {/* Booked / Unavailable Slot Timings */}
                <div className="rounded-xl border border-[#CBD5E1] bg-white p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono font-bold text-[#0F172A]">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" />
                      Slot timings not available
                    </span>
                    <span className="text-[#64748B]">{allOccupiedSlots.length} booked</span>
                  </div>
                  {loadingSlots ? (
                    <p className="text-[11px] text-[#64748B] font-mono">Checking booked slots…</p>
                  ) : allOccupiedSlots.length === 0 ? (
                    <p className="text-[11px] text-[#15803D] font-mono">No slots are booked yet. All timings are currently open.</p>
                  ) : (
                    <ul className="space-y-1.5 max-h-36 overflow-y-auto">
                      {allOccupiedSlots.map(slot => (
                        <li key={slot.bookingId} className="flex items-center justify-between gap-2 rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-1.5 text-[11px] font-mono">
                          <span className="text-[#9A3412] font-semibold truncate">{slot.startTime || 'Scheduled slot'} ({slot.durationHours}h)</span>
                          <span className="shrink-0 rounded bg-[#FFEDD5] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#C2410C]">
                            {slot.isMine ? 'Your booking' : 'Booked by other'} · {slot.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

            </div>
          )}

        </div>}

      </div>
    </div>
  );
};
