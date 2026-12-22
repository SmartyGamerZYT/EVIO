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

const allowedKeys = ['chargers', 'bookings', 'disputes', 'batteryDeliveries', 'franchiseApplications', 'v2vRequests', 'chatMessages', 'onlineDrivers'];
const MAX_BYTES = 2_000_000;

export default async function handler(req: any, res: any) {
  const userId = await requireUser(req);
  if (!userId) return res.status(401).json({ error: 'Sign in required.' });
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return res.status(503).json({ error: 'Database is not configured.' });
  const sql = neon(connectionString);
  try {
    await sql`CREATE TABLE IF NOT EXISTS evio_user_state (user_id TEXT PRIMARY KEY, state JSONB NOT NULL DEFAULT '{}'::jsonb, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    if (req.method === 'GET') {
      const rows = await sql`SELECT state FROM evio_user_state WHERE user_id = ${userId} LIMIT 1`;
      return res.status(200).json({ state: rows[0]?.state || null });
    }
    if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed.' });
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    if (Buffer.byteLength(raw, 'utf8') > MAX_BYTES) return res.status(413).json({ error: 'State payload is too large.' });
    const parsed = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!parsed || typeof parsed !== 'object' || !parsed.state || typeof parsed.state !== 'object') return res.status(400).json({ error: 'Invalid state payload.' });
    const state: Record<string, unknown> = {};
    for (const key of allowedKeys) if (Array.isArray(parsed.state[key])) state[key] = parsed.state[key];
    await sql`INSERT INTO evio_user_state (user_id, state, updated_at) VALUES (${userId}, ${JSON.stringify(state)}::jsonb, NOW()) ON CONFLICT (user_id) DO UPDATE SET state = EXCLUDED.state, updated_at = NOW()`;
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('User state API failed:', error);
    return res.status(500).json({ error: 'Could not access account data.' });
  }
}
