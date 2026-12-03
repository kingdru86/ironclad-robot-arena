import { env } from 'cloudflare:workers';
import { registrationIpHash } from '../../../../lib/account-ip';
import { attemptKey, newPasswordSession, normalizeEmail, normalizeUsername, verifyPassword } from '../../../../lib/password-auth';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };
const json = (body: unknown, status = 200, cookie?: string) => Response.json(body, { status, headers: { ...headers, ...(cookie ? { 'Set-Cookie': cookie } : {}) } });
const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 8;

export async function POST(request: Request) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'Origin mismatch.' }, 403);
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return json({ error: 'JSON required.' }, 415);
  if (!env.DB) return json({ error: 'Sign-in service is unavailable.' }, 503);
  let body: Record<string, unknown>;
  try { const raw = await request.text(); if (raw.length > 1024) return json({ error: 'Request is too large.' }, 413); body = JSON.parse(raw); }
  catch { return json({ error: 'Invalid request.' }, 400); }
  const identifier = normalizeEmail(body.identifier) ?? normalizeUsername(body.identifier);
  if (!identifier || typeof body.password !== 'string' || body.password.length > 128) return json({ error: 'Invalid username/email or password.' }, 400);
  try {
    const ipHash = await registrationIpHash(request.headers);
    if (!ipHash) return json({ error: 'A verified connection address is required to sign in.' }, 503);
    const key = await attemptKey(ipHash, identifier), now = Date.now();
    const attempts = await env.DB.prepare('SELECT attempts,window_started FROM credential_attempts WHERE `key`=?').bind(key).first<{ attempts: number; window_started: number }>();
    if (attempts && attempts.window_started > now - WINDOW_MS && attempts.attempts >= MAX_ATTEMPTS) return json({ error: 'Too many attempts. Try again in 15 minutes.' }, 429);
    const credential = await env.DB.prepare('SELECT user_id,email,password_salt,password_hash,password_iterations FROM player_credentials WHERE username=? OR email=?').bind(identifier, identifier).first<{ user_id: string; email: string; password_salt: string; password_hash: string; password_iterations: number }>();
    const valid = credential ? await verifyPassword(body.password, credential.password_salt, credential.password_hash, credential.password_iterations) : await verifyPassword(body.password, '00000000000000000000000000000000', '0000000000000000000000000000000000000000000000000000000000000000', 600_000);
    if (!valid || !credential) {
      await env.DB.prepare('INSERT INTO credential_attempts(`key`,attempts,window_started) VALUES (?,1,?) ON CONFLICT(`key`) DO UPDATE SET attempts=CASE WHEN window_started<? THEN 1 ELSE attempts+1 END,window_started=CASE WHEN window_started<? THEN excluded.window_started ELSE window_started END').bind(key, now, now - WINDOW_MS, now - WINDOW_MS).run();
      return json({ error: 'Invalid username/email or password.' }, 401);
    }
    const session = await newPasswordSession(new URL(request.url).protocol === 'https:');
    await env.DB.batch([
      env.DB.prepare("INSERT INTO player_sessions(token_hash,user_id,last_activity,created_at,revoked,auth_method) VALUES (?,?,?,?,0,'password')").bind(session.tokenHash, credential.user_id, now, now),
      env.DB.prepare('DELETE FROM credential_attempts WHERE `key`=?').bind(key),
    ]);
    return json({ account: { email: credential.email }, destination: '/play' }, 200, session.cookie);
  } catch (error) { console.error('Credential sign-in failed:',error instanceof Error ? error.message : 'Unknown server error'); return json({ error: 'Sign-in service is unavailable. Try again.' }, 503); }
}
