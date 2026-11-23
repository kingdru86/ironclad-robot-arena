import { getServers, type ManagedServer } from './servers';
import { agencyRivalStartSlot, aiPilotLimit, createAiPilot, advanceAiPilot } from './active-ai-engine.js';
import { aiHallUserId, hallOfFameStatements, reconcileAiHallOfFame } from './hall-of-fame';

const tickMs = 60_000;

/** Create missing challenge rivals without taking combat turns or changing saved rivals. */
export async function ensureAgencyRivals(db: any, world: ManagedServer, now = new Date().toISOString()) {
  if (!world.isOpen || world.status !== 'online') return 0;
  const rows = (await db.prepare('SELECT slot FROM active_ai_pilots WHERE server_id=? AND slot BETWEEN 10 AND 15')
    .bind(world.id).all()).results ?? [];
  const existing = new Set(rows.map((row: any) => Number(row.slot)));
  if (existing.size === aiPilotLimit - agencyRivalStartSlot) {
    await reconcileAiHallOfFame(db,world);
    return 0;
  }

  const freshRound = world.mode !== 'eternal' && world.roundNumber > 1;
  const prior = freshRound ? (await db.prepare(`SELECT b.slot,b.state FROM active_ai_pilots b WHERE b.server_id=(
    SELECT s.server_id FROM server_settings s WHERE s.mode=? AND s.is_active=0
    AND s.cycle_started_at<? ORDER BY s.cycle_started_at DESC LIMIT 1)
    AND b.slot BETWEEN 10 AND 15`).bind(world.mode,world.cycleStartedAt ?? Date.parse(now)).all()).results ?? [] : [];
  const priorBySlot = new Map<number,{state:string}>(prior.map((row: any) => [Number(row.slot),row]));
  const inserts = [];
  for (let slot = agencyRivalStartSlot; slot < aiPilotLimit; slot++) {
    if (existing.has(slot)) continue;
    let behavior;
    if (priorBySlot.has(slot)) {
      try { behavior = JSON.parse(priorBySlot.get(slot)!.state)?.build?.combat; } catch { /* Use the class default. */ }
    }
    const pilot = createAiPilot(slot,now,() => crypto.randomUUID(),
      { agencyStart: freshRound ? 'fresh' : 'legacy', behavior });
    inserts.push(db.prepare(`INSERT INTO active_ai_pilots(server_id,slot,state,version,last_action_at)
      VALUES (?,?,?,1,?) ON CONFLICT(server_id,slot) DO NOTHING`)
      .bind(world.id,slot,JSON.stringify(pilot),now));
  }
  if (inserts.length) await db.batch(inserts);
  await reconcileAiHallOfFame(db,world);
  return inserts.length;
}

/** Advance only the six agency rivals, independent of player presence. */
export async function advanceAgencyAi(db: any, now = Date.now(), suppliedWorlds?: ManagedServer[]) {
  const worlds = suppliedWorlds ?? await getServers();
  const timestamp = new Date(now).toISOString();
  let advancedCount = 0;
  for (const world of worlds) {
    if (!world.isOpen || world.status !== 'online') continue;
    await db.prepare('INSERT INTO active_agency_ticks(server_id,next_tick_at) VALUES (?,0) ON CONFLICT(server_id) DO NOTHING')
      .bind(world.id).run();
    const lease = await db.prepare('UPDATE active_agency_ticks SET next_tick_at=? WHERE server_id=? AND next_tick_at<=?')
      .bind(now + tickMs, world.id, now).run();
    if (Number(lease.meta?.changes ?? 0) !== 1) continue;

    const rows = (await db.prepare('SELECT slot,state FROM active_ai_pilots WHERE server_id=? AND slot BETWEEN 10 AND 15 ORDER BY slot')
      .bind(world.id).all()).results ?? [];
    const bySlot = new Map<number, {state:string}>(rows.map((row:any) => [Number(row.slot),row]));
    const freshRound = world.mode !== 'eternal' && world.roundNumber > 1;
    const prior = freshRound && rows.length < aiPilotLimit - agencyRivalStartSlot
      ? (await db.prepare(`SELECT b.slot,b.state FROM active_ai_pilots b WHERE b.server_id=(
          SELECT s.server_id FROM server_settings s WHERE s.mode=? AND s.is_active=0
          AND s.cycle_started_at<? ORDER BY s.cycle_started_at DESC LIMIT 1)
          AND b.slot BETWEEN 10 AND 15 ORDER BY b.slot`).bind(world.mode,world.cycleStartedAt ?? now).all()).results ?? []
      : [];
    const priorBySlot = new Map<number,{state:string}>(prior.map((row:any) => [Number(row.slot),row]));
    const updates = [];
    const builds = Array(aiPilotLimit).fill(null);
    for (let slot = agencyRivalStartSlot; slot < aiPilotLimit; slot++) {
      const existing = bySlot.get(slot);
      let behavior;
      if (!existing && priorBySlot.has(slot)) {
        try { behavior = JSON.parse(priorBySlot.get(slot)!.state)?.build?.combat; } catch { /* Use the class default. */ }
      }
      const pilot = existing ? JSON.parse(existing.state) : createAiPilot(slot,timestamp,() => crypto.randomUUID(),
        { agencyStart: freshRound ? 'fresh' : 'legacy', behavior });
      const next = advanceAiPilot(pilot,{now:timestamp,rateMultiplier:world.rateMultiplier}).pilot;
      builds[slot] = next.build;
      updates.push(db.prepare(`INSERT INTO active_ai_pilots(server_id,slot,state,version,last_action_at)
        VALUES (?,?,?,1,?) ON CONFLICT(server_id,slot) DO UPDATE SET state=excluded.state,
        version=active_ai_pilots.version+1,last_action_at=excluded.last_action_at`)
        .bind(world.id,slot,JSON.stringify(next),timestamp));
    }
    updates.push(...hallOfFameStatements(db,aiHallUserId,world,builds,timestamp,aiPilotLimit,true));
    await db.batch(updates);
    advancedCount += aiPilotLimit - agencyRivalStartSlot;
  }
  return advancedCount;
}
