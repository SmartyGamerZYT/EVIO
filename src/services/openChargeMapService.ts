import { ChargerListing, ConnectorType, PowerTier } from '../types';

const OVERPASS_ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

export async function fetchOpenChargeMapStations(lat: number, lng: number, distanceKm = 40): Promise<ChargerListing[]> {
  const radius = Math.min(Math.max(distanceKm, 1), 50) * 1000;
  const query = `[out:json][timeout:20];(node[\"amenity\"=\"charging_station\"](around:${radius},${lat},${lng});way[\"amenity\"=\"charging_station\"](around:${radius},${lat},${lng});relation[\"amenity\"=\"charging_station\"](around:${radius},${lat},${lng}););out center tags;`;
  let data: any;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: `data=${encodeURIComponent(query)}` });
      if (response.ok) { data = await response.json(); break; }
      console.warn('Overpass endpoint returned status:', response.status);
    } catch (error) { console.warn('Overpass endpoint unavailable:', error); }
  }
  if (!Array.isArray(data?.elements)) return [];
  const stations: ChargerListing[] = data.elements.map((element: any): ChargerListing | null => {
    const tags = element.tags || {};
    const latitude = Number(element.lat ?? element.center?.lat);
    const longitude = Number(element.lon ?? element.center?.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    const rawConnectors = Object.entries(tags).filter(([key]) => key.toLowerCase().includes('socket:') || key.toLowerCase().includes('output:')).map(([, value]) => String(value).toLowerCase()).join(' ');
    const connectors: ConnectorType[] = [];
    if (/ccs|combo/.test(rawConnectors)) connectors.push('CCS-2');
    if (/type ?2|mennekes/.test(rawConnectors)) connectors.push('Type 2');
    if (/chademo/.test(rawConnectors)) connectors.push('CHAdeMO');
    if (/gb.?t/.test(rawConnectors)) connectors.push('GB/T');
    if (/type ?1|j1772/.test(rawConnectors)) connectors.push('Type 1');
    const uniqueConnectors = connectors.length ? Array.from(new Set(connectors)) : ['Type 2'] as ConnectorType[];
    const power = Number(String(tags['充电功率'] || tags['charging_station:output'] || tags['socket:output'] || '').match(/[\d.]+/)?.[0]) || 22;
    const operator = tags.operator || tags.brand || 'OpenStreetMap public station';
    const name = tags.name || `${operator} charging station`;
    const address = [tags['addr:street'], tags['addr:housenumber'], tags['addr:city']].filter(Boolean).join(' ');
    const tier: PowerTier = power >= 50 ? 'rapid' : power >= 11 ? 'fast' : 'slow';
    return {
      id: `osm-${element.type}-${element.id}`, hostId: `operator-${String(operator).toLowerCase().replace(/[^a-z0-9]/g, '')}`, hostName: String(operator),
      hostAvatar: 'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=150', hostRating: 0, hostReviewsCount: 0,
      title: String(name), description: 'Public charging station mapped by OpenStreetMap contributors. Verify access, live availability, and pricing with the operator.',
      photos: ['https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=800'], approxAddress: address || 'Public EV charging station', exactAddress: address || 'Location from OpenStreetMap',
      lat: latitude, lng: longitude, powerKw: power, powerTier: tier, connectorTypes: uniqueConnectors, cableLengthMeters: 5,
      simultaneousSlots: Math.max(1, Number(tags.capacity) || 1), pricingType: 'per-kwh', priceRate: 0, safetyCertificateName: '', safetyCertificateVerified: false,
      schedule: { is247: false, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], hours: tags.opening_hours || 'Check with operator' },
      amenities: ['Public Access'], accessNotes: 'OpenStreetMap does not provide live availability or prices. Verify station access with the operator.',
      bookingMode: 'instant', maxDurationHours: 2, status: 'available', listingStatus: 'live', createdAt: '2026-01-01', locationType: 'commercial',
      isPublicStation: true, operatorBrand: String(operator), offersBatteryDelivery: false, batteryStockCount: 0
    };
  }).filter((station: ChargerListing | null): station is ChargerListing => station !== null);
  return stations;
}
