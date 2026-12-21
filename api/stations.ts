import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], value = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (ch === ',' && !quoted) { row.push(value); value = ''; }
    else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(value); if (row.some(cell => cell.trim())) rows.push(row);
      row = []; value = '';
    } else value += ch;
  }
  if (value || row.length) { row.push(value); rows.push(row); }
  return rows;
}

function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number) {
  const rad = Math.PI / 180, dLat = (bLat - aLat) * rad, dLng = (bLng - aLng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function csvPoi(row: Record<string, string>, index: number) {
  const connectors = (row.connectors || '').split(';').map(value => {
    const name = value.split('@')[0].trim();
    const power = Number(value.match(/@\s*([\d.]+)\s*kW/i)?.[1]) || Number(row.max_power_kw) || 0;
    return { ConnectionType: { Title: name }, PowerKW: power, Quantity: 1 };
  }).filter(connection => connection.ConnectionType.Title);
  return {
    ID: `csv-${index}`, AddressInfo: { Title: row.name, AddressLine1: row.address, Town: row.city, StateOrProvince: row.state, Latitude: Number(row.lat), Longitude: Number(row.lng), RelatedURL: row.url, ContactTelephone1: row.phone, AccessComments: row.access },
    OperatorInfo: { Title: row.operator || row.network || 'Public network' }, Connections: connectors,
    UsageCost: row.pricing || '', StatusType: { IsOperational: null },
    EVIOCSV: { source: row.sources, updatedAt: row.last_updated, numberOfPoints: Number(row.n_points) || 0 }
  };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  const key = process.env.OCM_API_KEY;
  if (!key) return res.status(503).json({ error: 'Open Charge Map API key is not configured.' });
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radius = Math.min(Math.max(Number(req.query.distanceKm) || 25, 1), 50);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return res.status(400).json({ error: 'Invalid search coordinates.' });
  try {
    const url = new URL('https://api.openchargemap.io/v3/poi/');
    url.search = new URLSearchParams({ output: 'json', latitude: String(lat), longitude: String(lng), distance: String(radius), distanceunit: 'KM', maxresults: '100', compact: 'true', verbose: 'false' }).toString();
    const response = await fetch(url, { headers: { 'X-API-Key': key, Accept: 'application/json', 'User-Agent': 'EVIO/1.0 public charger discovery' } });
    if (!response.ok) {
      console.error('OCM request failed:', response.status);
      return res.status(502).json({ error: 'Open Charge Map is temporarily unavailable.' });
    }
    const result = await response.json();
    if (!Array.isArray(result)) return res.status(502).json({ error: 'Unexpected response from Open Charge Map.' });
    let csvPois: any[] = [];
    try {
      const csv = await readFile(join(process.cwd(), 'data', 'charging_stations.csv'), 'utf8');
      const [header, ...rows] = parseCsv(csv);
      const nearby = rows.map(cells => Object.fromEntries(header.map((key, index) => [key.trim(), cells[index] || ''])) as Record<string, string>)
        .filter(row => {
          const stationLat = Number(row.lat), stationLng = Number(row.lng);
          return Number.isFinite(stationLat) && Number.isFinite(stationLng) && distanceMeters(lat, lng, stationLat, stationLng) <= radius * 1000;
        });
      csvPois = nearby.map(csvPoi);
    } catch (error) { console.error('EVIO CSV data unavailable:', error); }

    // Merge only nearby records (within 80 m) and fill missing OCM fields from the CSV.
    const merged = [...result];
    for (const csvPoiItem of csvPois) {
      const addr = csvPoiItem.AddressInfo;
      const match = merged.find((poi: any) => {
        const existing = poi.AddressInfo || {};
        const distance = distanceMeters(Number(existing.Latitude), Number(existing.Longitude), Number(addr.Latitude), Number(addr.Longitude));
        if (distance > 80) return false;
        const a = String(existing.Title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const b = String(addr.Title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        return a && b ? a.includes(b) || b.includes(a) : distance <= 25;
      });
      if (!match) { merged.push(csvPoiItem); continue; }
      match.Connections = Array.isArray(match.Connections) && match.Connections.length ? match.Connections : csvPoiItem.Connections;
      match.UsageCost = match.UsageCost || csvPoiItem.UsageCost;
      match.EVIOCSV = csvPoiItem.EVIOCSV;
    }
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ stations: merged });
  } catch (error) {
    console.error('OCM lookup failed:', error);
    return res.status(502).json({ error: 'Could not fetch public charging stations.' });
  }
}
