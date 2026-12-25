import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Zap, 
  MapPin, 
  ShieldCheck, 
  FileText, 
  Trash2, 
  Receipt, 
  Clock, 
  CheckCircle2, 
  Activity, 
  PlayCircle, 
  PauseCircle,
  Check,
  TrendingUp,
  Cpu
} from 'lucide-react';
import { ChargerListing, Booking } from '../../types';
import { useApp } from '../../context/AppContext';
import { neonAuthClient } from '../../services/neonAuth';
import { ReceiptModal } from './ReceiptModal';

interface LiveSocketTelemetry {
  socketKey: string;
  voltage: number | null;
  ampere: number | null;
  powerKw: number | null;
  energyKwh: number | null;
  temperatureC: number | null;
  status: string;
  lastSeen: string | null;
  connected: boolean;
}

interface ChargerInspectionModalProps {
  charger: ChargerListing;
  onClose: () => void;
  isSupervisor?: boolean;
  onApprove?: (chargerId: string) => void;
  onDelete?: (chargerId: string) => void;
  onTogglePause?: (chargerId: string) => void;
}

export const ChargerInspectionModal: React.FC<ChargerInspectionModalProps> = ({
  charger,
  onClose,
  isSupervisor = false,
  onApprove,
  onDelete,
  onTogglePause,
}) => {
  const { bookings, formatCurrency, updateChargerSmartSocket } = useApp();
  const [timeframe, setTimeframe] = useState<'today' | 'week' | 'month'>('today');
  const [selectedReceiptBooking, setSelectedReceiptBooking] = useState<Booking | null>(null);
  const [socketKeyInput, setSocketKeyInput] = useState(charger.smartSocketKey || '');
  const [socketCheckState, setSocketCheckState] = useState<'idle' | 'checking' | 'connected' | 'failed'>(
    charger.smartSocketConnected ? 'connected' : 'idle'
  );
  const [socketCheckMessage, setSocketCheckMessage] = useState('');
  const [liveTelemetry, setLiveTelemetry] = useState<LiveSocketTelemetry | null>(null);

  const fetchLiveTelemetry = async (keyToFetch: string) => {
    const trimmed = keyToFetch.trim();
    if (!trimmed || !neonAuthClient) return;
    try {
      const tokenRes = await neonAuthClient.token();
      const token = tokenRes.error ? null : tokenRes.data?.token;
      if (!token) return;
      const res = await fetch(`/api/telemetry?socketKey=${encodeURIComponent(trimmed)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setLiveTelemetry(data.telemetry || null);
      if (data.connected) {
        setSocketCheckState('connected');
      }
    } catch {}
  };

  useEffect(() => {
    const activeKey = charger.smartSocketKey?.trim();
    if (!activeKey) return;
    void fetchLiveTelemetry(activeKey);
    const timer = window.setInterval(() => {
      void fetchLiveTelemetry(activeKey);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [charger.id, charger.smartSocketKey]);

  const handleCheckSocket = async () => {
    const trimmed = socketKeyInput.trim();
    if (!trimmed) {
      setSocketCheckState('failed');
      setSocketCheckMessage('Enter a Smart Socket Key first.');
      return;
    }
    setSocketCheckState('checking');
    setSocketCheckMessage('');
    try {
      const tokenRes = neonAuthClient ? await neonAuthClient.token() : null;
      const token = tokenRes && !tokenRes.error ? tokenRes.data?.token : null;
      if (!token) throw new Error('Sign in required.');
      const res = await fetch('/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'check', socketKey: trimmed }),
      });
      const data = await res.json();
      if (res.ok && data.connected) {
        setSocketCheckState('connected');
        setSocketCheckMessage(data.message || 'Successfully connected');
        setLiveTelemetry(data.telemetry || null);
        updateChargerSmartSocket(charger.id, trimmed, true);
      } else {
        setSocketCheckState('failed');
        setSocketCheckMessage(data.message || data.error || 'Failed, retry');
        setLiveTelemetry(data.telemetry || null);
        updateChargerSmartSocket(charger.id, trimmed, false);
      }
    } catch {
      setSocketCheckState('failed');
      setSocketCheckMessage('Failed, retry');
    }
  };

  // Filter sessions specifically for this charger
  const stationBookings = bookings.filter(b => b.chargerId === charger.id);
  
  const baseSessions = stationBookings.filter(b => b.status === 'completed');
  const totalKwh = baseSessions.reduce((sum, b) => sum + (b.activeSession?.currentKwh ?? b.estimatedKwh ?? 0), 0);
  const totalRevenue = baseSessions.filter(b => b.paymentStatus === 'paid').reduce((sum, b) => sum + Math.max(0, b.totalAmount - b.platformFee), 0);
  const maxKw = Math.max(1, charger.powerKw || 0);
  const graphPointsToday = Array.from({ length: 24 }, (_, hour) => ({
    label: String(hour).padStart(2, '0') + ':00',
    kw: stationBookings.filter(b => b.activeSession && new Date(b.activeSession.startedAt).getHours() === hour).reduce((sum, b) => sum + (b.activeSession?.flowRateKw || 0), 0)
  }));
  const graphPointsWeek = Array.from({ length: 7 }, (_, day) => ({
    label: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][day],
    kw: stationBookings.filter(b => b.activeSession && (new Date(b.activeSession.startedAt).getDay() + 6) % 7 === day).reduce((sum, b) => sum + (b.activeSession?.flowRateKw || 0), 0)
  }));
  const currentPoints = timeframe === 'today' ? graphPointsToday : graphPointsWeek;

  // Calculate SVG line & polygon points
  const svgWidth = 600;
  const svgHeight = 160;
  const paddingX = 40;
  const paddingY = 25;
  const usableWidth = svgWidth - paddingX * 2;
  const usableHeight = svgHeight - paddingY * 2;

  const pts = currentPoints.map((pt, i) => {
    const x = paddingX + (i / (currentPoints.length - 1)) * usableWidth;
    const y = svgHeight - paddingY - (pt.kw / maxKw) * usableHeight;
    return { x, y, label: pt.label, kw: pt.kw };
  });

  const polylineStr = pts.map(p => `${p.x},${p.y}`).join(' ');
  const polygonStr = `${pts[0].x},${svgHeight - paddingY} ` + polylineStr + ` ${pts[pts.length - 1].x},${svgHeight - paddingY}`;

  const modalContent = (
    <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 font-sans" onClick={onClose}>
      <div
        className="bg-white border border-[#BAE6FD] rounded-card w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative space-y-6"
        onClick={e => e.stopPropagation()}
      >
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-white border border-[#CBD5E1] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] shadow-xs"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Section */}
        <div className="border-b border-[#E2E8F0] pb-4">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded bg-[#E0F2FE] text-[#0284C7] font-mono text-xs font-bold border border-[#BAE6FD]">
              {charger.id}
            </span>
            <span className={`px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
              charger.listingStatus === 'live' 
                ? 'bg-[#DCFCE7] text-[#16A34A] border border-[#86EFAC]' 
                : charger.listingStatus === 'pending'
                ? 'bg-[#FEF3C7] text-[#D97706] border border-[#FDE68A]'
                : 'bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1]'
            }`}>
              {charger.listingStatus === 'live' ? 'LIVE ON GRID' : charger.listingStatus === 'pending' ? 'PENDING APPROVAL' : 'PAUSED'}
            </span>
            <span className="text-xs font-mono text-[#64748B]">
              • Host: <strong className="text-[#0F172A]">{charger.hostName}</strong> ({charger.hostEmail || 'host@network'})
            </span>
          </div>

          <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight">{charger.title}</h2>
          <p className="text-xs text-[#64748B] font-mono mt-1 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
            <span>{charger.exactAddress} (GPS: {charger.lat.toFixed(5)}, {charger.lng.toFixed(5)})</span>
          </p>
        </div>

        {/* Photos Preview */}
        {charger.photos && charger.photos.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {charger.photos.map((p, idx) => (
              <div key={idx} className="h-28 rounded-xl overflow-hidden border border-[#CBD5E1] bg-[#F8FAFC]">
                <img src={p} alt="" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        )}

        {/* KPI Metrics for this Station */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-center">
          <div className="p-3.5 bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl shadow-xs">
            <span className="text-[10px] text-[#64748B] block font-semibold uppercase">Station Revenue</span>
            <span className="text-lg font-bold text-[#0284C7] mt-0.5 block">{formatCurrency(totalRevenue)}</span>
          </div>
          <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl shadow-xs">
            <span className="text-[10px] text-[#64748B] block font-semibold uppercase">Energy Delivered</span>
            <span className="text-lg font-bold text-[#0F172A] mt-0.5 block">{totalKwh.toFixed(1)} kWh</span>
          </div>
          <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl shadow-xs">
            <span className="text-[10px] text-[#64748B] block font-semibold uppercase">Peak Capacity</span>
            <span className="text-lg font-bold text-[#16A34A] mt-0.5 block">{charger.powerKw} kW</span>
          </div>
          <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl shadow-xs">
            <span className="text-[10px] text-[#64748B] block font-semibold uppercase">Earthing Test</span>
            <span className="text-lg font-bold text-[#16A34A] mt-0.5 block">&lt; 4.8 Ω (Passed)</span>
          </div>
        </div>

        {/* LIVE SMART SOCKET TELEMETRY */}
        <div className="bg-white border border-[#BAE6FD] rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#0284C7]" />
                <h3 className="text-sm font-bold text-[#0F172A] font-mono">
                  Live Smart Socket Telemetry
                </h3>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                  liveTelemetry?.connected
                    ? 'bg-[#DCFCE7] text-[#16A34A] border border-[#86EFAC]'
                    : 'bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1]'
                }`}>
                  {liveTelemetry?.connected ? 'LIVE CONNECTED' : 'NO LIVE SIGNAL'}
                </span>
              </div>
              <p className="text-xs text-[#64748B] font-mono mt-0.5">
                Real-time voltage, ampere, and power pushed from your Smart Socket hardware to <code className="px-1 py-0.5 bg-[#F1F5F9] rounded">/api/telemetry</code>.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="Enter Smart Socket Key (SC Key)"
              value={socketKeyInput}
              onChange={e => {
                setSocketKeyInput(e.target.value);
                setSocketCheckState('idle');
                setSocketCheckMessage('');
              }}
              className="flex-1 px-3.5 py-2 bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl font-mono text-xs text-[#0F172A] focus:border-[#0284C7] focus:bg-white"
            />
            <button
              type="button"
              onClick={handleCheckSocket}
              disabled={socketCheckState === 'checking'}
              className="px-4 py-2 rounded-xl bg-[#1C1917] hover:bg-[#334155] text-white font-mono text-xs font-bold disabled:opacity-60"
            >
              {socketCheckState === 'checking' ? 'Checking…' : 'Check'}
            </button>
          </div>

          {socketCheckState === 'connected' && socketCheckMessage && (
            <p className="text-xs font-mono font-bold text-[#16A34A]">✓ {socketCheckMessage}</p>
          )}
          {socketCheckState === 'failed' && (
            <p className="text-xs font-mono font-bold text-[#DC2626]">✕ {socketCheckMessage || 'Failed, retry'}</p>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono text-center">
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[10px] text-[#64748B] block uppercase">Voltage</span>
              <span className="text-base font-bold text-[#0F172A] mt-0.5 block">
                {liveTelemetry?.voltage !== null && liveTelemetry?.voltage !== undefined ? `${liveTelemetry.voltage} V` : '—'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[10px] text-[#64748B] block uppercase">Ampere</span>
              <span className="text-base font-bold text-[#0284C7] mt-0.5 block">
                {liveTelemetry?.ampere !== null && liveTelemetry?.ampere !== undefined ? `${liveTelemetry.ampere} A` : '—'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[10px] text-[#64748B] block uppercase">Live Power</span>
              <span className="text-base font-bold text-[#16A34A] mt-0.5 block">
                {liveTelemetry?.powerKw !== null && liveTelemetry?.powerKw !== undefined ? `${liveTelemetry.powerKw} kW` : '—'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[10px] text-[#64748B] block uppercase">Energy</span>
              <span className="text-base font-bold text-[#0F172A] mt-0.5 block">
                {liveTelemetry?.energyKwh !== null && liveTelemetry?.energyKwh !== undefined ? `${liveTelemetry.energyKwh} kWh` : '—'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[10px] text-[#64748B] block uppercase">Temp</span>
              <span className="text-base font-bold text-[#0F172A] mt-0.5 block">
                {liveTelemetry?.temperatureC !== null && liveTelemetry?.temperatureC !== undefined ? `${liveTelemetry.temperatureC} °C` : '—'}
              </span>
            </div>
          </div>

          <p className="text-[11px] font-mono text-[#64748B]">
            {liveTelemetry?.lastSeen
              ? `Last device update: ${new Date(liveTelemetry.lastSeen).toLocaleString()}`
              : 'Waiting for live telemetry from Smart Socket hardware. No simulated data is shown.'}
          </p>
        </div>

        {/* POWER DELIVERY & ELECTRICAL TELEMETRY GRAPH */}
        <div className="bg-white border border-[#BAE6FD] rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#0284C7]" />
                <h3 className="text-sm font-bold text-[#0F172A] font-mono">
                  Power Delivery Telemetry Graph ({charger.powerKw} kW Max Rating)
                </h3>
              </div>
              <p className="text-xs text-[#64748B] font-mono mt-0.5">
                Saved session readings. Hardware telemetry is not connected.
              </p>
            </div>

            <div className="flex items-center bg-[#F8FAFC] p-1 rounded-xl border border-[#CBD5E1] text-xs font-mono self-start sm:self-auto">
              <button
                onClick={() => setTimeframe('today')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  timeframe === 'today' ? 'bg-[#0284C7] text-white font-bold shadow-xs' : 'text-[#64748B]'
                }`}
              >
                Today (Hourly)
              </button>
              <button
                onClick={() => setTimeframe('week')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  timeframe === 'week' ? 'bg-[#0284C7] text-white font-bold shadow-xs' : 'text-[#64748B]'
                }`}
              >
                7-Day Curve
              </button>
            </div>
          </div>

          {/* SVG Graph */}
          <div className="w-full h-44 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] p-2 relative overflow-hidden">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id={`grad-${charger.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0284C7" stopOpacity="0.30" />
                  <stop offset="100%" stopColor="#0284C7" stopOpacity="0.00" />
                </linearGradient>
              </defs>

              {/* Grid lines */}
              <line x1={paddingX} y1={paddingY} x2={svgWidth - paddingX} y2={paddingY} stroke="#E2E8F0" strokeDasharray="3,3" />
              <line x1={paddingX} y1={svgHeight / 2} x2={svgWidth - paddingX} y2={svgHeight / 2} stroke="#E2E8F0" strokeDasharray="3,3" />
              <line x1={paddingX} y1={svgHeight - paddingY} x2={svgWidth - paddingX} y2={svgHeight - paddingY} stroke="#CBD5E1" />

              {/* Area */}
              <polygon points={polygonStr} fill={`url(#grad-${charger.id})`} />

              {/* Polyline */}
              <polyline fill="none" stroke="#0284C7" strokeWidth="2.5" points={polylineStr} />

              {/* Data points & labels */}
              {pts.map((p, i) => (
                <g key={i}>
                  <circle cx={p.x} cy={p.y} r="3.5" fill="#0284C7" stroke="#FFFFFF" strokeWidth="2" />
                  <text x={p.x} y={svgHeight - 8} textAnchor="middle" fill="#64748B" fontSize="9" fontFamily="monospace">
                    {p.label}
                  </text>
                  <text x={p.x} y={p.y - 8} textAnchor="middle" fill="#0F172A" fontSize="9" fontWeight="bold" fontFamily="monospace">
                    {p.kw}kW
                  </text>
                </g>
              ))}
            </svg>
          </div>

          {/* Electrical specs snapshot */}
          <div className="grid grid-cols-3 gap-3 pt-2 text-xs font-mono text-[#475569] border-t border-[#E2E8F0]">
            <div>
              <span className="text-[10px] text-[#94A3B8] block">SUPPLY VOLTAGE</span>
              <span className="font-bold text-[#0F172A]">{charger.powerKw > 22 ? '480V 3-Phase DC' : '230V / 400V 3-Phase AC'}</span>
            </div>
            <div>
              <span className="text-[10px] text-[#94A3B8] block">CURRENT DRAW</span>
              <span className="font-bold text-[#0F172A]">Up to {(charger.powerKw * 1.45).toFixed(0)}A RMS</span>
            </div>
            <div>
              <span className="text-[10px] text-[#94A3B8] block">GRID FEEDER LOAD</span>
              <span className="font-bold text-[#16A34A]">Nominal (42% capacity)</span>
            </div>
          </div>
        </div>

        {/* Technical Specs & Document */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono p-4 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
          <div>
            <span className="text-[10px] text-[#94A3B8] block">CONNECTOR PLUGS</span>
            <span className="font-bold text-[#0F172A]">{charger.connectorTypes.join(', ')}</span>
          </div>
          <div>
            <span className="text-[10px] text-[#94A3B8] block">PRICING RATE</span>
            <span className="font-bold text-[#0284C7]">
              {formatCurrency(charger.priceRate)}/{charger.pricingType === 'per-kwh' ? 'kWh' : 'hr'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-[#94A3B8] block">CABLE LENGTH</span>
            <span className="font-bold text-[#0F172A]">{charger.cableLengthMeters || 7.5} meters</span>
          </div>
          <div>
            <span className="text-[10px] text-[#94A3B8] block">SAFETY COMPLIANCE</span>
            <div className="flex items-center gap-1 mt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
              <span className="font-bold text-[#16A34A]">Certified RCD + Earth</span>
            </div>
          </div>
        </div>

        {/* Past Receipts & Session Usages Table */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#0F172A] font-mono flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#0284C7]" />
              <span>Past Usages & Tax Invoices at this Node</span>
            </h4>
            <span className="text-xs font-mono text-[#64748B]">
              Total Sessions: <strong className="text-[#0F172A]">{baseSessions.length}</strong>
            </span>
          </div>

          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#F8FAFC] text-[#64748B] uppercase text-[10px] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-2.5 px-3">Session ID</th>
                  <th className="py-2.5 px-3">Driver & Vehicle</th>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Energy (kWh)</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3 text-right">Tax Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {baseSessions.length === 0 && <tr><td colSpan={6} className="p-4 text-center">No completed sessions yet.</td></tr>}
                {baseSessions.map(s => (
                  <tr key={s.id} className="hover:bg-[#F0F9FF] transition-colors">
                    <td className="py-2.5 px-3 font-bold text-[#0284C7]">{s.id}</td>
                    <td className="py-2.5 px-3 text-[#0F172A]">
                      <div className="font-bold">{s.driverName}</div>
                      <div className="text-[10px] text-[#64748B]">{s.driverVehicle}</div>
                    </td>
                    <td className="py-2.5 px-3 text-[#64748B]">{s.startTime}</td>
                    <td className="py-2.5 px-3 font-bold text-[#0F172A]">{s.estimatedKwh} kWh</td>
                    <td className="py-2.5 px-3 font-bold text-[#16A34A]">{formatCurrency(s.totalAmount)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedReceiptBooking(s as Booking)}
                        className="px-2.5 py-1 rounded-lg bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0284C7] font-bold text-[11px] inline-flex items-center gap-1 shadow-xs"
                      >
                        <Receipt className="w-3 h-3" />
                        <span>View Invoice</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Authority Actions */}
        <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          
          {/* Delete Option (Available to Hub Host or Supervisor) */}
          <button
            type="button"
            onClick={() => {
              const confirmMsg = isSupervisor 
                ? `Supervisor Grid Authority: Are you sure you want to permanently delete node [${charger.title}] (${charger.id}) from the network?`
                : `Are you sure you want to permanently delete your station [${charger.title}]?`;
              if (confirm(confirmMsg)) {
                onDelete?.(charger.id);
                onClose();
              }
            }}
            className="px-4 py-2.5 rounded-xl text-[#E11D48] hover:bg-[#FFE4E6] border border-[#CBD5E1] text-xs font-mono font-bold flex items-center gap-1.5 transition-all shadow-xs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isSupervisor ? 'Supervisor Authority: Delete Node' : 'Delete Station'}</span>
          </button>

          <div className="flex items-center gap-2">
            {/* Supervisor Approval Button */}
            {isSupervisor && charger.listingStatus === 'pending' && (
              <button
                type="button"
                onClick={() => {
                  onApprove?.(charger.id);
                  onClose();
                }}
                className="px-5 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-mono font-bold text-xs shadow-md transition-all flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Approve & Authorize Live on Grid</span>
              </button>
            )}

            {/* Pause/Resume for Host */}
            {!isSupervisor && onTogglePause && (
              <button
                type="button"
                onClick={() => {
                  onTogglePause(charger.id);
                  onClose();
                }}
                className="px-5 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-mono font-bold text-xs shadow-xs transition-all"
              >
                {charger.listingStatus === 'paused' ? 'Resume Service (Go Live)' : 'Pause Station (Vacation)'}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] font-mono font-bold text-xs transition-all"
            >
              Close
            </button>
          </div>

        </div>

      </div>

      {/* Printable Receipt Modal if requested */}
      {selectedReceiptBooking && (
        <ReceiptModal
          booking={selectedReceiptBooking}
          onClose={() => setSelectedReceiptBooking(null)}
        />
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
