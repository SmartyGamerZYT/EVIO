import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const memoryCache = new Map<string, { data: any; expiresAt: number }>();
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const circuit = { failures: 0, openUntil: 0 };

async function cacheGet(key: string): Promise<any | null> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (redisUrl && redisToken) {
    try {
      const r = await fetch(`${redisUrl.replace(/\/$/, '')}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${redisToken}` },
        signal: AbortSignal.timeout(1500),
      });
      if (r.ok) {
        const body = await r.json();
        if (typeof body?.result === 'string') return JSON.parse(body.result);
      }
    } catch {}
  }
  const hit = memoryCache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.data;
  if (hit) memoryCache.delete(key);
  return null;
}

async function cacheSet(key: string, value: any, ttlSeconds: number): Promise<void> {
  memoryCache.set(key, { data: value, expiresAt: Date.now() + ttlSeconds * 1000 });
  if (memoryCache.size > 200) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (redisUrl && redisToken) {
    try {
      await fetch(`${redisUrl.replace(/\/$/, '')}/set/${encodeURIComponent(key)}/${encodeURIComponent(JSON.stringify(value))}?EX=${ttlSeconds}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${redisToken}` },
        signal: AbortSignal.timeout(1500),
      });
    } catch {}
  }
}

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
  const startedAt = Date.now();
  const requestId = String(req.headers['x-request-id'] || crypto.randomUUID());
  res.setHeader('X-Request-Id', requestId);
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (bucket && bucket.resetAt > now && bucket.count >= 60) {
    res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
    return res.status(429).json({ error: 'Too many station lookups. Please slow down.' });
  }
  if (!bucket || bucket.resetAt <= now) rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
  else bucket.count += 1;

  const key = process.env.OCM_API_KEY;
  if (!key) return res.status(503).json({ error: 'Open Charge Map API key is not configured.' });
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radius = Math.min(Math.max(Number(req.query.distanceKm) || 25, 1), 50);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return res.status(400).json({ error: 'Invalid search coordinates.' });

  const cacheKey = `stations:${lat.toFixed(2)}:${lng.toFixed(2)}:${Math.round(radius)}`;
  const cached = await cacheGet(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Server-Timing', `total;dur=${Date.now() - startedAt}`);
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ stations: cached });
  }

  try {
    let result: any[] = [];
    if (circuit.openUntil > Date.now()) {
      console.warn(JSON.stringify({ level: 'warn', route: '/api/stations', requestId, msg: 'OCM circuit breaker open; serving CSV fallback' }));
    } else {
      try {
        const url = new URL('https://api.openchargemap.io/v3/poi/');
        url.search = new URLSearchParams({ output: 'json', latitude: String(lat), longitude: String(lng), distance: String(radius), distanceunit: 'KM', maxresults: '100', compact: 'true', verbose: 'false' }).toString();
        const response = await fetch(url, {
          headers: { 'X-API-Key': key, Accept: 'application/json', 'User-Agent': 'EVIO/1.0 public charger discovery' },
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error(`OCM HTTP ${response.status}`);
        const json = await response.json();
        if (!Array.isArray(json)) throw new Error('Unexpected OCM payload');
        result = json;
        circuit.failures = 0;
      } catch (ocmErr) {
        circuit.failures += 1;
        if (circuit.failures >= 3) circuit.openUntil = Date.now() + 60_000;
        console.warn(JSON.stringify({ level: 'warn', route: '/api/stations', requestId, msg: 'OCM lookup failed; falling back to CSV', error: String(ocmErr) }));
      }
    }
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
    await cacheSet(cacheKey, merged, 300);
    res.setHeader('X-Cache', 'MISS');
    res.setHeader('Server-Timing', `total;dur=${Date.now() - startedAt}`);
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    console.log(JSON.stringify({ level: 'info', route: '/api/stations', requestId, count: merged.length, durationMs: Date.now() - startedAt }));
    return res.status(200).json({ stations: merged });
  } catch (error) {
    console.error('OCM lookup failed:', error);
    return res.status(502).json({ error: 'Could not fetch public charging stations.' });
  }
}
