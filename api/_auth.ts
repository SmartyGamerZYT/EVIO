import { createRemoteJWKSet, jwtVerify } from 'jose';

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

export interface AuthIdentity {
  userId: string;
  email: string;
  name: string;
  emailVerified: boolean;
  image: string;
}

export const OWNER_EMAIL = 'kshitijpawar33@gmail.com';

export function isOwnerEmail(email: string): boolean {
  return email.trim().toLowerCase() === OWNER_EMAIL;
}

export async function requireAuth(req: any): Promise<AuthIdentity | null> {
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

export async function requireUser(req: any): Promise<string | null> {
  const auth = await requireAuth(req);
  return auth?.userId || null;
}
