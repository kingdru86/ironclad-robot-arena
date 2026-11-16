import { env } from 'cloudflare:workers';
import '../public/game/items-engine.js';
const Items=(globalThis as any).IroncladItems;
import { getPlayableServer as getServer, type ServerId } from './servers';
import { ensurePublicCharacterIds, reconcileHallOfFame, syncCurrentHallOfFame } from './hall-of-fame';

export type ServerSaveRow = { payload: string; revision: number; updated_at: string };

// Older saves could exceed the 30-slot backpack. Move surplus, unequipped gear
// into the server vault before returning a save; never discard a player's item.
function normalizeBackpacks(builds:any[]):boolean {
  const bank=builds.find(build=>build?.inventoryV2)?.inventoryV2;
  if(!bank)return false;
  bank.stash??=[];
  let changed=false;
  for(const build of builds){
    const inv=build?.inventoryV2;
    if(!inv||inv.items.length<=Items.backpackCapacity)continue;
    const protectedIds=new Set([...Object.values(inv.equipped||{}),...(inv.loadouts||[]).flatMap((loadout:any)=>Object.values(loadout.equipped||{}))]);
    const protectedItems=inv.items.filter((item:any)=>protectedIds.has(item.id));
    if(protectedItems.length>Items.backpackCapacity)throw Error('Too many equipped or saved-loadout items for the backpack.');
    const keepIds=new Set(protectedItems.map((item:any)=>item.id));
    for(const item of inv.items)if(keepIds.size<Items.backpackCapacity)keepIds.add(item.id);
    const surplus=inv.items.filter((item:any)=>!keepIds.has(item.id));
    if(bank.stash.length+surplus.length>60)throw Error('Server vault has insufficient space for legacy backpack items.');
    inv.items=inv.items.filter((item:any)=>keepIds.has(item.id));
    bank.stash.push(...surplus);
    changed=true;
  }
  return changed;
}

// Preserve legacy saves while applying the current progression ceiling. No
// inventory, lifetime XP, attribute allocation, currency, or history is reset.
function normalizeProgression(builds:any[]):boolean {
  let changed=false;
  for(const build of builds){
    if(!build||typeof build!=='object')continue;
    const previous=build.progression||{};
    const next=Items.progression.state(build);
    if(next.level===Items.progression.rules.levelCap)next.xp=0;
    if(JSON.stringify(previous)!==JSON.stringify(next)){build.progression=next;changed=true;}
  }
  return changed;
}

async function balanceSave(userId:string,serverId:ServerId,row:ServerSaveRow|null):Promise<ServerSaveRow|null>{
  for(let attempt=0;row&&attempt<3;attempt++){
    const builds=JSON.parse(row.payload);if(!Array.isArray(builds))return row;
    const rebalanced=Items.rebalanceBuilds(builds),normalized=normalizeBackpacks(builds),progressionNormalized=normalizeProgression(builds),identityAdded=ensurePublicCharacterIds(builds),stackItemsAdded=Items.ensureStackItems(builds);
    // Upgrade old level-1 characters when their server save is first opened.
    // The per-inventory marker prevents future duplication if a player later
    // sells or moves their starter items. Full backpacks are left untouched.
    let starterBackfilled=false;
    for(const build of builds){
      if(!build)continue;
      const result=Items.backfillStarterKit(build,()=>crypto.randomUUID());
      if(result.changed)starterBackfilled=true;
    }
    if(!rebalanced&&!normalized&&!progressionNormalized&&!identityAdded&&!starterBackfilled&&!stackItemsAdded){await reconcileHallOfFame(env.DB!,userId,serverId,builds,row.updated_at);return row;}
    const updatedAt=new Date().toISOString(),payload=JSON.stringify(builds);
    const result=await env.DB!.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND server_id=? AND revision=?').bind(payload,updatedAt,userId,serverId,row.revision).run();
    if(result.meta.changes){await syncCurrentHallOfFame(env.DB!,userId,serverId,builds,updatedAt);return{payload,revision:row.revision+1,updated_at:updatedAt};}
    row=await env.DB!.prepare('SELECT payload,revision,updated_at FROM server_robot_saves WHERE user_id=? AND server_id=?').bind(userId,serverId).first<ServerSaveRow>();
  }
  if(row)throw Error('Save changed during item rebalance. Retry loading.');return null;
}

export async function getSelectedServerId(userId: string): Promise<ServerId | null> {
  if (!env.DB) throw new Error('Save service is unavailable.');
  const account = await env.DB.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').bind(userId).first<{ server_id: string | null }>();
  return (await getServer(account?.server_id))?.id ?? null;
}

export async function getServerSave(userId: string, serverId: ServerId, migrateLegacy = true): Promise<ServerSaveRow | null> {
  if (!env.DB) throw new Error('Save service is unavailable.');
  let row = await env.DB.prepare('SELECT payload,revision,updated_at FROM server_robot_saves WHERE user_id=? AND server_id=?')
    .bind(userId, serverId).first<ServerSaveRow>();
  if (row || !migrateLegacy) return balanceSave(userId,serverId,row ?? null);

  const existing = await env.DB.prepare('SELECT server_id FROM server_robot_saves WHERE user_id=? LIMIT 1').bind(userId).first<{ server_id: string }>();
  if (existing) return null;
  const legacy = await env.DB.prepare('SELECT payload,revision,updated_at FROM robot_saves WHERE user_id=?').bind(userId).first<ServerSaveRow>();
  if (!legacy) return null;
  await env.DB.prepare('INSERT INTO server_robot_saves (user_id,server_id,payload,revision,updated_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id,server_id) DO NOTHING')
    .bind(userId, serverId, legacy.payload, legacy.revision, legacy.updated_at).run();
  row = await env.DB.prepare('SELECT payload,revision,updated_at FROM server_robot_saves WHERE user_id=? AND server_id=?')
    .bind(userId, serverId).first<ServerSaveRow>();
  return balanceSave(userId,serverId,row ?? null);
}

export async function getSelectedServerSave(userId: string) {
  const serverId = await getSelectedServerId(userId);
  if (!serverId) return { serverId: null, save: null };
  return { serverId, save: await getServerSave(userId, serverId) };
}
