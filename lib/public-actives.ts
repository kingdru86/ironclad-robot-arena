export type PublicActivePilot = {
  callsign: string;
  worldId: string;
  worldName: string;
  worldMode: 'seasonal' | 'blitz' | 'eternal';
  publicCharacterId: string | null;
};

export async function readPublicActives(db: any, now = Date.now()): Promise<PublicActivePilot[]> {
  if (!db) return [];
  const cutoff = new Date(now - 5 * 60_000).toISOString();
  const rows = await db.prepare(`SELECT a.callsign,p.server_id,s.name AS world_name,s.mode AS world_mode,
    COALESCE(
      (SELECT h.public_character_id FROM hall_of_fame_entries h
       JOIN player_play_context c ON c.user_id=p.user_id AND c.server_id=p.server_id
       WHERE h.user_id=p.user_id AND h.world_id=p.server_id AND h.character_slot=c.pilot
         AND h.category='battle_power' AND h.eligible=1 LIMIT 1),
      (SELECT h.public_character_id FROM hall_of_fame_entries h
       WHERE h.user_id=p.user_id AND h.world_id=p.server_id
         AND h.category='battle_power' AND h.eligible=1
       ORDER BY h.character_slot LIMIT 1)
    ) AS public_character_id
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
    const publicCharacterId = String(row.public_character_id ?? '');
    if (!callsign || !/^[a-z][a-z0-9-]{2,31}$/i.test(worldId) || !worldName || !['seasonal','blitz','eternal'].includes(worldMode)) return [];
    return [{ callsign, worldId, worldName, worldMode,
      publicCharacterId:/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(publicCharacterId)?publicCharacterId:null } as PublicActivePilot];
  });
}
