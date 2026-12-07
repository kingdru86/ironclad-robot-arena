import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../../chatgpt-auth';
import { getPlayerAccount } from '../../../../lib/player-account';
import { registrationIpHash } from '../../../../lib/account-ip';
import { hashPassword, newPasswordSession, normalizeEmail, normalizeUsername, validPassword } from '../../../../lib/password-auth';
import { recordActivity } from '../../../../lib/newspaper';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };
const json = (body: unknown, status = 200, cookie?: string) => Response.json(body, { status, headers: { ...headers, ...(cookie ? { 'Set-Cookie': cookie } : {}) } });

export async function POST(request: Request) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'Origin mismatch.' }, 403);
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return json({ error: 'JSON required.' }, 415);
  if (!env.DB) return json({ error: 'Account service is unavailable.' }, 503);
  let body: Record<string, unknown>;
  try { const raw = await request.text(); if (raw.length > 2048) return json({ error: 'Request is too large.' }, 413); body = JSON.parse(raw); }
  catch { return json({ error: 'Invalid request.' }, 400); }
  const username = normalizeUsername(body.username), email = normalizeEmail(body.email), password = body.password;
  if (!username) return json({ error: 'Username must be 3–18 letters, numbers, _ or -, beginning with a letter.' }, 400);
  if (!email) return json({ error: 'Enter a valid email address.' }, 400);
  if (!validPassword(password)) return json({ error: 'Use a password of 15–128 characters.' }, 400);
  const identity = await getChatGPTUser();
  if (identity && email !== identity.email.toLowerCase()) return json({ error: 'Use the email address on your signed-in ChatGPT account to link it.' }, 400);
  try {
    const existing = identity ? await getPlayerAccount(identity.userId) : null;
    if (existing && await env.DB.prepare('SELECT user_id FROM player_credentials WHERE user_id=?').bind(identity!.userId).first()) return json({ error: 'Password sign-in is already linked to this account.' }, 409);
    const ipHash = existing ? null : await registrationIpHash(request.headers);
    if (!existing && !ipHash) return json({ error: 'A verified connection address is required to register.' }, 503);
    const ipLimit = (env as { ACCOUNT_IP_LIMIT?: number }).ACCOUNT_IP_LIMIT ?? 1;
    const ipSlot = existing ? 0 : ipLimit > 1
      ? Number((await env.DB.prepare('SELECT COALESCE(MAX(ip_slot),0) AS last_slot FROM player_accounts WHERE ip_hash=?').bind(ipHash).first<{ last_slot: number }>())?.last_slot ?? 0) + 1
      : (await env.DB.prepare('SELECT user_id FROM player_accounts WHERE ip_hash=?').bind(ipHash).first()) ? 2 : 1;
    if (!existing && ipSlot > ipLimit) return json({ error: `This connection has reached its ${ipLimit}-account registration limit.` }, 409);
    const userId = identity?.userId ?? `local:${crypto.randomUUID()}`;
    const now = Date.now(), createdAt = new Date(now).toISOString();
    const passwordRecord = await hashPassword(password);
    const session = identity ? null : await newPasswordSession(new URL(request.url).protocol === 'https:');
    const statements = [];
    if (!existing) statements.push(ipLimit > 1
      ? env.DB.prepare('INSERT INTO player_accounts (user_id,callsign,ip_hash,ip_slot,created_at,cell_number) VALUES (?,?,?,?,?,(SELECT COALESCE(MAX(cell_number) + 1, 1000000) FROM player_accounts))').bind(userId, username.toUpperCase(), ipHash, ipSlot, createdAt)
      : env.DB.prepare('INSERT INTO player_accounts (user_id,callsign,ip_hash,created_at,cell_number) VALUES (?,?,?,?,(SELECT COALESCE(MAX(cell_number) + 1, 1000000) FROM player_accounts))').bind(userId, username.toUpperCase(), ipHash, createdAt));
    statements.push(env.DB.prepare('INSERT INTO player_credentials (user_id,username,email,password_salt,password_hash,password_iterations,created_at) VALUES (?,?,?,?,?,?,?)').bind(userId, username, email, passwordRecord.salt, passwordRecord.hash, passwordRecord.iterations, createdAt));
    if (session) statements.push(env.DB.prepare("INSERT INTO player_sessions (token_hash,user_id,last_activity,created_at,revoked,auth_method) VALUES (?,?,?,?,0,'password')").bind(session.tokenHash, userId, now, now));
    await env.DB.batch(statements);
    try { await recordActivity(userId, 'account', existing ? 'Password sign-in linked' : 'Pilot account registered', `${existing?.callsign ?? username.toUpperCase()} entered IRONCLAD`); } catch { /* Registration already committed. */ }
    return json({ account: { username, email, callsign: existing?.callsign ?? username.toUpperCase() }, linked: Boolean(existing) }, 201, session?.cookie);
  } catch (error) {
    if (error instanceof Error && /unique|constraint/i.test(error.message)) return json({ error: 'That username or email is already registered.' }, 409);
    console.error('Credential registration failed:', error instanceof Error ? error.message : 'Unknown server error');
    return json({ error: 'Could not create your account. Try again.' }, 503);
  }
}
