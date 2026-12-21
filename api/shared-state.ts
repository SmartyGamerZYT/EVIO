import { neon } from '@neondatabase/serverless';
import { requireUser } from './_auth';

const collections = ['chargers', 'bookings', 'disputes', 'batteryDeliveries', 'franchiseApplications', 'v2vRequests', 'chatMessages', 'onlineDrivers', 'paymentRequests'];
const limit = 2_000_000;

export default async function handler(req: any, res: any) {
  const userId = await requireUser(req);
  if (!userId) return res.status(401).json({ error: 'Sign in required.' });
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'Database is not configured.' });
  const sql = neon(process.env.DATABASE_URL);
  try {
    await sql`CREATE TABLE IF NOT EXISTS evio_records (collection TEXT NOT NULL, record_id TEXT NOT NULL, owner_id TEXT NOT NULL, record JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(collection, record_id))`;
    const adminIds = (process.env.EVIO_ADMIN_USER_IDS || '').split(',').map((value: string) => value.trim()).filter(Boolean);
    const isAdmin = adminIds.includes(userId);
    if (req.method === 'GET') {
      const rows = isAdmin
        ? await sql`SELECT collection, record_id, owner_id, record FROM evio_records`
        : await sql`SELECT collection, record_id, owner_id, record FROM evio_records WHERE owner_id = ${userId}`;
      return res.status(200).json({ rows });
    }
    if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed.' });
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    if (Buffer.byteLength(raw, 'utf8') > limit) return res.status(413).json({ error: 'Payload too large.' });
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!body?.records || typeof body.records !== 'object') return res.status(400).json({ error: 'Invalid records.' });
    for (const collection of collections) {
      const records = body.records[collection];
      if (!Array.isArray(records)) continue;
      for (const record of records) {
        if (!record || typeof record.id !== 'string' || record.id.length > 200) continue;
        await sql`INSERT INTO evio_records (collection, record_id, owner_id, record, updated_at) VALUES (${collection}, ${record.id}, ${userId}, ${JSON.stringify(record)}::jsonb, NOW()) ON CONFLICT (collection, record_id) DO UPDATE SET record = EXCLUDED.record, updated_at = NOW() WHERE evio_records.owner_id = ${userId}`;
      }
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Shared state API failed:', error);
    return res.status(500).json({ error: 'Could not sync records.' });
  }
}
