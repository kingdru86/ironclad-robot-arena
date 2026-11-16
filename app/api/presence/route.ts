import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import { getPlayerAccount } from '../../../lib/player-account';
import { advanceActiveAi } from '../../../lib/active-ai';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return new Response(null, { status: 401 });
  if (request.headers.get('Origin') !== new URL(request.url).origin) return new Response(null, { status: 403 });
  if (!env.DB) return new Response(null, { status: 503 });
  try {
    const account = await getPlayerAccount(user.userId);
    if (!account) return new Response(null, { status: 409 });
    await env.DB.prepare(`INSERT INTO player_presence (user_id,server_id,last_seen) VALUES (?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET server_id=excluded.server_id,last_seen=excluded.last_seen`).bind(user.userId, account.serverId, new Date().toISOString()).run();
    if (account.serverId) try { await advanceActiveAi(env.DB, account.serverId); }
    catch (error) { console.error('Active AI tick failed', error); }
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return new Response(null, { status: 503 }); }
}
