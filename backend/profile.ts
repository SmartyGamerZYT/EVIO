import { neon } from '@neondatabase/serverless';
import { createRemoteJWKSet, jwtVerify } from 'jose';

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;
const OWNER_EMAIL = 'kshitijpawar33@gmail.com';

interface AuthIdentity {
  userId: string;
  email: string;
  name: string;
  emailVerified: boolean;
  image: string;
}

function isOwnerEmail(email: string): boolean {
  return email.trim().toLowerCase() === OWNER_EMAIL;
}

async function requireAuth(req: any): Promise<AuthIdentity | null> {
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
      name: typeof payload.name === 'string' ? payload.name : '',
      emailVerified: Boolean(payload.email_verified ?? payload.emailVerified),
      image: typeof payload.picture === 'string' ? payload.picture : (typeof payload.image === 'string' ? payload.image : ''),
    };
  } catch { return null; }
}

function isAdminUser(userId: string, email: string): boolean {
  if (isOwnerEmail(email)) return true;
  const adminIds = (process.env.EVIO_ADMIN_USER_IDS || '').split(',').map((v: string) => v.trim()).filter(Boolean);
  return adminIds.includes(userId);
}

function rowToProfile(row: any, emailFallback: string) {
  const email = row.email || emailFallback || '';
  const role = isAdminUser(row.user_id, email)
    ? 'supervisor'
    : (row.role === 'hub' ? 'hub' : 'driver');
  return {
    id: row.user_id,
    name: row.name || email || 'EVIO user',
    email,
    phone: row.phone || '',
    role,
    avatar: row.avatar || '',
    isVerified: Boolean(row.is_verified),
    walletBalance: Number(row.wallet_balance || 0),
    ...(row.subscription_tier ? { subscriptionTier: row.subscription_tier } : {}),
    ...(row.subscription_expires_at ? { subscriptionExpiresAt: new Date(row.subscription_expires_at).toISOString() } : {}),
    savedChargerIds: Array.isArray(row.saved_charger_ids) ? row.saved_charger_ids : [],
    autoAcceptBookings: Boolean(row.auto_accept_bookings),
    hasV2VCapableVehicle: Boolean(row.has_v2v_capable_vehicle),
    ...(row.vehicle ? { vehicle: row.vehicle } : {}),
  };
}

