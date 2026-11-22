import { env } from 'cloudflare:workers';

export type ServerId = string;
export type ServerStatus = 'online' | 'maintenance' | 'offline';
export type ServerMode = 'seasonal' | 'blitz' | 'eternal';
export type ManagedServer = {
  id: ServerId; number: string; name: string; motto: string; description: string;
  status: ServerStatus; isOpen: boolean; mode: ServerMode; rateMultiplier: number;
  durationMonths: number | null; cycleStartedAt: number | null; cycleEndsAt: number | null; roundNumber: number;
};

export const defaultServers: ManagedServer[] = [
  { id: 'vanguard', number: '01', name: 'Seasonal', motto: 'The eight-month front line.', description: 'Seasonal world · eight months · standard 1× XP and credits. A fresh world begins when the round ends.', status: 'online', isOpen: true, mode: 'seasonal', rateMultiplier: 1, durationMonths: 8, cycleStartedAt: null, cycleEndsAt: null, roundNumber: 1 },
  { id: 'forge', number: '02', name: 'Blitz', motto: 'Move fast. Build faster.', description: 'Five-month round · 4.5× XP and credits. Each new round starts with a fresh roster.', status: 'online', isOpen: true, mode: 'blitz', rateMultiplier: 4.5, durationMonths: 5, cycleStartedAt: null, cycleEndsAt: null, roundNumber: 1 },
  { id: 'horizon', number: '03', name: 'Eternal', motto: 'Your legacy never resets.', description: 'Permanent world · standard 1× XP and credits. Characters and progress carry forward indefinitely.', status: 'online', isOpen: true, mode: 'eternal', rateMultiplier: 1, durationMonths: null, cycleStartedAt: null, cycleEndsAt: null, roundNumber: 1 },
];

export function serverModeLabel(server: Pick<ManagedServer, 'mode' | 'roundNumber'>): string {
  return server.mode === 'eternal' ? 'ETERNAL' : `${server.mode === 'seasonal' ? 'SEASON' : 'BLITZ'} (ROUND ${server.roundNumber})`;
}

export function fixedWorldName(mode: ServerMode): string {
  return mode === 'seasonal' ? 'Seasonal' : mode === 'blitz' ? 'Blitz' : 'Eternal';
}

export function validServerId(value: unknown): value is ServerId {
  return typeof value === 'string' && /^[a-z][a-z0-9-]{2,31}$/.test(value);
}

export function addCalendarMonths(start: number, months: number): number {
  const date = new Date(start);
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1, date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds()));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return target.getTime();
}

type RegistryRow = { server_id: string; number: string; name: string; motto: string; description: string; status: string; is_open: number; is_active: number; mode: string | null; rate_multiplier: number | null; duration_months: number | null; cycle_started_at: number | null; cycle_ends_at: number | null; round_number: number };

