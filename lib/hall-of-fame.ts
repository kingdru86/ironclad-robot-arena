import '../public/game/items-engine.js';
import type { ManagedServer, ServerMode } from './servers';
import { getServer } from './servers';

const Items = (globalThis as any).IroncladItems;
export const aiHallUserId = '__ironclad_ai_pilots__';

export const rankingCategories = {
  battle_power: {
    id: 'battle_power', displayName: 'TOTAL BATTLE POWER', direction: 'desc', public: true,
    tieBreakers: ['level:desc', 'rebirth:desc', 'publicCharacterId:asc'],
  },
} as const;

export type RankingCategory = keyof typeof rankingCategories;
export type HallOfFameBuild = Record<string, any> & { publicCharacterId?: string };

export function ensurePublicCharacterIds(builds: (HallOfFameBuild | null)[]) {
  let changed = false;
  for (const build of builds) if (build && !build.publicCharacterId) {
    build.publicCharacterId = crypto.randomUUID();
    changed = true;
  }
  return changed;
}

function frameName(build: HallOfFameBuild) {
  return ['VANGUARD', 'STRIKER', 'COLOSSUS'][Number.isInteger(build.chassis) ? build.chassis : 0] ?? 'UNKNOWN';
}

function entry(build: HallOfFameBuild, slot: number, server: Pick<ManagedServer, 'id' | 'mode' | 'roundNumber'>, at: string) {
  if (!build.publicCharacterId) throw new Error('Character public identity is missing.');
  const power = Items.power(build);
  if (!Number.isSafeInteger(power.total) || power.total < 0) throw new Error('Invalid Battle Power projection.');
  return {
    worldId: server.id, worldMode: server.mode, roundNumber: server.roundNumber, slot,
    publicCharacterId: build.publicCharacterId, name: String(build.name).slice(0, 18),
    archetype: String(build.archetype), frame: frameName(build), level: build.progression.level,
    rebirth: build.progression.rebirth ?? 0, battlePower: power.total, at,
  };
}

export function hallOfFameStatements(db: any, userId: string, server: Pick<ManagedServer, 'id' | 'mode' | 'roundNumber'>, builds: (HallOfFameBuild | null)[], at: string, slotCount = 3, preserveMissing = false) {
  const statements = [];
  for (let slot = 0; slot < slotCount; slot++) {
    const build = builds[slot];
    if (!build) {
      if (!preserveMissing) statements.push(db.prepare('DELETE FROM hall_of_fame_entries WHERE world_id=? AND user_id=? AND character_slot=?').bind(server.id, userId, slot));
      continue;
    }
    const row = entry(build, slot, server, at);
    statements.push(db.prepare(`INSERT INTO hall_of_fame_entries
      (world_id,world_mode,round_number,category,user_id,character_slot,public_character_id,character_name,archetype,frame,level,rebirth,battle_power,calculated_at,eligible)
      VALUES (?,?,?,'battle_power',?,?,?,?,?,?,?,?,?,?,1)
      ON CONFLICT(world_id,user_id,character_slot) DO UPDATE SET
      world_mode=excluded.world_mode,round_number=excluded.round_number,public_character_id=excluded.public_character_id,
      character_name=excluded.character_name,archetype=excluded.archetype,frame=excluded.frame,level=excluded.level,
      rebirth=excluded.rebirth,battle_power=excluded.battle_power,calculated_at=excluded.calculated_at,eligible=1
      WHERE excluded.calculated_at>=hall_of_fame_entries.calculated_at`)
      .bind(row.worldId,row.worldMode,row.roundNumber,userId,row.slot,row.publicCharacterId,row.name,row.archetype,row.frame,row.level,row.rebirth,row.battlePower,row.at));
  }
  return statements;
}

export async function syncHallOfFame(db: any, userId: string, server: Pick<ManagedServer, 'id' | 'mode' | 'roundNumber'>, builds: (HallOfFameBuild | null)[], at = new Date().toISOString()) {
  const statements = hallOfFameStatements(db, userId, server, builds, at);
  if (statements.length) await db.batch(statements);
}

export async function syncCurrentHallOfFame(db: any, userId: string, worldId: string, builds: (HallOfFameBuild | null)[], at = new Date().toISOString()) {
  const server = await getServer(worldId);
  if (server) await syncHallOfFame(db, userId, server, builds, at);
}

