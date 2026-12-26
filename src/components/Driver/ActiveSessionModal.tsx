import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Zap,
  MapPin,
  Key,
  BatteryCharging,
  MessageSquare,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface ActiveSessionModalProps {
  onClose: () => void;
  onOpenChat: () => void;
  onViewReceipt: () => void;
}

export const ActiveSessionModal: React.FC<ActiveSessionModalProps> = ({
  onClose,
  onOpenChat,
  onViewReceipt,
}) => {
  const { activeBooking, stopActiveSession, formatCurrency, chargers } = useApp();
  const [endBatteryInput, setEndBatteryInput] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  if (!activeBooking || !activeBooking.activeSession) {
    return null;
  }

  const charger = chargers.find(c => c.id === activeBooking.chargerId);
  const session = activeBooking.activeSession;
  const startPct = Number(session.startBatteryPct ?? session.batteryPercentage ?? 0);
  const startedDate = session.startedAt ? new Date(session.startedAt) : new Date();
  const elapsedMinutes = Math.max(0, Math.round((Date.now() - startedDate.getTime()) / 60000));

  const handleEndSession = async () => {
    const pct = Number(endBatteryInput);
    if (endBatteryInput === '' || !Number.isFinite(pct) || pct < startPct || pct > 100) {
      setStatusMessage(`Enter your current battery percentage between ${startPct}% and 100%.`);
      return;
    }
    setSubmitting(true);
    setStatusMessage('');
    const result = await stopActiveSession(activeBooking.id, pct, 'driver');
    setSubmitting(false);
    if (result.completed) {
      onClose();
      onViewReceipt();
    } else if (result.waitingMessage || result.error) {
      setStatusMessage(result.waitingMessage || result.error || '');
    }
  };

  const modal = (
    <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 font-sans" onClick={onClose}>
      <div className="bg-white border border-[#BAE6FD] rounded-card w-full max-w-xl p-6 shadow-2xl relative space-y-5 max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <button
          type="button"
          aria-label="Close active session modal"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white border border-[#CBD5E1] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] shadow-xs"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] animate-pulse"></span>
            <span className="text-xs font-mono font-bold text-[#16A34A] uppercase tracking-wider">
              ACTIVE CHARGING
            </span>
          </div>
          <h3 className="text-xl font-bold text-[#0F172A]">{activeBooking.chargerTitle}</h3>
          <p className="text-xs text-[#64748B] font-mono mt-0.5">
            {activeBooking.hostName} • {activeBooking.driverVehicle} ({activeBooking.driverBatteryCapacityKwh || 40} kWh)
          </p>
        </div>

        <div className="bg-[#F0F9FF] border border-[#BAE6FD] rounded-2xl p-5 shadow-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-center">
            <div className="p-3 rounded-xl bg-white border border-[#BAE6FD]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] block">Start Battery</span>
              <span className="text-xl font-bold text-[#16A34A] flex items-center justify-center gap-1 mt-0.5">
                <BatteryCharging className="w-4 h-4" />
                {startPct}%
              </span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-[#BAE6FD]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] block">Charger Power</span>
              <span className="text-xl font-bold text-[#0284C7] mt-0.5 block">{session.flowRateKw} kW</span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-[#BAE6FD]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] block">Elapsed Time</span>
              <span className="text-xl font-bold text-[#0F172A] mt-0.5 block">{elapsedMinutes} min</span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-[#BAE6FD]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] block">Tariff</span>
              <span className="text-lg font-bold text-[#0F172A] mt-0.5 block">
                {formatCurrency(charger?.priceRate || 0)}/{charger?.pricingType === 'per-hour' ? 'hr' : 'kWh'}
              </span>
            </div>
          </div>
          <p className="text-[11px] font-mono text-[#64748B] mt-3">
            Started: {startedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] flex items-start gap-3">
            <MapPin className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-mono font-bold text-[#0F172A] block uppercase">Exact Station Address:</span>
              <span className="text-[#64748B] font-mono">{charger?.exactAddress || activeBooking.chargerTitle}</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] flex items-start gap-3">
            <Key className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-mono font-bold text-[#0F172A] block uppercase">Gate PIN &amp; Parking Notes:</span>
              <span className="text-[#64748B] font-mono">{charger?.accessNotes || 'Coordinate bay access with your hub host.'}</span>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-[#FECACA] bg-[#FFF1F2] space-y-3">
          <label className="block text-xs font-mono font-bold text-[#0F172A]">
            Ending Battery Percentage (%) *
            <input
              type="number"
              min={startPct}
              max={100}
              placeholder={`Enter ${startPct}-100`}
              value={endBatteryInput}
              onChange={e => { setEndBatteryInput(e.target.value); setStatusMessage(''); }}
              className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white font-mono text-sm text-[#0F172A]"
            />
          </label>
          {(statusMessage || (activeBooking.driverEndConfirmed && !activeBooking.hostEndConfirmed) || (activeBooking.hostEndConfirmed && !activeBooking.driverEndConfirmed)) && (
            <p className="text-xs font-mono font-bold text-[#B45309] bg-[#FEF3C7] border border-[#FDE68A] rounded-lg px-3 py-2">
              {statusMessage ||
                (activeBooking.driverEndConfirmed && !activeBooking.hostEndConfirmed
                  ? 'Waiting for Hub Owner: The hub owner has not clicked End Session yet.'
                  : 'Hub Owner has requested to end the session. Enter your ending battery % and click End Session.')}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <button
            onClick={() => {
              onClose();
              onOpenChat();
            }}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0284C7] text-xs font-mono font-bold text-[#475569] hover:text-[#0284C7] flex items-center justify-center gap-2 transition-all shadow-xs"
          >
            <MessageSquare className="w-4 h-4 text-[#0284C7]" />
            <span>Chat Host</span>
          </button>

          <a
            href="tel:911"
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-xs font-mono font-bold flex items-center justify-center gap-2 transition-all"
          >
            <ShieldAlert className="w-4 h-4" />
            <span>Emergency 911</span>
          </a>

          <button
            type="button"
            disabled={submitting}
            onClick={handleEndSession}
            className="w-full sm:flex-1 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-mono font-bold text-xs tracking-wider shadow-sm shadow-[#DC2626]/20 active:scale-98 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Zap className="w-4 h-4 fill-white" />
            <span>{submitting ? 'PROCESSING…' : 'END SESSION & CALCULATE BILL'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