async function ensureServerRegistry(now: number) {
  if (!env.DB) return;
  const current = (await env.DB.prepare('SELECT server_id,mode,is_active FROM server_settings').all<{ server_id: string; mode: string | null; is_active: number }>()).results ?? [];
  const byId = new Map(current.map(row => [row.server_id, row]));
  const updatedAt = new Date(now).toISOString();
  const setup = [];
  for (const server of defaultServers) {
    const existing = byId.get(server.id);
    const end = server.durationMonths ? addCalendarMonths(now, server.durationMonths) : null;
    if (!existing) setup.push(env.DB.prepare(`INSERT INTO server_settings(server_id,number,name,motto,description,status,is_open,is_active,online_since,updated_at,updated_by,mode,rate_multiplier,duration_months,cycle_started_at,cycle_ends_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(server_id) DO NOTHING`).bind(server.id,server.number,server.name,server.motto,server.description,'online',1,1,updatedAt,updatedAt,'system',server.mode,server.rateMultiplier,server.durationMonths,server.durationMonths ? now : null,end));
    else if (existing.mode === null) setup.push(env.DB.prepare(`UPDATE server_settings SET number=?,name=?,motto=?,description=?,status='online',is_open=1,is_active=1,online_since=?,updated_at=?,updated_by='system',mode=?,rate_multiplier=?,duration_months=?,cycle_started_at=?,cycle_ends_at=? WHERE server_id=? AND mode IS NULL`).bind(server.number,server.name,server.motto,server.description,updatedAt,updatedAt,server.mode,server.rateMultiplier,server.durationMonths,server.durationMonths ? now : null,end,server.id));
  }
  if (current.some(row => row.is_active && row.mode === null && !defaultServers.some(server => server.id === row.server_id))) setup.push(env.DB.prepare("UPDATE server_settings SET is_active=0,updated_at=?,updated_by='system' WHERE is_active=1 AND mode IS NULL AND server_id NOT IN ('vanguard','forge','horizon')").bind(updatedAt));
  if (setup.length) await env.DB.batch(setup);

  // Existing active rounds retain their original start date when durations change.
  // Correct stored end dates before evaluating expiry, otherwise a stale old date
  // could roll a still-valid round into the next one.
  const timed = (await env.DB.prepare("SELECT server_id,mode,duration_months,cycle_started_at,cycle_ends_at FROM server_settings WHERE is_active=1 AND mode IN ('seasonal','blitz')").all<{ server_id: string; mode: ServerMode; duration_months: number | null; cycle_started_at: number | null; cycle_ends_at: number | null }>()).results ?? [];
  const corrections = timed.flatMap(row => {
    const months = row.mode === 'blitz' ? 5 : 8;
    if (row.cycle_started_at === null) return [];
    const end = addCalendarMonths(row.cycle_started_at, months);
    return row.duration_months === months && row.cycle_ends_at === end ? [] : [
      env.DB!.prepare("UPDATE server_settings SET duration_months=?,cycle_ends_at=?,updated_at=?,updated_by='system' WHERE server_id=? AND is_active=1").bind(months,end,updatedAt,row.server_id),
    ];
  });
  if (corrections.length) await env.DB.batch(corrections);

  const expired = (await env.DB.prepare("SELECT server_id,mode,duration_months,cycle_ends_at FROM server_settings WHERE is_active=1 AND mode IN ('seasonal','blitz') AND cycle_ends_at<=?").bind(now).all<{ server_id: string; mode: ServerMode; duration_months: number; cycle_ends_at: number }>()).results ?? [];
  for (const old of expired) {
    const months = old.mode === 'blitz' ? 5 : 8;
    let start = old.cycle_ends_at, end = addCalendarMonths(start, months);
    while (end <= now) { start = end; end = addCalendarMonths(start, months); }
    const id = `${old.mode}-${new Date(start).toISOString().slice(0,10).replaceAll('-', '')}`;
    const roundNumber=Math.max(1,Number((await env.DB.prepare('SELECT COUNT(*) AS count FROM server_settings WHERE mode=? AND cycle_started_at<=(SELECT cycle_started_at FROM server_settings WHERE server_id=?)').bind(old.mode,old.server_id).first<{count:number}>())?.count)||1);
    await env.DB.batch([
      env.DB.prepare(`UPDATE active_ai_pilots SET state=json_set(state,'$.battle',json('null')),
        version=version+1 WHERE server_id=? AND slot BETWEEN 10 AND 15
        AND json_extract(state,'$.battle.status')='active'`).bind(old.server_id),
      env.DB.prepare(`INSERT INTO hall_of_fame_archives(world_id,world_mode,round_number,finalized_at,entry_count)
        SELECT ?,?,?,?,COUNT(*) FROM hall_of_fame_entries WHERE world_id=? AND category='battle_power' AND eligible=1
        ON CONFLICT(world_id) DO NOTHING`).bind(old.server_id,old.mode,roundNumber,updatedAt,old.server_id),
      env.DB.prepare("UPDATE server_settings SET is_active=0,updated_at=?,updated_by='system' WHERE server_id=? AND is_active=1 AND cycle_ends_at<=?").bind(updatedAt,old.server_id,now),
      env.DB.prepare(`INSERT INTO server_settings(server_id,number,name,motto,description,status,is_open,is_active,online_since,updated_at,updated_by,mode,rate_multiplier,duration_months,cycle_started_at,cycle_ends_at)
        SELECT ?,number,name,motto,description,'online',1,1,?,?,'system',mode,?, ?,?,? FROM server_settings WHERE server_id=? AND is_active=0 AND cycle_ends_at<=? ON CONFLICT(server_id) DO NOTHING`).bind(id,updatedAt,updatedAt,old.mode === 'blitz' ? 4.5 : 1,months,start,end,old.server_id,now),
    ]);
  }
}

export async function getServers(): Promise<ManagedServer[]> {
  if (!env.DB) return defaultServers.map(server => ({ ...server }));
  await ensureServerRegistry(Date.now());
  const rows = await env.DB.prepare("SELECT s.server_id,s.number,s.name,s.motto,s.description,s.status,s.is_open,s.is_active,s.mode,s.rate_multiplier,s.duration_months,s.cycle_started_at,s.cycle_ends_at,(SELECT COUNT(*) FROM server_settings h WHERE h.mode=s.mode AND h.cycle_started_at<=s.cycle_started_at) AS round_number FROM server_settings s WHERE s.is_active=1 AND s.mode IN ('seasonal','blitz','eternal') ORDER BY CASE s.mode WHEN 'seasonal' THEN 1 WHEN 'blitz' THEN 2 ELSE 3 END").all<RegistryRow>();
  return (rows.results ?? []).filter(row => validServerId(row.server_id)).map(row => ({ id: row.server_id, number: row.number, name: fixedWorldName(row.mode as ServerMode), motto: row.motto, description: row.description, status: ['online','maintenance','offline'].includes(row.status) ? row.status as ServerStatus : 'offline', isOpen: Boolean(row.is_open), mode: row.mode as ServerMode, rateMultiplier: row.mode === 'blitz' ? 4.5 : 1, durationMonths: row.mode === 'eternal' ? null : row.mode === 'blitz' ? 5 : 8, cycleStartedAt: row.cycle_started_at, cycleEndsAt: row.cycle_ends_at, roundNumber: Math.max(1, row.round_number) }));
}

export async function getServer(value: unknown) {
  if (!validServerId(value)) return null;
  return (await getServers()).find(server => server.id === value) ?? null;
}

export async function getPlayableServer(value: unknown) {
  const server = await getServer(value);
  return server?.isOpen && server.status === 'online' ? server : null;
}