export async function reconcileHallOfFame(db: any, userId: string, worldId: string, builds: (HallOfFameBuild | null)[], sourceUpdatedAt: string) {
  const state = await db.prepare("SELECT COUNT(*) AS entries,MIN(calculated_at) AS oldest FROM hall_of_fame_entries WHERE world_id=? AND user_id=? AND category='battle_power'").bind(worldId,userId).first() as {entries:number;oldest:string|null}|null;
  const expected = builds.filter(Boolean).length;
  if (Number(state?.entries ?? 0) === expected && (expected === 0 || String(state?.oldest ?? '') >= sourceUpdatedAt)) return;
  await syncCurrentHallOfFame(db,userId,worldId,builds,sourceUpdatedAt);
}

/** Repair ranking projections for AI saves created before Hall integration. */
export async function reconcileAiHallOfFame(db: any, server: Pick<ManagedServer, 'id' | 'mode' | 'roundNumber'>) {
  const rows = (await db.prepare(`SELECT b.slot,b.state,b.last_action_at,h.calculated_at FROM active_ai_pilots b
    LEFT JOIN hall_of_fame_entries h ON h.world_id=b.server_id AND h.user_id=? AND h.character_slot=b.slot
    WHERE b.server_id=? ORDER BY b.slot LIMIT 16`).bind(aiHallUserId,server.id).all()).results ?? [];
  if (!rows.length || rows.every((row:any) => String(row.calculated_at ?? '') >= String(row.last_action_at))) return 0;
  const builds:(HallOfFameBuild|null)[]=Array(16).fill(null);
  for (const row of rows) {
    const slot=Number(row.slot);
    if (!Number.isInteger(slot) || slot<0 || slot>=16) continue;
    try { const build=JSON.parse(String(row.state))?.build; if (build?.publicCharacterId) builds[slot]=build; } catch { /* Keep malformed saves private and unchanged. */ }
  }
  const at=rows.map((row:any)=>String(row.last_action_at)).sort().at(-1) ?? new Date().toISOString();
  const statements=hallOfFameStatements(db,aiHallUserId,server,builds,at,16,true);
  if (statements.length) await db.batch(statements);
  return statements.length;
}

export type PublicHallOfFameEntry = {
  rank: number; publicCharacterId: string; name: string; archetype: string; frame: string;
  level: number; rebirth: number; battlePower: number; isAi: boolean;
};

export type HallOfFameArchive = {
  id:string; name:string; type:'seasonal'|'blitz'; round:number; startedAt:number|null; endedAt:number|null;finalizedAt:string;entryCount:number;
};

export async function readHallOfFameArchives(db:any):Promise<HallOfFameArchive[]> {
  const rows=await db.prepare(`SELECT s.server_id,s.name,s.mode,s.cycle_started_at,s.cycle_ends_at,a.round_number,a.finalized_at,a.entry_count
    FROM server_settings s JOIN hall_of_fame_archives a ON a.world_id=s.server_id
    WHERE s.is_active=0 AND s.mode IN ('seasonal','blitz')
    ORDER BY s.cycle_started_at DESC,s.server_id ASC LIMIT 50`).all();
  return (rows.results??[]).filter((row:any)=>validWorldMode(row.mode)&&row.mode!=='eternal').map((row:any)=>({
    id:String(row.server_id),name:String(row.name),type:row.mode,round:Math.max(1,Number(row.round_number)||1),
    startedAt:row.cycle_started_at===null?null:Number(row.cycle_started_at),endedAt:row.cycle_ends_at===null?null:Number(row.cycle_ends_at),
    finalizedAt:String(row.finalized_at),entryCount:Math.max(0,Number(row.entry_count)||0),
  }));
}

