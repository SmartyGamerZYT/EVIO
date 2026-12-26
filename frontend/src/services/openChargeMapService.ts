import { ChargerListing, ConnectorType, PowerTier } from '../types';

function connectorType(title: string): ConnectorType | null {
  const value = title.toLowerCase();
  if (value.includes('ccs') || value.includes('combo')) return 'CCS-2';
  if (value.includes('type 2') || value.includes('mennekes')) return 'Type 2';
  if (value.includes('chademo')) return 'CHAdeMO';
  if (value.includes('gb/t') || value.includes('gbt')) return 'GB/T';
  if (value.includes('type 1') || value.includes('j1772')) return 'Type 1';
  return null;
}

export async function fetchOpenChargeMapStations(lat: number, lng: number, distanceKm = 40): Promise<ChargerListing[]> {
  try {
    const params = new URLSearchParams({ lat: String(lat), lng: String(lng), distanceKm: String(distanceKm) });
    const response = await fetch(`/api/stations?${params}`);
    if (!response.ok) throw new Error(`Station lookup failed (${response.status})`);
    const { stations } = await response.json();
    if (!Array.isArray(stations)) return [];
    return stations.map((poi: any, index: number): ChargerListing | null => {
      const addr = poi.AddressInfo || {};
      const operator = poi.OperatorInfo?.Title || 'Public Charging Network';
      const connections = Array.isArray(poi.Connections) ? poi.Connections : [];
      const powers = connections.map((item: any) => Number(item.PowerKW) || 0).filter((power: number) => power > 0);
      const power = powers.length ? Math.round(Math.max(...powers)) : 0;
      const connectors = Array.from(new Set(connections.map((item: any) => connectorType(item.ConnectionType?.Title || '')).filter(Boolean))) as ConnectorType[];
      const tier: PowerTier = power >= 50 ? 'rapid' : power >= 11 ? 'fast' : 'slow';
      const operational = poi.StatusType?.IsOperational;
      const address = [addr.AddressLine1, addr.Town, addr.StateOrProvince].filter(Boolean).join(', ');
      const title = addr.Title || `${operator} charging station`;
      const photos = (Array.isArray(poi.MediaItems) ? poi.MediaItems : []).map((item: any) => item?.MediaURL).filter((value: unknown): value is string => typeof value === 'string' && value.startsWith('https://')).slice(0, 4);
      const csv = poi.EVIOCSV || {};
      const priceRate = Number(String(poi.UsageCost || '').match(/[\d]+(?:[.,][\d]+)?/)?.[0]?.replace(',', '.')) || 0;
      return {
        id: `ocm-${poi.ID || index}`, hostId: `ocm-operator-${String(operator).toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        hostName: String(operator), hostAvatar: '', hostRating: 0, hostReviewsCount: 0, title: String(title),
        description: `Station information from Open Charge Map${csv.source ? ' and EVIO station dataset' : ''}. Confirm live availability, connector compatibility, and pricing with the operator.`, photos,
        approxAddress: address || 'Address not supplied', exactAddress: address || 'Address not supplied',
        lat: Number(addr.Latitude) || lat, lng: Number(addr.Longitude) || lng, powerKw: power, powerTier: tier, connectorTypes: connectors,
        cableLengthMeters: 0, simultaneousSlots: Number(csv.numberOfPoints) || connections.length || 1, pricingType: 'per-kwh', priceRate,
        safetyCertificateName: '', safetyCertificateVerified: false,
        schedule: { is247: false, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], hours: addr.AccessComments || 'Check with operator' },
        amenities: [], accessNotes: 'Public station listing. Pricing and live availability are not confirmed by this app.', bookingMode: 'approval', maxDurationHours: 2,
        status: operational === false ? 'offline' : 'available', listingStatus: 'live', createdAt: new Date().toISOString().slice(0, 10),
        locationType: 'commercial', isPublicStation: true, operatorBrand: String(operator), offersBatteryDelivery: false, batteryStockCount: 0,
        dataSources: csv.source ? ['Open Charge Map', 'EVIO station dataset'] : ['Open Charge Map'], dataUpdatedAt: csv.updatedAt || undefined,
        sourceUrl: addr.RelatedURL || undefined
      };
    }).filter((station: ChargerListing | null): station is ChargerListing => station !== null);
  } catch (error) { console.warn('Open Charge Map lookup failed:', error); return []; }
}
