import React from 'react';
import { 
  Car, 
  Zap, 
  FileText, 
  MessageSquare, 
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface MyBookingsViewProps {
  onOpenActiveSession: () => void;
  onOpenReceipt: () => void;
  onOpenChat: () => void;
}

export const MyBookingsView: React.FC<MyBookingsViewProps> = ({
  onOpenActiveSession,
  onOpenReceipt,
  onOpenChat,
}) => {
  const { bookings, formatCurrency, activeBooking, startChargingSession, rateBooking, sharedQueue } = useApp();
  const [startSocByBooking, setStartSocByBooking] = React.useState<Record<string, string>>({});
  const [startNoticeByBooking, setStartNoticeByBooking] = React.useState<Record<string, string>>({});

  return (
    <div className="space-y-6 font-sans">
      
      {/* Header */}
      <div className="bg-white border border-[#BAE6FD] rounded-card p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">Charging Sessions & Telemetry Log</h1>
        
      </div>

      {/* Pending Approval Banner */}
      {bookings.some(b => b.status === 'requested') && (
        <div className="bg-[#F0F9FF] border-2 border-[#0284C7] rounded-card p-5 relative overflow-hidden shadow-sm">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-[#0284C7] animate-ping"></span>
            <div>
              <div className="text-xs font-mono font-bold text-[#0284C7] uppercase tracking-wider">
                Slot Booking Request Sent to Hub Host
              </div>
              <p className="text-xs text-[#0F172A] mt-0.5">
                Your reservation request is awaiting approval from the Hub Host. Once accepted, your slot and charging session will be activated immediately.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Confirmed Slot Scheduled Banners */}
      {bookings.filter(b => b.status === 'confirmed').map(b => (
        <div key={b.id} className="bg-[#F0FDF4] border-2 border-[#16A34A] rounded-card p-6 relative overflow-hidden shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] animate-pulse"></span>
                <span className="text-xs font-mono font-bold text-[#16A34A] uppercase tracking-wider">
                  SLOT APPROVED BY HUB HOST • SCHEDULED RESERVATION CONFIRMED
                </span>
              </div>
              <h3 className="text-xl font-bold text-[#0F172A]">{b.chargerTitle}</h3>
              <p className="text-xs text-[#0F172A] font-mono">
                Scheduled Charging Window: <strong className="text-[#0284C7] bg-[#E0F2FE] px-2 py-0.5 rounded border border-[#BAE6FD]">{b.startTime}</strong> ({b.durationHours} hrs duration)
              </p>
              <p className="text-[11px] text-[#64748B] font-mono mt-0.5">
                Host: <strong className="text-[#0F172A]">{b.hostName}</strong> • Vehicle: {b.driverVehicle} • Access Notes: Automated boom barrier, PIN: 4829#
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <label className="text-[11px] font-mono font-bold text-[#0F172A] flex items-center gap-2 bg-white border border-[#CBD5E1] rounded-xl px-3 py-2">
                <span>Current %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="e.g. 25"
                  value={startSocByBooking[b.id] ?? ''}
                  onChange={e => setStartSocByBooking(prev => ({ ...prev, [b.id]: e.target.value }))}
                  className="w-16 font-mono text-xs text-[#0F172A] outline-none bg-transparent"
                />
              </label>
              <button
                onClick={async () => {
                  const raw = startSocByBooking[b.id];
                  const pct = Number(raw);
                  if (raw === undefined || raw === '' || !Number.isFinite(pct) || pct < 0 || pct > 100) {
                    setStartNoticeByBooking(prev => ({ ...prev, [b.id]: 'Please enter your current battery percentage (0-100%).' }));
                    return;
                  }
                  const res = await startChargingSession(b.id, pct, 'driver');
                  if (res.started) {
                    setStartNoticeByBooking(prev => ({ ...prev, [b.id]: '' }));
                    onOpenActiveSession();
                  } else if (res.waitingMessage || res.error) {
                    setStartNoticeByBooking(prev => ({ ...prev, [b.id]: res.waitingMessage || res.error || '' }));
                  }
                }}
                className="px-5 py-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-mono font-bold text-xs tracking-wider shadow-md shadow-[#16A34A]/25 transition-all flex items-center justify-center gap-2 active:scale-98"
              >
                <Zap className="w-4 h-4 fill-white" />
                <span>{b.driverStartConfirmed && !b.hostStartConfirmed ? 'CHECK / START CHARGING' : 'START CHARGING'}</span>
              </button>
            </div>
          </div>
          {(startNoticeByBooking[b.id] || (b.driverStartConfirmed && !b.hostStartConfirmed) || (b.hostStartConfirmed && !b.driverStartConfirmed)) && (
            <p className="mt-3 text-xs font-mono font-bold text-[#B45309] bg-[#FEF3C7] border border-[#FDE68A] rounded-lg px-3 py-2">
              {startNoticeByBooking[b.id] ||
                (b.driverStartConfirmed && !b.hostStartConfirmed
                  ? 'Waiting for Hub Owner: The hub owner has not clicked Start Charging yet.'
                  : 'Hub Owner is ready! Enter your current battery % and click Start Charging to begin.')}
            </p>
          )}
        </div>
      ))}

      {bookings.filter(b => b.status === 'requested').map(request => {
        const ahead = bookings.filter(other => other.chargerId === request.chargerId && other.status === 'requested' && (Number(Boolean(other.priorityMember)) > Number(Boolean(request.priorityMember)) || (other.priorityMember === request.priorityMember && (other.queueCreatedAt || '').localeCompare(request.queueCreatedAt || '') < 0))).length;
        const shared = sharedQueue.filter(row => row.charger_id === request.chargerId && row.status === 'requested').sort((a,b) => Number(b.priority)-Number(a.priority) || a.created_at.localeCompare(b.created_at));
        const position = shared.findIndex(row => row.booking_id === request.id);
        const rank = position >= 0 ? position + 1 : ahead + 1;
        return <div key={`queue-${request.id}`} className="rounded-card border border-[#D7D1C5] bg-[#F8F6F0] p-4 text-sm"><strong>Queue position: {rank}</strong><span className="ml-2 text-[#625F56]">Estimated host response: about {rank * 15} min</span><p className="mt-1 text-xs text-[#716E65]">{position >= 0 ? 'Shared queue updates every 10 seconds.' : 'Local estimate until shared queue is available.'} Response time can vary.</p></div>;
      })}

      {/* Active Session Highlight Banner */}
      {activeBooking && activeBooking.activeSession && (
        <div className="bg-[#F0FDF4] border-2 border-[#16A34A] rounded-card p-6 relative overflow-hidden shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] animate-pulse"></span>
                <span className="text-xs font-mono font-bold text-[#16A34A] uppercase tracking-wider">
                  ACTIVE CHARGING SESSION IN PROGRESS
                </span>
              </div>
              <h3 className="text-xl font-bold text-[#0F172A]">{activeBooking.chargerTitle}</h3>
              <p className="text-xs text-[#64748B] mt-0.5 font-mono">
                Vehicle: {activeBooking.driverVehicle} • Plugged in: {activeBooking.startTime}
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <span className="text-[10px] uppercase font-mono font-bold text-[#64748B] block">Battery SOC</span>
                <span className="font-mono text-2xl font-bold text-[#16A34A]">
                  {activeBooking.activeSession.batteryPercentage}%
                </span>
              </div>

              <button
                onClick={onOpenActiveSession}
                className="px-5 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-mono font-bold text-xs tracking-wider shadow-sm shadow-[#16A34A]/25 transition-all flex items-center gap-1.5"
              >
                <span>LIVE SESSION &amp; END</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sessions History Table */}
      <div className="bg-white border border-[#BAE6FD] rounded-card p-6 shadow-sm">
        <h3 className="text-lg font-bold text-[#0F172A] mb-4">Past Sessions & Receipts</h3>
        
        {bookings.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64748B] border border-dashed border-[#CBD5E1] rounded-xl font-mono">
            No charging sessions recorded in your account yet. Select a station on the map to start charging.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#64748B] uppercase text-[10px] font-mono tracking-wider">
                  <th className="pb-3 font-semibold">Session ID</th>
                  <th className="pb-3 font-semibold">Station & Host</th>
                  <th className="pb-3 font-semibold">Timestamp & Duration</th>
                  <th className="pb-3 font-semibold">Energy (kWh)</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">Amount Settled</th>
                  <th className="pb-3 font-semibold text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {bookings.map(b => (
                  <tr key={b.id} className="hover:bg-[#F0F9FF] transition-colors">
                    <td className="py-3.5 font-mono text-[#0284C7] font-bold">{b.id}</td>
                    <td className="py-3.5">
                      <div className="font-bold text-[#0F172A]">{b.chargerTitle}</div>
                      <div className="text-[11px] text-[#64748B] font-mono">Host: {b.hostName}</div>
                    </td>
                    <td className="py-3.5 font-mono">
                      <div className="text-[#0F172A] font-semibold">{b.startTime}</div>
                      <div className="text-[11px] text-[#64748B]">{b.durationHours} hours</div>
                    </td>
                    <td className="py-3.5 font-mono text-[#0F172A] font-bold">
                      {b.estimatedKwh} kWh
                    </td>
                    <td className="py-3.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                        b.status === 'active' 
                          ? 'bg-[#DCFCE7] text-[#16A34A] border border-[#86EFAC]'
                          : b.status === 'confirmed'
                          ? 'bg-[#DCFCE7] text-[#16A34A] border border-[#86EFAC]'
                          : b.status === 'completed'
                          ? 'bg-[#F1F5F9] text-[#475569]'
                          : b.status === 'requested'
                          ? 'bg-[#E0F2FE] text-[#0284C7] border border-[#BAE6FD]'
                          : b.status === 'rejected'
                          ? 'bg-[#FEE2E2] text-[#DC2626] border border-[#FCA5A5]'
                          : 'bg-[#FEF3C7] text-[#D97706]'
                      }`}>
                        {b.status === 'requested' 
                          ? 'Awaiting Host Approval' 
                          : b.status === 'confirmed'
                          ? `Confirmed (${b.startTime})`
                          : b.status === 'rejected' 
                          ? 'Declined by Host' 
                          : b.status}
                      </span>
                    </td>
                    <td className="py-3.5 font-mono font-bold text-[#0F172A]">
                      {formatCurrency(b.totalAmount)}
                      {b.status === 'completed' && (b.rating ? <span className="ml-2 text-xs text-[#687A32]">Rated {b.rating}/5</span> : <div className="mt-1 flex gap-1" aria-label="Rate charger">{[1,2,3,4,5].map(star => <button key={star} onClick={() => rateBooking(b.id,star)} className="text-lg text-[#687A32]" aria-label={`Rate ${star} stars`}>☆</button>)}</div>)}
                    </td>
                    <td className="py-3.5 text-right space-x-2 font-mono">
                      {b.status === 'confirmed' && (
                        <button
                          onClick={() => {
                            startChargingSession(b.id);
                            onOpenActiveSession();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1 shadow-xs"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>Plug In</span>
                        </button>
                      )}
                      <button
                        onClick={onOpenReceipt}
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#CBD5E1] hover:border-[#0284C7] text-xs text-[#0284C7] font-bold inline-flex items-center gap-1 shadow-xs"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#0284C7]" />
                        <span>Invoice</span>
                      </button>
                      <button
                        onClick={onOpenChat}
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#CBD5E1] hover:border-[#0284C7] text-xs text-[#64748B] hover:text-[#0284C7] inline-flex items-center gap-1 shadow-xs"
                        title="Chat Host"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#0284C7]" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
};