export async function readHallOfFame(db: any, worldId: string, options: { page: number; pageSize: 25 | 50; search: string }) {
  const { page, pageSize, search } = options;
  const like = `%${search.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')}%`;
  const filter = search ? "AND character_name LIKE ? ESCAPE '\\' COLLATE NOCASE" : '';
  const ranked = `WITH ranked AS (
    SELECT public_character_id,character_name,archetype,frame,level,rebirth,battle_power,calculated_at,
      CASE WHEN user_id='__ironclad_ai_pilots__' THEN 1 ELSE 0 END AS is_ai,
      ROW_NUMBER() OVER (ORDER BY battle_power DESC,level DESC,rebirth DESC,public_character_id ASC) AS \`rank\`
    FROM hall_of_fame_entries WHERE world_id=? AND category='battle_power' AND eligible=1
  ), visible AS (SELECT * FROM ranked WHERE \`rank\`<=500 ${filter})`;
  const values = search ? [worldId, like] : [worldId];
  const [rows, count, updated] = await Promise.all([
    db.prepare(`${ranked} SELECT * FROM visible ORDER BY \`rank\` LIMIT ? OFFSET ?`).bind(...values,pageSize,(page-1)*pageSize).all(),
    db.prepare(`${ranked} SELECT COUNT(*) AS total FROM visible`).bind(...values).first(),
    db.prepare("SELECT MAX(calculated_at) AS updated_at FROM hall_of_fame_entries WHERE world_id=? AND category='battle_power' AND eligible=1").bind(worldId).first(),
  ]);
  return {
    entries: (rows.results ?? []).map((row: any) => ({ rank: row.rank, publicCharacterId: row.public_character_id, name: row.character_name, archetype: row.archetype, frame: row.frame, level: row.level, rebirth: row.rebirth, battlePower: row.battle_power, isAi: Boolean(row.is_ai) })) as PublicHallOfFameEntry[],
    total: Math.min(500, Number(count?.total ?? 0)), updatedAt: updated?.updated_at ?? null,
  };
}


