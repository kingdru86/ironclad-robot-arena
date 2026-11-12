/**
 * Deterministic, side-effect-free planner for automated world maintenance.
 *
 * This module does not execute events, award currency or mutate game saves.
 * The eventual server-side worker must claim each returned eventKey atomically
 * in a database transaction before executing a handler.
 */
export const WORLD_JOBS = Object.freeze({
  wasteland_events: { intervalMs: 60 * 60_000 },
  npc_shop_restock: { intervalMs: 6 * 60 * 60_000 },
  npc_market_orders: { intervalMs: 2 * 60 * 60_000 },
  territory_upkeep: { intervalMs: 24 * 60 * 60_000 },
  world_boss_state: { intervalMs: 30 * 60_000 },
  economy_audit: { intervalMs: 24 * 60 * 60_000 },
});

function validName(name) {
  return typeof name === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(name);
}

/**
 * @param {object} options
 * @param {string} options.worldId Stable active world/round ID, never an account ID.
 * @param {number} options.nowMs Server clock, epoch milliseconds.
 * @param {Record<string, boolean>} options.enabled Explicit job flags; all disabled by default.
 * @param {Record<string, number>} options.lastCompletedMs Completion timestamps by job.
 * @returns {Array<{kind:string, worldId:string, windowStartMs:number, eventKey:string}>}
 */
export function planWorldJobs({worldId,nowMs,enabled={},lastCompletedMs={}}) {
  if(!validName(worldId)) throw new RangeError('Invalid world identity.');
  if(!Number.isSafeInteger(nowMs) || nowMs < 0) throw new RangeError('Invalid scheduler time.');
  const jobs=[];
  for(const [kind,{intervalMs}] of Object.entries(WORLD_JOBS)) {
    if(enabled[kind] !== true) continue;
    const start=Math.floor(nowMs/intervalMs)*intervalMs;
    const last=lastCompletedMs[kind];
    if(last !== undefined && (!Number.isSafeInteger(last) || last<0 || last>nowMs))
      throw new RangeError('Invalid last-completed timestamp: '+kind);
    if(last !== undefined && last>=start) continue;
    jobs.push({kind,worldId,windowStartMs:start,eventKey:`world-job:${worldId}:${kind}:${start}`});
  }
  return jobs;
}
