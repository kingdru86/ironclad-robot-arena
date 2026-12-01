import { env } from 'cloudflare:workers';

export type AdminAiRow = {
  id: string; slot: number; worldId: string; worldName: string; worldMode: string;
  name: string; kind: 'standard' | 'agency'; publicCharacterId: string | null;
  level: number; rebirth: number; bp: number; wins: number; losses: number;
  version: number; lastActionAt: string | null;
};

function escapedLike(value: string) {
  return `%${value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')}%`;
}

export async function searchAdminAi(rawQuery: string, requestedPage = 1, worldId = '') {
  if (!env.DB) throw new Error('AI directory is unavailable.');
  const query = rawQuery.trim().slice(0, 64);
  if (/[\u0000-\u001f\u007f]/.test(query)) throw new Error('Search contains invalid characters.');
  const pageSize = 25;
  const filters = ["s.is_active=1"];
  const args: unknown[] = [];
  if (worldId) { filters.push('b.server_id=?'); args.push(worldId); }
  if (query) {
    filters.push("(json_extract(b.state,'$.build.name') LIKE ? ESCAPE '\\' COLLATE NOCASE OR CAST(b.slot AS TEXT)=? OR b.server_id LIKE ? ESCAPE '\\' COLLATE NOCASE)");
    args.push(escapedLike(query), query, escapedLike(query));
  }
  const where = filters.join(' AND ');
  const count = await env.DB.prepare(`SELECT COUNT(*) AS total FROM active_ai_pilots b JOIN server_settings s ON s.server_id=b.server_id WHERE ${where}`)
    .bind(...args).first<{total:number}>();
  const total = Math.max(0, Number(count?.total) || 0);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, Number.isSafeInteger(requestedPage) ? requestedPage : 1));
  const rows = await env.DB.prepare(`SELECT b.server_id,b.slot,b.state,b.version,b.last_action_at,
      s.name AS world_name,s.mode AS world_mode,
      h.public_character_id,h.battle_power
    FROM active_ai_pilots b
    JOIN server_settings s ON s.server_id=b.server_id
    LEFT JOIN hall_of_fame_entries h ON h.world_id=b.server_id
      AND h.user_id='__ironclad_ai_pilots__' AND h.character_slot=b.slot
      AND h.category='battle_power'
    WHERE ${where}
    ORDER BY s.number ASC,b.slot ASC LIMIT ? OFFSET ?`)
    .bind(...args,pageSize,(page-1)*pageSize).all<any>();
  const users: AdminAiRow[] = (rows.results??[]).map((row:any) => {
    let state:any = {};
    try { state = JSON.parse(String(row.state)); } catch { /* Invalid save is visible but cannot be changed here. */ }
    const slot = Number(row.slot);
    return {
      id: `${row.server_id}:${slot}`, slot, worldId:String(row.server_id),worldName:String(row.world_name),
      worldMode:String(row.world_mode),kind:slot>=10?'agency':'standard',
      name:String(state.build?.name??`AI Slot ${slot}`),
      publicCharacterId:row.public_character_id ? String(row.public_character_id) : null,
      level:Math.max(1,Number(state.build?.progression?.level)||1),
      rebirth:Math.max(0,Number(state.build?.progression?.rebirth)||0),
      bp:Math.max(0,Number(row.battle_power)||0),
      wins:Math.max(0,Number(state.wins)||0),
      losses:Math.max(0,Number(state.losses)||0),
      version:Math.max(0,Number(row.version)||0),
      lastActionAt:row.last_action_at?String(row.last_action_at):null,
    };
  });
  return {query,worldId,page,pageSize,total,totalPages,users};
}
