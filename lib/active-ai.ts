import { getPlayableServer } from './servers';
import { agencyRivalStartSlot, createAiPilot, advanceStandardAiVisit, migratePilotName } from './active-ai-engine.js';
import { aiHallUserId, hallOfFameStatements } from './hall-of-fame';
import { aiPlayWindow } from './ai-play-window.js';

const tickMs = 45_000;
const humanWindowMs = 90_000;

/** A human heartbeat can offer a bounded fallback turn in that world. */
export async function advanceActiveAi(db: any, serverId: string, now = Date.now()) {
  return advanceStandardAi(db,serverId,now,true);
}

/** The trusted server schedule advances ordinary bots without human presence. */
export async function advanceScheduledAi(db: any, serverId: string, now = Date.now()) {
  return advanceStandardAi(db,serverId,now,false);
}

async function advanceStandardAi(db: any, serverId: string, now: number, requireHuman: boolean) {
  const server = await getPlayableServer(serverId);
  if (!server) return 0;
  if (requireHuman) {
    const active = await db.prepare(`SELECT 1 AS present FROM player_presence p
      JOIN player_accounts a ON a.user_id=p.user_id AND a.server_id=p.server_id
      WHERE p.server_id=? AND p.last_seen>=? LIMIT 1`)
      .bind(serverId, new Date(now - humanWindowMs).toISOString()).first();
    if (!active) return 0;
  }

  await db.prepare('INSERT INTO active_ai_ticks(server_id,next_tick_at) VALUES (?,0) ON CONFLICT(server_id) DO NOTHING')
    .bind(serverId).run();
  const claimed = await db.prepare('UPDATE active_ai_ticks SET next_tick_at=? WHERE server_id=? AND next_tick_at<=?')
    .bind(now + tickMs, serverId, now).run();
  if (Number(claimed.meta?.changes ?? 0) !== 1) return 0;

  const rows = (await db.prepare('SELECT slot,state,version FROM active_ai_pilots WHERE server_id=? ORDER BY slot')
    .bind(serverId).all()).results ?? [];
  const bySlot = new Map<number, { state: string; version: number }>(rows.map((row: any) => [Number(row.slot), row]));
  const timestamp = new Date(now).toISOString();
  const updates = [];
  const builds = [];
  let advancedCount = 0;
  for (let slot = 0; slot < agencyRivalStartSlot; slot++) {
    if (!aiPlayWindow(serverId,slot,now).active) { builds.push(null); continue; }
    const existing = bySlot.get(slot);
    const pilot = existing ? JSON.parse(existing.state) : createAiPilot(slot, timestamp);
    if (existing) migratePilotName(pilot,slot);
    const actionResult = advanceStandardAiVisit(pilot, slot, { now: timestamp, rateMultiplier: server.rateMultiplier });
    const advanced = actionResult.pilot;
    Object.assign(advanced, { lastActivity: { action: actionResult.action, at: timestamp,
      ...(actionResult.item ? { item: actionResult.item } : {}),
      ...(actionResult.battleAction ? { battleAction: actionResult.battleAction } : {}) } });
    builds.push(advanced.build);
    advancedCount++;
    updates.push(db.prepare(`INSERT INTO active_ai_pilots(server_id,slot,state,version,last_action_at)
      VALUES (?,?,?,1,?) ON CONFLICT(server_id,slot) DO UPDATE SET state=excluded.state,
      version=active_ai_pilots.version+1,last_action_at=excluded.last_action_at`)
      .bind(serverId, slot, JSON.stringify(advanced), timestamp));
  }
  updates.push(...hallOfFameStatements(db, aiHallUserId, server, builds, timestamp, agencyRivalStartSlot,true));
  if (updates.length) await db.batch(updates);
  return advancedCount;
}

export type ActiveAiPilot = { callsign: string; worldId: string; worldMode: 'seasonal'|'blitz'|'eternal'; publicCharacterId: string; level: number; wins: number; battlePower: number; lastActionAt: string; lastAction: string | null };

export async function readActiveAi(db: any, now = Date.now()): Promise<ActiveAiPilot[]> {
  if (!db) return [];
  const activityCutoff = new Date(now - 15 * 60_000).toISOString();
  const rows = (await db.prepare(`SELECT b.server_id, b.slot,s.mode AS world_mode,h.public_character_id,h.battle_power,
      CAST(json_extract(b.state,'$.build.progression.level') AS INTEGER) AS level,
      CAST(json_extract(b.state,'$.wins') AS INTEGER) AS wins,
      json_extract(b.state,'$.build.name') AS name,
      b.last_action_at AS last_action_at,
      b.state AS pilot_state
    FROM active_ai_pilots b JOIN server_settings s ON s.server_id=b.server_id
    JOIN hall_of_fame_entries h ON h.world_id=b.server_id AND h.user_id='__ironclad_ai_pilots__' AND h.character_slot=b.slot
    WHERE s.is_active=1 AND s.is_open=1 AND s.status='online'
      AND b.last_action_at>=?
    ORDER BY b.server_id,b.slot LIMIT 48`).bind(activityCutoff).all()).results ?? [];
  return rows.filter((row:any)=>aiPlayWindow(String(row.server_id),Number(row.slot),now).active)
    .map((row: any) => ({ callsign: String(row.name),
    worldId: String(row.server_id), worldMode: row.world_mode, publicCharacterId: String(row.public_character_id),
    level: Math.max(1, Number(row.level) || 1), wins: Math.max(0, Number(row.wins) || 0), battlePower: Math.max(0, Number(row.battle_power) || 0),
    lastActionAt: String(row.last_action_at ?? ''),
    lastAction: parseLastAiAction(row.pilot_state) }));
}

/** Read optional activity from the saved pilot without relying on SQLite JSON paths
 * introduced after existing saves. Never fail the whole Actives listing for one pilot. */
function parseLastAiAction(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const value = JSON.parse(raw)?.lastActivity?.action;
    return typeof value === 'string' ? value : null;
  } catch { return null; }
}
