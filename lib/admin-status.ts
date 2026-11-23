import { env } from 'cloudflare:workers';

export type AdminServerStatus = { id: string; number: string; name: string; status: 'online' | 'maintenance' | 'offline'; isOpen: boolean; onlineSince: string | null; playersOnline: number; agencyPilots: number; agencyLastActionAt: string | null; agencyHealthy: boolean };
export type AdminStatus = { servers: AdminServerStatus[]; playersOnline: number; sampledAt: string };

export async function getAdminStatus(): Promise<AdminStatus> {
  const sampledAt = new Date().toISOString();
  if (!env.DB) return { servers: [], playersOnline: 0, sampledAt };
  const cutoff = new Date(Date.now() - 120_000).toISOString();
  const [servers, presence] = await Promise.all([
    env.DB.prepare(`SELECT s.server_id,s.number,s.mode,s.status,s.is_open,s.online_since,
      (SELECT COUNT(*) FROM active_ai_pilots a WHERE a.server_id=s.server_id AND a.slot BETWEEN 10 AND 15) AS agency_pilots,
      (SELECT MAX(a.last_action_at) FROM active_ai_pilots a WHERE a.server_id=s.server_id AND a.slot BETWEEN 10 AND 15) AS agency_last_action_at
      FROM server_settings s WHERE s.is_active=1 AND s.mode IN ('seasonal','blitz','eternal')
      ORDER BY CASE s.mode WHEN 'seasonal' THEN 1 WHEN 'blitz' THEN 2 ELSE 3 END`).all<{ server_id:string; number:string; mode:'seasonal'|'blitz'|'eternal'; status:string; is_open:number; online_since:string|null; agency_pilots:number; agency_last_action_at:string|null }>(),
    env.DB.prepare('SELECT server_id,COUNT(*) AS count FROM player_presence WHERE last_seen>=? AND server_id IS NOT NULL GROUP BY server_id').bind(cutoff).all<{ server_id:string; count:number }>(),
  ]);
  const counts = new Map((presence.results || []).map(row => [row.server_id, Number(row.count)]));
  const rows = (servers.results || []).map(row => ({ id:row.server_id, number:row.number, name:row.mode === 'seasonal' ? 'Seasonal' : row.mode === 'blitz' ? 'Blitz' : 'Eternal', status:(['online','maintenance','offline'].includes(row.status) ? row.status : 'offline') as AdminServerStatus['status'], isOpen:Boolean(row.is_open), onlineSince:row.online_since, playersOnline:counts.get(row.server_id) || 0,
    agencyPilots:Number(row.agency_pilots)||0, agencyLastActionAt:row.agency_last_action_at,
    agencyHealthy:Number(row.agency_pilots)===6 && row.agency_last_action_at!==null && Date.parse(row.agency_last_action_at)>=Date.now()-7*60_000 }));
  return { servers:rows, playersOnline:rows.reduce((sum, server) => sum + server.playersOnline, 0), sampledAt };
}
