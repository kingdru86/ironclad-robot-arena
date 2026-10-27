import { env } from 'cloudflare:workers';

export type PlayerAccount = { callsign: string; serverId: string | null; createdAt: string };

export async function getPlayerAccount(userId: string): Promise<PlayerAccount | null> {
  if (!env.DB) throw new Error('Account service is unavailable.');
  const row = await env.DB.prepare('SELECT callsign, server_id, created_at FROM player_accounts WHERE user_id = ?')
    .bind(userId).first<{ callsign: string; server_id: string | null; created_at: string }>();
  return row ? { callsign: row.callsign, serverId: row.server_id, createdAt: row.created_at } : null;
}

export function validCallsign(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_-]{2,17}$/.test(value);
}
