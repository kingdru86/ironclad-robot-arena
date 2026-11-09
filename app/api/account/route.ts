import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import { getPlayerAccount, validCallsign } from '../../../lib/player-account';
import { recordActivity } from '../../../lib/newspaper';
import { registrationIpHash, claimLegacyAccountIp } from '../../../lib/account-ip';

export const dynamic = 'force-dynamic';
const responseHeaders = { 'Cache-Control': 'private, no-store', 'Vary': 'oai-authenticated-user-id' };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: responseHeaders });

export async function GET(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: 'Sign in to view your account.' }, 401);
  try { await claimLegacyAccountIp(user.userId, request.headers); return json({ account: await getPlayerAccount(user.userId) }); }
  catch { return json({ error: 'Account service is unavailable. Try again shortly.' }, 503); }
}

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: 'Sign in to register.' }, 401);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'Origin mismatch.' }, 403);
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return json({ error: 'JSON required.' }, 415);
  if (!env.DB) return json({ error: 'Account service is unavailable.' }, 503);
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 1024) return json({ error: 'Request is too large.' }, 413);
    body = JSON.parse(raw);
  } catch { return json({ error: 'Invalid request.' }, 400); }
  const rawCallsign = (body as { callsign?: unknown } | null)?.callsign;
  if (!validCallsign(rawCallsign)) return json({ error: 'Use 3–18 characters: letters, numbers, _ or -. Start with a letter.' }, 400);
  const callsign = rawCallsign.toUpperCase();
  try {
    const existing = await getPlayerAccount(user.userId);
    if (existing) { await claimLegacyAccountIp(user.userId, request.headers); return json({ account: existing }); }
    const ipHash = await registrationIpHash(request.headers);
    if (!ipHash) return json({ error: 'Account registration needs a verified connection address. Try again shortly.' }, 503);
    const used = await env.DB.prepare('SELECT user_id FROM player_accounts WHERE ip_hash=?').bind(ipHash).first<{ user_id: string }>();
    if (used) return json({ error: 'Only one game account can be registered from this IP address.' }, 409);
    const createdAt = new Date().toISOString();
    const result = await env.DB.prepare('INSERT INTO player_accounts (user_id, callsign, ip_hash, created_at, cell_number) VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(cell_number) + 1, 1000000) FROM player_accounts)) ON CONFLICT(user_id) DO NOTHING')
      .bind(user.userId, callsign, ipHash, createdAt).run();
    if (!result.meta.changes) return json({ account: await getPlayerAccount(user.userId) });
    await recordActivity(user.userId, 'account', 'Pilot account registered', `${callsign} entered IRONCLAD`);
    return json({ account: await getPlayerAccount(user.userId) }, 201);
  } catch (error) {
    if (error instanceof Error && /unique|constraint/i.test(error.message)) return json({ error: /ip_hash/i.test(error.message) ? 'Only one game account can be registered from this IP address.' : 'That callsign is taken. Choose another.' }, 409);
    return json({ error: 'Could not create your game account. Try again.' }, 503);
  }
}
