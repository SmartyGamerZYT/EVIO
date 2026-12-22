export interface OccupiedSlot {
  bookingId: string;
  chargerId: string;
  status: string;
  isMine?: boolean;
  startTime: string;
  endTime: string;
  durationHours: number;
  slotStartIso?: string;
  slotEndIso?: string;
}

export function formatSlotLabel(start: Date, end: Date): { startLabel: string; endLabel: string } {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);

  const dayPrefix = (d: Date) => {
    if (d.toDateString() === now.toDateString()) return 'Today';
    if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
    return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  };

  const fmtTime = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return {
    startLabel: `${dayPrefix(start)}, ${fmtTime(start)} - ${fmtTime(end)}`,
    endLabel: `${dayPrefix(end)}, ${fmtTime(end)}`,
  };
}

export function toLocalDateInput(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function toLocalTimeInput(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function parseSlotRangeFromBooking(slot: {
  startTime?: string;
  endTime?: string;
  durationHours?: number;
  slotStartIso?: string;
  slotEndIso?: string;
}): { startMs: number; endMs: number } | null {
  if (slot.slotStartIso && slot.slotEndIso) {
    const startMs = Date.parse(slot.slotStartIso);
    const endMs = Date.parse(slot.slotEndIso);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      return { startMs, endMs };
    }
  }

  const text = slot.startTime || '';
  const timeMatch = text.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!timeMatch) return null;

  const base = new Date();
  if (/tomorrow/i.test(text)) {
    base.setDate(base.getDate() + 1);
  }
  let hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);
  const ampm = timeMatch[3]?.toUpperCase();
  if (ampm === 'PM' && hours < 12) hours += 12;
  if (ampm === 'AM' && hours === 12) hours = 0;

  base.setHours(hours, minutes, 0, 0);
  const duration = Number(slot.durationHours) || 1;
  return {
    startMs: base.getTime(),
    endMs: base.getTime() + duration * 3600 * 1000,
  };
}

export function countOverlappingSlots(
  newStartMs: number,
  newEndMs: number,
  occupied: OccupiedSlot[]
): OccupiedSlot[] {
  return occupied.filter(slot => {
    const range = parseSlotRangeFromBooking(slot);
    if (!range) return false;
    return newStartMs < range.endMs && range.startMs < newEndMs;
  });
}
