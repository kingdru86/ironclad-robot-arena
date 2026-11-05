import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { getChatGPTUser } from '../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../lib/admin';
import { getServers, validServerId } from '../../../../lib/servers';
import { adminAuditStatement } from '../../../../lib/admin-audit';

export const dynamic = 'force-dynamic';
const responseHeaders = { 'Cache-Control': 'private, no-store', 'Vary': 'oai-authenticated-user-id' };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: responseHeaders });
const entry = z.object({
  id: z.string().refine(validServerId, 'Invalid permanent server ID.'),
  number: z.string().trim().min(1).max(4),
  name: z.string().trim().min(2).max(24),
  motto: z.string().trim().min(2).max(100),
  description: z.string().trim().min(2).max(240),
  status: z.enum(['online', 'maintenance', 'offline']),
  isOpen: z.boolean(),
}).strict();
const payload = z.object({ servers: z.array(entry).length(3) }).strict();

export async function PUT(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: 'Sign in to administer IRONCLAD.' }, 401);
  if (!hasAdminPermission(user.userId,'manage_servers')) return json({ error: 'Server-management permission required.' }, 403);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'Origin mismatch.' }, 403);
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return json({ error: 'JSON required.' }, 415);
  if (!env.DB) return json({ error: 'Administration storage is unavailable.' }, 503);
  try {
    const raw = await request.text();
    if (raw.length > 65536) return json({ error: 'Request is too large.' }, 413);
    const parsed = payload.safeParse(JSON.parse(raw));
    if (!parsed.success) return json({ error: 'Check every server field.', details: parsed.error.issues.slice(0, 10) }, 400);
    const ids = parsed.data.servers.map(server => server.id);
    if (new Set(ids).size !== ids.length) return json({ error: 'Every server must have a unique permanent ID.' }, 400);
    if (new Set(parsed.data.servers.map(server => server.number.toLowerCase())).size !== ids.length) return json({ error: 'Every server must have a unique server number.' }, 400);
    const active = await getServers();
    if (active.length !== 3 || ids.some(id => !active.some(server => server.id === id))) return json({ error: 'The three permanent server modes cannot be added, removed, or replaced.' }, 409);
    const updatedAt = new Date().toISOString();
    const updates=parsed.data.servers.map(server => env.DB!.prepare(`UPDATE server_settings SET number=?,name=?,motto=?,description=?,status=?,is_open=?,online_since=CASE WHEN ?='online' AND status!='online' THEN ? WHEN ?!='online' THEN NULL ELSE online_since END,updated_at=?,updated_by=? WHERE server_id=? AND is_active=1`)
      .bind(server.number,server.name,server.motto,server.description,server.status,server.isOpen ? 1 : 0,server.status,updatedAt,server.status,updatedAt,user.userId,server.id));
    updates.push(adminAuditStatement(env.DB,{actorUserId:user.userId,action:'server.settings.update',targetType:'world_registry',targetId:'active',summary:'Updated display and availability settings for the three active worlds.',occurredAt:updatedAt}));
    await env.DB.batch(updates);
    return json({ servers: await getServers(), updatedAt });
  } catch (error) {
    console.error('Server administration update failed', error instanceof Error ? error.message : 'unknown');
    return json({ error: 'Could not update server information.' }, 503);
  }
}
