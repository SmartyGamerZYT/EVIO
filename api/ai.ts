import { createRemoteJWKSet, jwtVerify } from 'jose';

const SYSTEM_PROMPT = `You are the technical AI assistant for the Evio electric vehicle charging network. Be precise and concise. Explain electrical units accurately. Quote monetary figures in Indian Rupees (₹ / INR) when relevant. Use headings and bullets when useful.`;
const MAX_BODY_BYTES = 20_000;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 10;
const requestsByIp = new Map<string, { count: number; resetAt: number }>();
let remoteJwks: ReturnType<typeof createRemoteJWKSet> | undefined;

function getText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

async function gemini(prompt: string, context: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('Gemini is not configured.');
  const models = ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite-preview'];
  let lastError = 'Gemini failed.';
  for (const model of models) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ system_instruction: { parts: [{ text: SYSTEM_PROMPT }] }, contents: [{ role: 'user', parts: [{ text: `${context ? `Network context: ${context}\n\n` : ''}${prompt}` }] }], generationConfig: { maxOutputTokens: 700, temperature: 0.2 } }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) { lastError = `Gemini ${model} returned ${response.status}`; continue; }
    const data = await response.json();
    const answer = data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || '').join('').trim();
    if (answer) return answer;
    lastError = `Gemini ${model} returned no answer.`;
  }
  throw new Error(lastError);
}

async function groq(prompt: string, context: string): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error('Groq fallback is not configured.');
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'qwen/qwen3.8-27b', messages: [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: `${context ? `Network context: ${context}\n\n` : ''}${prompt}` }], max_tokens: 700, temperature: 0.2 }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`Groq returned ${response.status}`);
  const data = await response.json();
  const answer = data.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new Error('Groq returned no answer.');
  return answer;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const authHeader = req.headers.authorization;
  const token = typeof authHeader === 'string' && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
  if (!token || !jwksUrl) return res.status(401).json({ error: 'Sign in is required to use the AI assistant.' });
  try {
    remoteJwks ||= createRemoteJWKSet(new URL(jwksUrl));
    await jwtVerify(token, remoteJwks);
  } catch (error) {
    console.warn('AI request rejected because Neon Auth token validation failed.', error);
    return res.status(401).json({ error: 'Your sign-in session is invalid or expired. Please sign in again.' });
  }
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const now = Date.now();
  const bucket = requestsByIp.get(ip);
  if (bucket && bucket.resetAt > now && bucket.count >= RATE_LIMIT) {
    res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
    return res.status(429).json({ error: 'Too many AI requests. Please try again in a minute.' });
  }
  if (!bucket || bucket.resetAt <= now) requestsByIp.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
  else bucket.count += 1;
  if (requestsByIp.size > 5000) {
    for (const [key, value] of requestsByIp) if (value.resetAt <= now) requestsByIp.delete(key);
  }
  const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) return res.status(413).json({ error: 'Request is too large.' });
  let body: Record<string, unknown>;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {}); }
  catch { return res.status(400).json({ error: 'Invalid JSON request.' }); }
  const prompt = getText(body.prompt, 6000);
  const context = getText(body.context, 8000);
  if (!prompt) return res.status(400).json({ error: 'A prompt is required.' });
  try {
    const answer = await gemini(prompt, context);
    return res.status(200).json({ answer, provider: 'gemini' });
  } catch (primaryError) {
    console.warn('Gemini unavailable; trying Groq fallback.', primaryError);
    try { return res.status(200).json({ answer: await groq(prompt, context), provider: 'groq' }); }
    catch (fallbackError) {
      console.error('AI providers unavailable:', fallbackError);
      return res.status(503).json({ error: 'AI service unavailable. Check server configuration and provider quotas.' });
    }
  }
}
