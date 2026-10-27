import { env } from 'cloudflare:workers';

export type ServerId = string;
export type ServerStatus = 'online' | 'maintenance' | 'offline';
export type ManagedServer = { id: ServerId; number: string; name: string; motto: string; description: string; status: ServerStatus; isOpen: boolean };

export const defaultServers: ManagedServer[] = [
  { id: 'vanguard', number: '01', name: 'Vanguard', motto: 'The front line of the arena.', description: 'The original IRONCLAD combat server.', status: 'online', isOpen: true },
  { id: 'forge', number: '02', name: 'Forge', motto: 'Built under heat. Proven in combat.', description: 'A separate world with its own characters and economy.', status: 'online', isOpen: true },
  { id: 'horizon', number: '03', name: 'Horizon', motto: 'A new frontier for every pilot.', description: 'A separate world with its own characters and economy.', status: 'online', isOpen: true },
];

export function validServerId(value: unknown): value is ServerId {
  return typeof value === 'string' && /^[a-z][a-z0-9-]{2,31}$/.test(value);
}

async function ensureServerRegistry() {
  if (!env.DB) return;
  const existing = await env.DB.prepare('SELECT server_id FROM server_settings LIMIT 1').first<{ server_id: string }>();
  if (existing) return;
  const now = new Date().toISOString();
  await env.DB.batch(defaultServers.map(server => env.DB!.prepare(`INSERT INTO server_settings (server_id,number,name,motto,description,status,is_open,is_active,online_since,updated_at,updated_by)
    VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(server_id) DO NOTHING`).bind(server.id, server.number, server.name, server.motto, server.description, server.status, 1, 1, now, now, 'system')));
}

export async function getServers(): Promise<ManagedServer[]> {
  if (!env.DB) return defaultServers.map(server => ({ ...server }));
  await ensureServerRegistry();
  const rows = await env.DB.prepare('SELECT server_id,number,name,motto,description,status,is_open FROM server_settings WHERE is_active=1 ORDER BY rowid').all<{ server_id: string; number: string; name: string; motto: string; description: string; status: string; is_open: number }>();
  return (rows.results || []).filter(row => validServerId(row.server_id)).map(row => ({ id: row.server_id, number: row.number, name: row.name, motto: row.motto, description: row.description, status: ['online', 'maintenance', 'offline'].includes(row.status) ? row.status as ServerStatus : 'offline', isOpen: Boolean(row.is_open) }));
}

export async function getServer(value: unknown) {
  if (!validServerId(value)) return null;
  return (await getServers()).find(server => server.id === value) ?? null;
}

// Registry visibility is independent of permission to enter a running world.
export async function getPlayableServer(value: unknown) {
  const server = await getServer(value);
  return server?.isOpen && server.status === 'online' ? server : null;
}
