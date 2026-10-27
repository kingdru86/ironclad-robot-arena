import { env } from 'cloudflare:workers';

export type AdminServerStatus = { id: string; number: string; name: string; status: 'online' | 'maintenance' | 'offline'; isOpen: boolean; onlineSince: string | null; playersOnline: number };
export type AdminStatus = { servers: AdminServerStatus[]; playersOnline: number; sampledAt: string };

export async function getAdminStatus(): Promise<AdminStatus> {
  const sampledAt = new Date().toISOString();
  if (!env.DB) return { servers: [], playersOnline: 0, sampledAt };
  const cutoff = new Date(Date.now() - 120_000).toISOString();
  const [servers, presence] = await Promise.all([
    env.DB.prepare('SELECT server_id,number,name,status,is_open,online_since FROM server_settings WHERE is_active=1 ORDER BY rowid').all<{ server_id:string; number:string; name:string; status:string; is_open:number; online_since:string|null }>(),
    env.DB.prepare('SELECT server_id,COUNT(*) AS count FROM player_presence WHERE last_seen>=? AND server_id IS NOT NULL GROUP BY server_id').bind(cutoff).all<{ server_id:string; count:number }>(),
  ]);
  const counts = new Map((presence.results || []).map(row => [row.server_id, Number(row.count)]));
  const rows = (servers.results || []).map(row => ({ id:row.server_id, number:row.number, name:row.name, status:(['online','maintenance','offline'].includes(row.status) ? row.status : 'offline') as AdminServerStatus['status'], isOpen:Boolean(row.is_open), onlineSince:row.online_since, playersOnline:counts.get(row.server_id) || 0 }));
  return { servers:rows, playersOnline:rows.reduce((sum, server) => sum + server.playersOnline, 0), sampledAt };
}
