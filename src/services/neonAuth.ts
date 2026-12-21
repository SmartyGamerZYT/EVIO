import { createAuthClient } from '@neon/auth';

const authUrl = (import.meta as any).env?.VITE_NEON_AUTH_URL as string | undefined;

export const neonAuthClient = authUrl ? createAuthClient(authUrl) : null;
