import { neon } from '@neondatabase/serverless';
import { createRemoteJWKSet, jwtVerify } from 'jose';

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;
const OWNER_EMAIL = 'kshitijpawar33@gmail.com';

function isOwnerEmail(email: string): boolean {
  return email.trim().toLowerCase() === OWNER_EMAIL;
}

async function requireAuth(req: any): Promise<{ userId: string; email: string } | null> {
  const header = req.headers.authorization;
  const token = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : '';
  const url = process.env.NEON_AUTH_JWKS_URL;
  if (!token || !url) return null;
  try {
    jwks ||= createRemoteJWKSet(new URL(url));
    const { payload } = await jwtVerify(token, jwks);
    if (typeof payload.sub !== 'string') return null;
    return {
      userId: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : '',
    };
  } catch { return null; }
}

const collections = ['chargers', 'bookings', 'disputes', 'batteryDeliveries', 'franchiseApplications', 'v2vRequests', 'chatMessages', 'onlineDrivers', 'paymentRequests'];
const adminEditableCollections = new Set(['chargers', 'disputes', 'franchiseApplications', 'paymentRequests']);
const limit = 2_000_000;

export default async function handler(req: any, res: any) {
  const auth = await requireAuth(req);
  if (!auth) return res.status(401).json({ error: 'Sign in required.' });
  const userId = auth.userId;
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'Database is not configured.' });
  const sql = neon(process.env.DATABASE_URL);
  try {
    await sql`CREATE TABLE IF NOT EXISTS evio_records (collection TEXT NOT NULL, record_id TEXT NOT NULL, owner_id TEXT NOT NULL, record JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(collection, record_id))`;
    const adminIds = (process.env.EVIO_ADMIN_USER_IDS || '').split(',').map((value: string) => value.trim()).filter(Boolean);
    const isAdmin = isOwnerEmail(auth.email) || adminIds.includes(userId);

    if (req.method === 'GET') {
      const rows = isAdmin
        ? await sql`SELECT collection, record_id, owner_id, record FROM evio_records`
        : await sql`
            SELECT collection, record_id, owner_id, record
            FROM evio_records
            WHERE owner_id = ${userId}
               OR (collection = 'chargers' AND COALESCE((record->>'listingStatus'), '') = 'live')
               OR (collection = 'v2vRequests' AND COALESCE((record->>'status'), '') = 'broadcasting')
               OR (collection = 'bookings' AND (COALESCE((record->>'hostId'), '') = ${userId} OR COALESCE((record->>'driverId'), '') = ${userId}))
               OR (collection = 'batteryDeliveries' AND (COALESCE((record->>'hubId'), '') = ${userId} OR COALESCE((record->>'driverId'), '') = ${userId}))
          `;
      return res.status(200).json({ rows });
    }

    if (req.method === 'DELETE') {
      let body: any = {};
      try { body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {}); }
      catch { return res.status(400).json({ error: 'Invalid JSON request.' }); }
      const collection = typeof body.collection === 'string' ? body.collection : '';
      const recordId = typeof body.recordId === 'string' ? body.recordId : '';
      if (!collections.includes(collection) || !recordId) return res.status(400).json({ error: 'Invalid delete request.' });
      if (isAdmin) {
        await sql`DELETE FROM evio_records WHERE collection = ${collection} AND record_id = ${recordId}`;
      } else {
        await sql`DELETE FROM evio_records WHERE collection = ${collection} AND record_id = ${recordId} AND owner_id = ${userId}`;
      }
      return res.status(200).json({ ok: true });
    }

    if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed.' });
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    if (Buffer.byteLength(raw, 'utf8') > limit) return res.status(413).json({ error: 'Payload too large.' });
    let body: any = {};
    try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; }
    catch { return res.status(400).json({ error: 'Invalid JSON request.' }); }
    if (!body?.records || typeof body.records !== 'object') return res.status(400).json({ error: 'Invalid records.' });

    for (const collection of collections) {
      const records = body.records[collection];
      if (!Array.isArray(records) || records.length === 0) continue;
      const validRecords = records.filter(
        (record: any) =>
          record &&
          typeof record.id === 'string' &&
          record.id.length > 0 &&
          record.id.length <= 200 &&
          !(collection === 'chargers' && record.isPublicStation)
      );
      if (validRecords.length === 0) continue;

      const recordIds = validRecords.map((r: any) => r.id);
      const recordPayloads = validRecords.map((r: any) => JSON.stringify(r));

      // Single batched UNNEST upsert per collection (eliminates N+1 queries)
      if (isAdmin && adminEditableCollections.has(collection)) {
        await sql`
          INSERT INTO evio_records (collection, record_id, owner_id, record, updated_at)
          SELECT ${collection}, u.id, ${userId}, u.payload::jsonb, NOW()
          FROM UNNEST(${recordIds}::text[], ${recordPayloads}::text[]) AS u(id, payload)
          ON CONFLICT (collection, record_id) DO UPDATE SET
            record = EXCLUDED.record,
            updated_at = NOW()
        `;
      } else {
        await sql`
          INSERT INTO evio_records (collection, record_id, owner_id, record, updated_at)
          SELECT ${collection}, u.id, ${userId}, u.payload::jsonb, NOW()
          FROM UNNEST(${recordIds}::text[], ${recordPayloads}::text[]) AS u(id, payload)
          ON CONFLICT (collection, record_id) DO UPDATE SET
            record = EXCLUDED.record,
            updated_at = NOW()
          WHERE evio_records.owner_id = ${userId}
        `;
      }
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Shared state API failed:', error);
    return res.status(500).json({ error: 'Could not sync records.' });
  }
}