const publicSlots = ['head','chassis','shoulders','arms','hands','legs','drive','reactor','module','weapon'] as const;
const publicRarities = ['COMMON','UNCOMMON','RARE','LEGENDARY','MYTHIC'] as const;
const publicPassiveNames: Record<string,string> = {
  'assault-calibration':'Assault Calibration',
  'reactive-armor':'Reactive Armor',
  'evasion-matrix':'Evasion Matrix',
};
const publicSkillNames: Record<string,string> = {
  'shock-burst':'Shock Burst',
  'repair-pulse':'Repair Pulse',
  'phase-drive':'Phase Drive',
};
const publicClassNames: Record<string,string> = {juggernaut:'Juggernaut',ravager:'Ravager',arcanist:'Arcanist',warden:'Warden',stalker:'Stalker',strength:'Juggernaut',trojan:'Ravager',dexterity:'Railgunner',assassin:'Phantom',ninja:'Specter',monk:'Lifeforge',pirate:'Bombardier',dragon_warrior:'Drakon',windwalker:'Zephyr',willpower:'Aegis',intelligence:'Pyrocore',thunderstriker:'Voltstriker'};
function finite(value:unknown,maximum=1000000):number|null {
  return typeof value==='number' && Number.isFinite(value) && value>=0 && value<=maximum ? value : null;
}
type PublicCombatStats = {
  core:{maximumLife:number|null;toughness:number|null;armor:number|null;movementSpeed:number|null;maximumEnergy:number|null};
  offense:{attackDamage:number|null;attackInterval:number|null;criticalChance:number|null;criticalDamage:number|null;overpowerBonus:number|null;attackType:'LIGHTNING'|'PHYSICAL'};
  defense:{physicalReduction:number|null;dodgeChance:number|null;blockChance:number|null;resistances:Record<string,number|null>};
  recovery:{energyRegeneration:number|null;cooldownReduction:number|null;energyCostReduction:number|null;healingBonus:number|null;lifeOnHit:number|null;lifeOnKill:number|null};
};
function publicRobotDetails(build:any) {
  const allowedStats=['strength','intelligence','willpower','dexterity'] as const;
  const attributes=Object.fromEntries(allowedStats.map(k=>[k,finite(build?.attributes?.[k],500)]));
  const items=Array.isArray(build?.inventoryV2?.items)?build.inventoryV2.items:[];
  const equipped=build?.inventoryV2?.equipped ?? {};
  const equipment=publicSlots.map(slot=>{
    const item=items.find((candidate:any)=>candidate?.slot===slot&&candidate?.id===equipped[slot]);
    if(!item)return {slot,item:null};
    return {slot,item:{
      name:String(item.name??'Unknown equipment').slice(0,80),
      rarity:publicRarities[item.rarity]??'UNKNOWN',
      origin:item.origin==='crafted'?'CRAFTED':'FOUND',
      rank:finite(item.rank,10),
      enhancement:finite(item.enhancement,12),
      endowment:finite(item.endowment,12),
      transmutations:finite(item.transmutations,5),
      durability:finite(item.durability,100),
      battlePower:Items.itemBP(item),
      base:item.baseType==='armor'||item.baseType==='damage'?{type:item.baseType==='armor'?'ARMOR':'WEAPON DAMAGE',value:finite(Items.baseValue(item),100000)}:null,
      affixes:(Array.isArray(item.affixes)?item.affixes:[]).slice(0,6).map((affix:any)=>({
        name:String(Items.affixes?.[affix.type]?.name??'Unknown affix').slice(0,48),
        value:finite(Items.affixValue(item,affix),100000),
        greater:Boolean(affix.ga),
        tempered:Boolean(affix.tempered),
        unit:Items.affixes?.[affix.type]?.unit==='%'?'%':'',
      })),
      gems:(Array.isArray(item.sockets)?item.sockets:[]).slice(0,2).map((gem:any)=>gem?{
        name:String(Items.gems?.[gem.type]?.name??'Unknown gem').slice(0,48),rank:finite(gem.rank,10),
      }:null),
      set:item.set==='voidreign'?'VOIDREIGN':null,
      ability:item.ability==='void-dominion'?'VOID DOMINION':null,
    }};
  });
  const passive=build?.combat?.passive,skill=build?.combat?.skill;
  let powerBreakdown:{level:number|null;rebirth:number|null;rarity:number|null;enhancement:number|null;sockets:number|null;greaterAffixes:number|null;gems:number|null;sets:number|null;total:number|null}|null=null;
  try {
    const power=Items.power(build);
    powerBreakdown={
      level:finite(power.level),rebirth:finite(power.rebirth),rarity:finite(power.quality),enhancement:finite(power.plus),
      sockets:finite(power.sockets),greaterAffixes:finite(power.ga),gems:finite(power.gems),sets:finite(power.set),total:finite(power.total),
    };
  } catch {
    // Invalid legacy power data must not prevent the safe loadout from showing.
  }
  let stats:PublicCombatStats|null=null;
  try {
    const derived=Items.combatStats(build);
    if(derived)stats={
      core:{maximumLife:finite(derived.hp),toughness:finite(derived.toughness),armor:finite(derived.armor),movementSpeed:finite(derived.speed),maximumEnergy:finite(derived.maxEnergy)},
      offense:{attackDamage:finite(derived.damage),attackInterval:finite(derived.rate,10),criticalChance:finite(derived.crit,1),criticalDamage:finite(derived.critDamage,10),overpowerBonus:finite(derived.overpower-1,10),attackType:Items.weaponProfile(build).type==='lightning'?'LIGHTNING':'PHYSICAL'},
      defense:{physicalReduction:finite(derived.mitigation,1),dodgeChance:finite(derived.dodge,1),blockChance:finite(derived.blockChance,1),resistances:Object.fromEntries(['physical','fire','cold','lightning','poison','shadow'].map(type=>[type,finite(derived.resistances?.[type],1)]))},
      recovery:{energyRegeneration:finite(derived.regen),cooldownReduction:finite(derived.cooldownReduction,1),energyCostReduction:finite(derived.resourceCostReduction,1),healingBonus:finite(derived.heal-1,10),lifeOnHit:finite(derived.lifeOnHit),lifeOnKill:finite(derived.lifeOnKill)},
    };
  } catch {
    // Invalid legacy derived data does not prevent the safe loadout from showing.
  }
  const legacyClass:Record<string,string>={strength:'Juggernaut',trojan:'Ravager',dexterity:'Railgunner',assassin:'Phantom',ninja:'Specter',monk:'Lifeforge',pirate:'Bombardier',dragon_warrior:'Drakon',windwalker:'Zephyr',willpower:'Aegis',intelligence:'Pyrocore',thunderstriker:'Voltstriker'};
  return {className:publicClassNames[build?.classId]??legacyClass[build?.archetype]??'Unclassified',attributes,equipment,stats,powerBreakdown,
    combat:{passive:publicPassiveNames[passive]??'Not configured',skill:publicSkillNames[skill]??'Not configured'},
  };
}

