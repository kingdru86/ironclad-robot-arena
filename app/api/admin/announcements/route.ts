import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { getChatGPTUser } from '../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../lib/admin';
import { getServers } from '../../../../lib/servers';
import { adminAuditStatement } from '../../../../lib/admin-audit';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', 'Vary': 'oai-authenticated-user-id' };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers });
const notice = z.object({
  serverId: z.string().nullable(),
  title: z.string().trim().min(3).max(100),
  body: z.string().trim().min(10).max(1000),
}).strict();
const deletion = z.object({ id: z.string().min(1).max(100) }).strict();

async function authorized(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return { error: json({ error: 'Sign in to administer IRONCLAD.' }, 401) };
  if (!hasAdminPermission(user.userId,'manage_announcements')) return { error: json({ error: 'Announcement-management permission required.' }, 403) };
  if (request.headers.get('Origin') !== new URL(request.url).origin) return { error: json({ error: 'Origin mismatch.' }, 403) };
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return { error: json({ error: 'JSON required.' }, 415) };
  if (!env.DB) return { error: json({ error: 'Announcement storage is unavailable.' }, 503) };
  return { user };
}

export async function POST(request: Request) {
  const access = await authorized(request);
  if ('error' in access) return access.error;
  try {
    const raw = await request.text();
    if (raw.length > 4096) return json({ error: 'Announcement is too long.' }, 413);
    const parsed = notice.safeParse(JSON.parse(raw));
    if (!parsed.success) return json({ error: 'Enter a title and message within the allowed lengths.' }, 400);
    if (parsed.data.serverId !== null && !(await getServers()).some(server => server.id === parsed.data.serverId)) return json({ error: 'Select an active server.' }, 400);
    const id = crypto.randomUUID(), publishedAt = new Date().toISOString();
    await env.DB!.batch([
      env.DB!.prepare('INSERT INTO server_announcements (id,server_id,title,body,published_at,published_by) VALUES (?,?,?,?,?,?)').bind(id,parsed.data.serverId,parsed.data.title,parsed.data.body,publishedAt,access.user!.userId),
      adminAuditStatement(env.DB,{actorUserId:access.user!.userId,action:'announcement.publish',targetType:'announcement',targetId:id,worldId:parsed.data.serverId,summary:`Published announcement: ${parsed.data.title}`,occurredAt:publishedAt}),
    ]);
    return json({ announcement: { id, serverId: parsed.data.serverId, title: parsed.data.title, body: parsed.data.body, publishedAt } }, 201);
  } catch {
    return json({ error: 'Could not publish the announcement.' }, 503);
  }
}

export async function DELETE(request: Request) {
  const access = await authorized(request);
  if ('error' in access) return access.error;
  try {
    const raw = await request.text();
    if (raw.length > 512) return json({ error: 'Invalid request.' }, 413);
    const parsed = deletion.safeParse(JSON.parse(raw));
    if (!parsed.success) return json({ error: 'Select an announcement.' }, 400);
    const existing=await env.DB!.prepare('SELECT title,server_id FROM server_announcements WHERE id=?').bind(parsed.data.id).first<{title:string;server_id:string|null}>();
    if(!existing)return json({error:'Announcement not found.'},404);
    const occurredAt=new Date().toISOString();
    await env.DB!.batch([
      env.DB!.prepare('DELETE FROM server_announcements WHERE id=?').bind(parsed.data.id),
      adminAuditStatement(env.DB,{actorUserId:access.user!.userId,action:'announcement.delete',targetType:'announcement',targetId:parsed.data.id,worldId:existing.server_id,summary:`Removed announcement: ${existing.title}`,occurredAt}),
    ]);
    return json({ deleted: parsed.data.id });
  } catch {
    return json({ error: 'Could not remove the announcement.' }, 503);
  }
}
