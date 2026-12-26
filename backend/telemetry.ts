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

const CONNECTED_WINDOW_MS = 5 * 60 * 1000;

function formatTelemetryRow(row: any) {
  if (!row) return null;
  const lastSeenMs = row.last_seen ? new Date(row.last_seen).getTime() : 0;
  const isFresh = lastSeenMs > 0 && Date.now() - lastSeenMs <= CONNECTED_WINDOW_MS;
  return {
    socketKey: row.socket_key,
    chargerId: row.charger_id || null,
    readyToPair: row.ready_to_pair || null,
    paired: Boolean(row.paired),
    voltage: row.voltage !== null && row.voltage !== undefined ? Number(row.voltage) : null,
    ampere: row.ampere !== null && row.ampere !== undefined ? Number(row.ampere) : null,
    powerKw: row.power_kw !== null && row.power_kw !== undefined ? Number(row.power_kw) : null,
    energyKwh: row.energy_kwh !== null && row.energy_kwh !== undefined ? Number(row.energy_kwh) : null,
    temperatureC: row.temperature_c !== null && row.temperature_c !== undefined ? Number(row.temperature_c) : null,
    status: row.status || (isFresh ? 'online' : 'offline'),
    lastSeen: row.last_seen ? new Date(row.last_seen).toISOString() : null,
    connected: isFresh,
  };
}

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    const userId = await requireUser(req);
    if (!userId) return res.status(401).json({ error: 'Sign in required.' });
  }
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: 'Database unavailable.' });
  const sql = neon(process.env.DATABASE_URL);

  try {
    await sql`
      CREATE TABLE IF NOT EXISTS socket (
        socket_key TEXT PRIMARY KEY,
        charger_id TEXT,
        ready_to_pair TEXT,
        paired BOOLEAN NOT NULL DEFAULT false,
        voltage NUMERIC(10,2),
        ampere NUMERIC(10,2),
        power_kw NUMERIC(10,3),
        energy_kwh NUMERIC(12,3),
        temperature_c NUMERIC(6,2),
        status TEXT NOT NULL DEFAULT 'online',
        last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    // GET: Read live telemetry from `socket` table for a Smart Socket Key
    if (req.method === 'GET') {
      const socketKey = typeof req.query?.socketKey === 'string' ? req.query.socketKey.trim() : '';
      if (!socketKey) return res.status(400).json({ error: 'Smart Socket Key is required.' });

      const rows = await sql`SELECT * FROM socket WHERE socket_key = ${socketKey} LIMIT 1`;
      if (!rows.length) {
        return res.status(200).json({ connected: false, telemetry: null });
      }
      const telemetry = formatTelemetryRow(rows[0]);
      return res.status(200).json({ connected: Boolean(telemetry?.connected), telemetry });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed.' });
    }

    let body: any = {};
    try { body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {}); }
    catch { return res.status(400).json({ paired: false, connected: false, error: 'Invalid JSON request.' }); }
    const socketKey = typeof body.socketKey === 'string'
      ? body.socketKey.trim().slice(0, 120)
      : (typeof req.headers['x-socket-key'] === 'string' ? req.headers['x-socket-key'].trim().slice(0, 120) : '');

    if (!socketKey) {
      return res.status(400).json({ paired: false, connected: false, error: 'Smart Socket Key is required.' });
    }

    // 1. Hardware turns ON pairing mode and registers its key in `ready_to_pair`
    if (body.mode === 'pairing' || body.pairing === true) {
      const rows = await sql`
        INSERT INTO socket (socket_key, ready_to_pair, paired, status, last_seen, updated_at)
        VALUES (${socketKey}, ${socketKey}, false, 'pairing', NOW(), NOW())
        ON CONFLICT (socket_key) DO UPDATE SET
          ready_to_pair = ${socketKey},
          paired = false,
          status = 'pairing',
          last_seen = NOW(),
          updated_at = NOW()
        RETURNING *
      `;
      return res.status(200).json({ ok: true, readyToPair: true, telemetry: formatTelemetryRow(rows[0]) });
    }

    // 2. Hub Owner clicks "Pair": check if key is in `ready_to_pair`; if so, clear it and mark paired
    if (body.action === 'pair' || body.action === 'check') {
      const userId = await requireUser(req);
      if (!userId) return res.status(401).json({ error: 'Sign in required.' });

      const rows = await sql`
        SELECT * FROM socket
        WHERE socket_key = ${socketKey}
          AND ready_to_pair = ${socketKey}
        LIMIT 1
      `;
      if (!rows.length) {
        return res.status(200).json({
          paired: false,
          connected: false,
          telemetry: null,
          message: 'Socket is not in pairing mode',
        });
      }

      const updated = await sql`
        UPDATE socket
        SET ready_to_pair = NULL,
            paired = true,
            status = 'online',
            updated_at = NOW()
        WHERE socket_key = ${socketKey}
        RETURNING *
      `;
      const telemetry = formatTelemetryRow(updated[0]);
      return res.status(200).json({
        paired: true,
        connected: true,
        telemetry,
        message: 'Paired successfully',
      });
    }

    // 3. Hardware Smart Socket pushes telemetry every 10 seconds with its key
    const voltage = Number.isFinite(Number(body.voltage)) ? Number(body.voltage) : null;
    const ampere = Number.isFinite(Number(body.ampere)) ? Number(body.ampere) : null;
    const powerKw = Number.isFinite(Number(body.powerKw))
      ? Number(body.powerKw)
      : (voltage !== null && ampere !== null ? Number(((voltage * ampere) / 1000).toFixed(3)) : null);
    const energyKwh = Number.isFinite(Number(body.energyKwh)) ? Number(body.energyKwh) : null;
    const temperatureC = Number.isFinite(Number(body.temperatureC)) ? Number(body.temperatureC) : null;
    const chargerId = typeof body.chargerId === 'string' ? body.chargerId.trim().slice(0, 200) : null;
    const status = typeof body.status === 'string' && ['online', 'charging', 'idle', 'fault', 'offline'].includes(body.status)
      ? body.status
      : (ampere !== null && ampere > 0.2 ? 'charging' : 'online');

    const rows = await sql`
      INSERT INTO socket (
        socket_key, charger_id, voltage, ampere, power_kw, energy_kwh, temperature_c, status, last_seen, updated_at
      ) VALUES (
        ${socketKey}, ${chargerId}, ${voltage}, ${ampere}, ${powerKw}, ${energyKwh}, ${temperatureC}, ${status}, NOW(), NOW()
      )
      ON CONFLICT (socket_key) DO UPDATE SET
        charger_id = COALESCE(EXCLUDED.charger_id, socket.charger_id),
        voltage = COALESCE(EXCLUDED.voltage, socket.voltage),
        ampere = COALESCE(EXCLUDED.ampere, socket.ampere),
        power_kw = COALESCE(EXCLUDED.power_kw, socket.power_kw),
        energy_kwh = COALESCE(EXCLUDED.energy_kwh, socket.energy_kwh),
        temperature_c = COALESCE(EXCLUDED.temperature_c, socket.temperature_c),
        status = EXCLUDED.status,
        last_seen = NOW(),
        updated_at = NOW()
      RETURNING *
    `;

    const telemetry = formatTelemetryRow(rows[0]);
    return res.status(200).json({ ok: true, connected: true, telemetry });
  } catch (err) {
    console.error('Telemetry API error:', err);
    return res.status(500).json({ paired: false, connected: false, error: 'Telemetry service unavailable.' });
  }
}