export async function readPublicRobotProfile(db:any,publicCharacterId:string) {
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(publicCharacterId))return null;
  const row=await db.prepare(`SELECT h.public_character_id,h.character_name,h.archetype,h.frame,h.level,h.rebirth,h.battle_power,h.calculated_at,
    1+(SELECT COUNT(*) FROM hall_of_fame_entries ranked
      WHERE ranked.world_id=h.world_id AND ranked.category='battle_power' AND ranked.eligible=1 AND (
        ranked.battle_power>h.battle_power OR
        (ranked.battle_power=h.battle_power AND ranked.level>h.level) OR
        (ranked.battle_power=h.battle_power AND ranked.level=h.level AND ranked.rebirth>h.rebirth) OR
        (ranked.battle_power=h.battle_power AND ranked.level=h.level AND ranked.rebirth=h.rebirth AND ranked.public_character_id<h.public_character_id)
      )) AS world_rank,
    h.world_id,h.world_mode,h.round_number,h.user_id,h.character_slot,a.cell_number,s.name AS world_name,s.is_active
    FROM hall_of_fame_entries h JOIN server_settings s ON s.server_id=h.world_id
    LEFT JOIN player_accounts a ON a.user_id=h.user_id
    WHERE h.public_character_id=? AND h.category='battle_power' AND h.eligible=1 LIMIT 1`).bind(publicCharacterId).first();
  if(!row||!validWorldMode(row.world_mode))return null;
  // Resolve internal identifiers only on the server. Publish an explicit, safe
  // equipment/stats/ability allowlist; never serialize a saved robot directly.
  let details: ReturnType<typeof publicRobotDetails> | null = null;
  let aiCombatRecord: {encounters:number;wins:number;losses:number;draws:number;totalDamage:null;fastestVictory:null;tierKills:Record<string,number>;updatedAt:string} | null = null;
  const isAi = row.user_id === aiHallUserId;
  const saved = isAi
    ? await db.prepare('SELECT state AS payload FROM active_ai_pilots WHERE server_id=? AND slot=?').bind(row.world_id,row.character_slot).first()
    : await db.prepare('SELECT payload FROM server_robot_saves WHERE user_id=? AND server_id=?').bind(row.user_id,row.world_id).first();
  if (typeof saved?.payload === 'string') {
    try {
      const payload = JSON.parse(saved.payload);
      const match = isAi ? payload?.build : Array.isArray(payload) ? payload.find((build:any) => build && build.publicCharacterId === publicCharacterId) : null;
      if (match?.publicCharacterId === publicCharacterId) {
        details = publicRobotDetails(match);
        if (isAi) {
          const count=(value:unknown)=>Number.isSafeInteger(value)&&Number(value)>=0?Number(value):0;
          const wins=count(payload.wins),losses=count(payload.losses),draws=count(payload.draws);
          aiCombatRecord={encounters:Math.max(count(payload.encounters),wins+losses+draws),wins,losses,draws,
            totalDamage:null,fastestVictory:null,tierKills:{regular:wins,elite:0,enhanced:0,boss:0,uber:0,world:0},
            updatedAt:typeof payload.lastActionAt==='string'?payload.lastActionAt:String(row.calculated_at)};
        }
      }
    } catch {
      // A legacy or unavailable save must never expose malformed data.
    }
  }
  const record=isAi?null:await db.prepare('SELECT encounters,wins,losses,draws,regular_kills,elite_kills,enhanced_kills,boss_kills,uber_kills,world_kills,total_damage,fastest_victory,updated_at FROM character_combat_records WHERE user_id=? AND server_id=? AND pilot=?').bind(row.user_id,row.world_id,row.character_slot).first();
  const combatRecord=aiCombatRecord??(record?{encounters:Number(record.encounters),wins:Number(record.wins),losses:Number(record.losses),draws:Number(record.draws),totalDamage:Number(record.total_damage),fastestVictory:record.fastest_victory===null?null:Number(record.fastest_victory),tierKills:{regular:Number(record.regular_kills),elite:Number(record.elite_kills),enhanced:Number(record.enhanced_kills),boss:Number(record.boss_kills),uber:Number(record.uber_kills),world:Number(record.world_kills)},updatedAt:String(record.updated_at)}:null);
  return {publicCharacterId:row.public_character_id,isAi,cellNumber:row.cell_number===null?null:String(row.cell_number).padStart(7,'0'),name:row.character_name,archetype:row.archetype,frame:row.frame,
    level:Number(row.level),rebirth:Number(row.rebirth),battlePower:Number(row.battle_power),worldRank:Number(row.world_rank),calculatedAt:row.calculated_at,
    details,combatRecord,
    world:{id:row.world_id,name:row.world_name,type:row.world_mode,round:row.world_mode==='eternal'?null:Number(row.round_number),archived:!Boolean(row.is_active)}};
}

export function validWorldMode(value: unknown): value is ServerMode {
  return value === 'seasonal' || value === 'blitz' || value === 'eternal';
}
