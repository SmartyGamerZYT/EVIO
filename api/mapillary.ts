function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number) {
  const rad = Math.PI / 180, dLat = (bLat - aLat) * rad, dLng = (bLng - aLng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  const token = process.env.MAPILLARY_ACCESS_TOKEN;
  if (!token) return res.status(503).json({ error: 'Mapillary is not configured.' });
  const lat = Number(req.query.lat), lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return res.status(400).json({ error: 'Invalid station coordinates.' });
  const latDelta = 0.0003;
  const lngDelta = latDelta / Math.max(Math.cos(lat * Math.PI / 180), 0.2);
  const url = new URL('https://graph.mapillary.com/images');
  url.search = new URLSearchParams({
    access_token: token,
    fields: 'id,thumb_1024_url,geometry,captured_at,creator',
    bbox: `${lng - lngDelta},${lat - latDelta},${lng + lngDelta},${lat + latDelta}`,
    limit: '20'
  }).toString();
  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) return res.status(502).json({ error: 'Mapillary image lookup failed.' });
    const body = await response.json();
    const images = (Array.isArray(body.data) ? body.data : []).map((image: any) => {
      const [imageLng, imageLat] = image.geometry?.coordinates || [];
      return { id: String(image.id), url: image.thumb_1024_url, distanceMeters: distanceMeters(lat, lng, Number(imageLat), Number(imageLng)), capturedAt: image.captured_at, creatorName: image.creator?.username || 'Mapillary contributor' };
    }).filter((image: any) => typeof image.url === 'string' && image.url.startsWith('https://') && image.distanceMeters <= 35)
      .sort((a: any, b: any) => a.distanceMeters - b.distanceMeters).slice(0, 3);
    res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json({ images });
  } catch (error) {
    console.error('Mapillary image lookup failed:', error);
    return res.status(502).json({ error: 'Could not fetch nearby imagery.' });
  }
}
