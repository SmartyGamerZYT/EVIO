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
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ stations: result });
  } catch (error) {
    console.error('OCM lookup failed:', error);
    return res.status(502).json({ error: 'Could not fetch public charging stations.' });
  }
}