export default async function handler(req: any, res: any) {
  const auth = await requireAuth(req);
  if (!auth) return res.status(401).json({ error: 'Sign in required.' });
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return res.status(503).json({ error: 'Database is not configured.' });
  const sql = neon(connectionString);

  try {
    await sql`
      CREATE TABLE IF NOT EXISTS evio_profiles (
        user_id TEXT PRIMARY KEY,
        email TEXT NOT NULL DEFAULT '',
        name TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'driver',
        avatar TEXT NOT NULL DEFAULT '',
        is_verified BOOLEAN NOT NULL DEFAULT false,
        wallet_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
        subscription_tier TEXT,
        subscription_expires_at TIMESTAMPTZ,
        saved_charger_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        auto_accept_bookings BOOLEAN NOT NULL DEFAULT false,
        vehicle JSONB,
        has_v2v_capable_vehicle BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    const isAdmin = isAdminUser(auth.userId, auth.email);

    if (req.method === 'GET') {
      let rows = await sql`SELECT * FROM evio_profiles WHERE user_id = ${auth.userId} LIMIT 1`;
      if (!rows.length && auth.email) {
        // Fallback match by email so role persists if the user switched auth providers (e.g., email -> Google)
        rows = await sql`SELECT * FROM evio_profiles WHERE LOWER(email) = LOWER(${auth.email}) ORDER BY updated_at DESC LIMIT 1`;
        if (rows.length) {
          const existing = rows[0];
          const syncedRole = isAdmin ? 'supervisor' : (existing.role === 'hub' ? 'hub' : 'driver');
          const upserted = await sql`
            INSERT INTO evio_profiles (
              user_id, email, name, phone, role, avatar, is_verified,
              wallet_balance, subscription_tier, subscription_expires_at,
              saved_charger_ids, auto_accept_bookings, vehicle, has_v2v_capable_vehicle
            ) VALUES (
              ${auth.userId}, ${auth.email || existing.email}, ${existing.name || auth.name || auth.email},
              ${existing.phone || ''}, ${syncedRole}, ${existing.avatar || auth.image || ''},
              ${Boolean(existing.is_verified || auth.emailVerified)}, ${Number(existing.wallet_balance || 0)},
              ${existing.subscription_tier || null}, ${existing.subscription_expires_at || null},
              ${JSON.stringify(Array.isArray(existing.saved_charger_ids) ? existing.saved_charger_ids : [])}::jsonb,
              ${Boolean(existing.auto_accept_bookings)}, ${existing.vehicle ? JSON.stringify(existing.vehicle) : null}::jsonb,
              ${Boolean(existing.has_v2v_capable_vehicle)}
            )
            ON CONFLICT (user_id) DO UPDATE SET
              email = COALESCE(NULLIF(EXCLUDED.email, ''), evio_profiles.email),
              updated_at = NOW()
            RETURNING *
          `;
          return res.status(200).json({ profile: rowToProfile(upserted[0], auth.email) });
        }
      }
      if (!rows.length) return res.status(200).json({ profile: null });
      return res.status(200).json({ profile: rowToProfile(rows[0], auth.email) });
    }

    let body: any = {};
    try {
      body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    } catch {
      return res.status(400).json({ error: 'Invalid JSON request.' });
    }

    if (req.method === 'POST') {
      // Admin action: credit approved manual payment (wallet top-up or subscription) to target user
      if (body.action === 'credit_payment') {
        if (!isAdmin) return res.status(403).json({ error: 'Supervisor access required.' });
        const targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId.trim() : '';
        const amount = Number(body.amount);
        const kind = body.kind;
        const plan = body.plan;
        if (!targetUserId || !Number.isFinite(amount) || amount <= 0) {
          return res.status(400).json({ error: 'Invalid payment credit payload.' });
        }
        if (kind === 'wallet_topup') {
          await sql`
            INSERT INTO evio_profiles (user_id, wallet_balance, updated_at)
            VALUES (${targetUserId}, ${amount}, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
              wallet_balance = evio_profiles.wallet_balance + ${amount},
              updated_at = NOW()
          `;
          return res.status(200).json({ ok: true });
        }
        if (kind === 'subscription' && ['monthly', 'quarterly', 'annual'].includes(plan)) {
          const expires = new Date();
          if (plan === 'monthly') expires.setMonth(expires.getMonth() + 1);
          if (plan === 'quarterly') expires.setMonth(expires.getMonth() + 3);
          if (plan === 'annual') expires.setFullYear(expires.getFullYear() + 1);
          await sql`
            INSERT INTO evio_profiles (user_id, subscription_tier, subscription_expires_at, updated_at)
            VALUES (${targetUserId}, ${plan}, ${expires.toISOString()}, NOW())
            ON CONFLICT (user_id) DO UPDATE SET
              subscription_tier = ${plan},
              subscription_expires_at = ${expires.toISOString()},
              updated_at = NOW()
          `;
          return res.status(200).json({ ok: true });
        }
        return res.status(200).json({ ok: true });
      }

      // Create/ensure user profile on signup or sign-in.
      // CRITICAL: Never overwrite an existing user's saved role during sign-in!
      const requestedRole = body.role === 'hub' ? 'hub' : 'driver';
      const email = (typeof body.email === 'string' && body.email.trim()) ? body.email.trim() : auth.email;
      const name = (typeof body.name === 'string' && body.name.trim()) ? body.name.trim().slice(0, 80) : (auth.name || email || 'EVIO user');
      const avatar = (typeof body.avatar === 'string' && body.avatar.length < 3_000_000) ? body.avatar : auth.image;
      const isVerified = Boolean(body.isVerified ?? auth.emailVerified);
      const roleToInsert = isAdminUser(auth.userId, email) ? 'supervisor' : requestedRole;

      // Check if profile already exists by email first (handles auth provider switching)
      let existingRole: string | null = null;
      if (email) {
        const emailRows = await sql`SELECT role FROM evio_profiles WHERE LOWER(email) = LOWER(${email}) LIMIT 1`;
        if (emailRows.length && (emailRows[0].role === 'hub' || emailRows[0].role === 'supervisor')) {
          existingRole = emailRows[0].role;
        }
      }
      const initialRole = isAdminUser(auth.userId, email)
        ? 'supervisor'
        : (existingRole === 'hub' ? 'hub' : roleToInsert);

      const rows = await sql`
        INSERT INTO evio_profiles (user_id, email, name, role, avatar, is_verified, updated_at)
        VALUES (${auth.userId}, ${email}, ${name}, ${initialRole}, ${avatar}, ${isVerified}, NOW())
        ON CONFLICT (user_id) DO UPDATE SET
          email = COALESCE(NULLIF(EXCLUDED.email, ''), evio_profiles.email),
          name = COALESCE(NULLIF(evio_profiles.name, ''), EXCLUDED.name),
          avatar = COALESCE(NULLIF(evio_profiles.avatar, ''), EXCLUDED.avatar),
          is_verified = (evio_profiles.is_verified OR EXCLUDED.is_verified),
          role = CASE
            WHEN ${isAdminUser(auth.userId, email)} THEN 'supervisor'
            ELSE evio_profiles.role
          END,
          updated_at = NOW()
        RETURNING *
      `;
      return res.status(200).json({ profile: rowToProfile(rows[0], email) });
    }

    if (req.method === 'PATCH') {
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : undefined;
      const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : undefined;
      const avatar = typeof body.avatar === 'string' && body.avatar.length < 3_000_000 ? body.avatar : undefined;
      const savedChargerIds = Array.isArray(body.savedChargerIds) ? body.savedChargerIds.filter((id: unknown) => typeof id === 'string') : undefined;
      const autoAcceptBookings = typeof body.autoAcceptBookings === 'boolean' ? body.autoAcceptBookings : undefined;
      const hasV2VCapableVehicle = typeof body.hasV2VCapableVehicle === 'boolean' ? body.hasV2VCapableVehicle : undefined;
      const vehicle = body.vehicle && typeof body.vehicle === 'object' ? body.vehicle : undefined;

      // Ensure row exists first
      await sql`
        INSERT INTO evio_profiles (user_id, email, name, role, is_verified)
        VALUES (${auth.userId}, ${auth.email}, ${auth.name || auth.email || 'EVIO user'}, ${isAdmin ? 'supervisor' : 'driver'}, ${auth.emailVerified})
        ON CONFLICT (user_id) DO NOTHING
      `;

      const rows = await sql`
        UPDATE evio_profiles SET
          name = COALESCE(${name ?? null}, name),
          phone = COALESCE(${phone ?? null}, phone),
          avatar = COALESCE(${avatar ?? null}, avatar),
          saved_charger_ids = COALESCE(${savedChargerIds !== undefined ? JSON.stringify(savedChargerIds) : null}::jsonb, saved_charger_ids),
          auto_accept_bookings = COALESCE(${autoAcceptBookings ?? null}, auto_accept_bookings),
          has_v2v_capable_vehicle = COALESCE(${hasV2VCapableVehicle ?? null}, has_v2v_capable_vehicle),
          vehicle = COALESCE(${vehicle !== undefined ? JSON.stringify(vehicle) : null}::jsonb, vehicle),
          updated_at = NOW()
        WHERE user_id = ${auth.userId}
        RETURNING *
      `;
      return res.status(200).json({ profile: rowToProfile(rows[0], auth.email) });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (error) {
    console.error('Profile API failed:', error);
    return res.status(500).json({ error: 'Could not access user profile.' });
  }
}
