import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { getChatGPTUser } from '../../../chatgpt-auth';
import { isAdministrator } from '../../../../lib/admin';
import { validServerId } from '../../../../lib/servers';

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
const payload = z.object({ servers: z.array(entry).min(1).max(24) }).strict();

export async function PUT(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: 'Sign in to administer IRONCLAD.' }, 401);
  if (!isAdministrator(user.userId)) return json({ error: 'Administrator access required.' }, 403);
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
    const updatedAt = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare('UPDATE server_settings SET is_active=0,updated_at=?,updated_by=?').bind(updatedAt, user.userId),
      ...parsed.data.servers.map(server => env.DB!.prepare(`INSERT INTO server_settings (server_id,number,name,motto,description,status,is_open,is_active,online_since,updated_at,updated_by)
        VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(server_id) DO UPDATE SET number=excluded.number,name=excluded.name,motto=excluded.motto,description=excluded.description,status=excluded.status,is_open=excluded.is_open,is_active=1,online_since=CASE WHEN excluded.status='online' AND server_settings.status!='online' THEN excluded.updated_at WHEN excluded.status!='online' THEN NULL ELSE server_settings.online_since END,updated_at=excluded.updated_at,updated_by=excluded.updated_by`)
        .bind(server.id, server.number, server.name, server.motto, server.description, server.status, server.isOpen ? 1 : 0, 1, server.status === 'online' ? updatedAt : null, updatedAt, user.userId)),
    ]);
    return json({ servers: parsed.data.servers, updatedAt });
  } catch (error) {
    console.error('Server administration update failed', error instanceof Error ? error.message : 'unknown');
    return json({ error: 'Could not update server information.' }, 503);
  }
}
