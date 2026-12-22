import { neon } from '@neondatabase/serverless';
import { createRemoteJWKSet, jwtVerify } from 'jose';

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

async function requireUser(req: any): Promise<string | null> {
  const header = req.headers.authorization;
  const token = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : '';
  const url = process.env.NEON_AUTH_JWKS_URL;
  if (!token || !url) return null;
  try {
    jwks ||= createRemoteJWKSet(new URL(url));
    const { payload } = await jwtVerify(token, jwks);
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch { return null; }
}

export default async function handler(req: any, res: any) {
  const user = await requireUser(req);
  if (!user) return res.status(401).json({ error: 'Sign in required.' });
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'Database unavailable.' });
  const sql = neon(process.env.DATABASE_URL);
  try {
    await sql`CREATE TABLE IF NOT EXISTS evio_queue (booking_id TEXT PRIMARY KEY, charger_id TEXT NOT NULL, driver_id TEXT NOT NULL, host_id TEXT NOT NULL, priority BOOLEAN NOT NULL DEFAULT false, status TEXT NOT NULL DEFAULT 'requested', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), details JSONB NOT NULL DEFAULT '{}'::jsonb)`;
    if (req.method === 'POST') {
      const { bookingId, chargerId, hostId, priority, details } = req.body || {};
      if (![bookingId, chargerId, hostId].every(v => typeof v === 'string' && v.length > 0 && v.length < 200)) return res.status(400).json({ error: 'Invalid booking.' });
      await sql`INSERT INTO evio_queue (booking_id, charger_id, driver_id, host_id, priority, details) VALUES (${bookingId}, ${chargerId}, ${user}, ${hostId}, ${Boolean(priority)}, ${JSON.stringify(details || {})}::jsonb) ON CONFLICT (booking_id) DO NOTHING`;
    } else if (req.method === 'PATCH') {
      const { bookingId, status } = req.body || {};
      if (!['confirmed', 'rejected', 'active', 'completed', 'cancelled'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
      await sql`UPDATE evio_queue SET status = ${status} WHERE booking_id = ${bookingId} AND (host_id = ${user} OR driver_id = ${user})`;
    } else if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
    const rows = await sql`SELECT booking_id, charger_id, driver_id, host_id, priority, status, created_at, details FROM evio_queue WHERE driver_id = ${user} OR host_id = ${user} OR (status = 'requested' AND charger_id IN (SELECT charger_id FROM evio_queue WHERE driver_id = ${user}))`;
    return res.status(200).json({ rows });
  } catch { return res.status(500).json({ error: 'Queue unavailable.' }); }
}
