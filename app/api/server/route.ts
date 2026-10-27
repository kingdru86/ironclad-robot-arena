import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import { getPlayerAccount } from '../../../lib/player-account';
import { getServer } from '../../../lib/servers';
import { recordActivity } from '../../../lib/newspaper';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', 'Vary': 'oai-authenticated-user-id' };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers });

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: 'Sign in to select a server.' }, 401);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'Origin mismatch.' }, 403);
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return json({ error: 'JSON required.' }, 415);
  if (!env.DB) return json({ error: 'Server selection is unavailable.' }, 503);
  let server;
  try {
    const raw = await request.text();
    if (raw.length > 256) return json({ error: 'Request is too large.' }, 413);
    server = await getServer((JSON.parse(raw) as { serverId?: unknown } | null)?.serverId);
  } catch { return json({ error: 'Invalid request.' }, 400); }
  if (!server) return json({ error: 'Choose an available server.' }, 400);
  if (!server.isOpen || server.status !== 'online') return json({ error: `${server.name} is not accepting players right now.` }, 409);
  try {
    const account = await getPlayerAccount(user.userId);
    if (!account) return json({ error: 'Register your pilot first.' }, 409);
    if (account.serverId === server.id) return json({ serverId: server.id });
    await env.DB.prepare('UPDATE player_accounts SET server_id=? WHERE user_id=?').bind(server.id, user.userId).run();
    await recordActivity(user.userId, 'account', 'Server selected', `${account.callsign} joined ${server.name} · Server ${server.number}`, null, server.id);
    return json({ serverId: server.id });
  } catch { return json({ error: 'Could not save your server. Try again.' }, 503); }
}
