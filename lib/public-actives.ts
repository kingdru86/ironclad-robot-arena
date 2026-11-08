export type PublicActivePilot = {
  callsign: string;
  worldId: string;
  worldName: string;
  worldMode: 'seasonal' | 'blitz' | 'eternal';
};

export async function readPublicActives(db: any, now = Date.now()): Promise<PublicActivePilot[]> {
  if (!db) return [];
  const cutoff = new Date(now - 5 * 60_000).toISOString();
  const rows = await db.prepare(`SELECT a.callsign,p.server_id,s.name AS world_name,s.mode AS world_mode
    FROM player_presence p
    JOIN player_accounts a ON a.user_id=p.user_id
    JOIN server_settings s ON s.server_id=p.server_id AND s.is_active=1
    WHERE p.last_seen>=? AND s.mode IN ('seasonal','blitz','eternal')
    ORDER BY p.last_seen DESC,a.callsign COLLATE NOCASE ASC
    LIMIT 100`).bind(cutoff).all();
  return (rows.results ?? []).flatMap((row: any) => {
    const callsign = String(row.callsign ?? '').trim().slice(0, 20);
    const worldId = String(row.server_id ?? '');
    const worldName = String(row.world_name ?? '').trim().slice(0, 48);
    const worldMode = row.world_mode;
    if (!callsign || !/^[a-z][a-z0-9-]{2,31}$/i.test(worldId) || !worldName || !['seasonal','blitz','eternal'].includes(worldMode)) return [];
    return [{ callsign, worldId, worldName, worldMode } as PublicActivePilot];
  });
}
