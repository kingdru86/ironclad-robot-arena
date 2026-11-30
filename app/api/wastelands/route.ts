import { env } from 'cloudflare:workers';
import { getSelectedServerSave } from '../../../lib/server-saves';
import { getPlayContext } from '../../../lib/play-context';
import { getPlayableServer } from '../../../lib/servers';
import { rollDiscovery,canExploreLocation,discoveryNotice,exploreCooldownMs,fieldReportFor,wastelandRegions,wastelandRegionDetails,wastelandRegionFor,campResetWindow,type WastelandLocation } from '../../../lib/wastelands';
import { POST as startTurnBattle } from '../turn-battle/route';
import '../../../public/game/items-engine.js';
const I=(globalThis as any).IroncladItems;

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const random=()=>{const v=new Uint32Array(1);crypto.getRandomValues(v);return v[0]/4294967296;};
const scanId=(characterId:string)=>'wscan:'+crypto.randomUUID()+':'+characterId;
async function coreLocationId(serverId:string,kind:string){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('ironclad-core-wasteland/'+serverId+'/'+kind))).slice(0,16);
 bytes[6]=(bytes[6]&15)|80;bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
 return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
// Empty worlds need a small, replayable core route. Fixed IDs make concurrent
// first visits safe and allow admins to disable these locations deliberately.
async function ensureCoreLocations(db:NonNullable<typeof env.DB>,serverId:string){
 const published=await db.prepare("SELECT 1 AS present FROM wasteland_locations WHERE server_id=? AND visibility='published' LIMIT 1").bind(serverId).first();
 if(published)return;
 const now=new Date().toISOString();
 const locations=[
  {kind:'raider-camp',name:'Rustbelt Raider Camp',description:'A raider patrol guards a salvaged outpost beyond the Rustbelt gate.',reset:'daily'},
  {kind:'dungeon',name:'Abandoned Relay Vault',description:'A sealed relay vault with a perimeter route and a guardian chamber.',reset:'weekly'},
 ];
 const statements=await Promise.all(locations.map(async location=>db.prepare(`INSERT INTO wasteland_locations
  (id,server_id,name,region,kind,description,minimum_level,discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by)
  VALUES(?,?,?,'outskirts',?,?,1,10000,'published','global',?,?,?,'core-game') ON CONFLICT(id) DO NOTHING`)
  .bind(await coreLocationId(serverId,location.kind),serverId,location.name,location.kind,location.description,location.reset,now,now)));
 await db.batch(statements);
}
async function recordFieldReport(userId:string,serverId:string,pilot:number,characterId:string,region:string,report:NonNullable<ReturnType<typeof fieldReportFor>>,occurredAt:string){
 await env.DB!.prepare(`INSERT INTO player_activity(id,user_id,category,title,detail,amount,server_id,pilot,occurred_at) VALUES(?,?,'exploration',?,?,NULL,?,?,?)`)
  .bind(scanId(characterId),userId,report.title,JSON.stringify({kind:'field_report',region,category:report.category,message:report.message}),serverId,pilot,occurredAt).run();
}
async function quietOutcome(userId:string,serverId:string,pilot:number,characterId:string,region:string,save:{payload:string;revision:number},now:string,origin:string){
 const report=fieldReportFor(region,random())!;
 const eventRoll=random();
 // An ambush creates a normal server-owned Wastelands battle. It awards nothing
 // on scan; only the existing single-claim victory path can grant rewards.
 if(eventRoll<.10){
  const response=await startTurnBattle(new Request(origin+'/api/turn-battle',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','oai-authenticated-user-id':userId},body:JSON.stringify({action:'start',pilot,serverId,source:'wastelands',region})}));
  if(!response.ok)throw Object.assign(Error('The ambush could not start. Reload your encounter before scanning again.'),{status:response.status});
  const started=await response.json() as {battle?:{id:string};resumed?:boolean};
  if(!started.battle?.id)throw Error('Ambush encounter was not saved.');
  const ambushReport={category:'HOSTILE CONTACT',title:started.resumed?'Existing fight detected':'Wasteland ambush',message:started.resumed?'Your unfinished fight is still active. Continue it in Hunt.':'A hostile machine intercepted your scan. Finish the encounter in Hunt; rewards require a claimed victory.'};
  await env.DB!.prepare(`INSERT INTO player_activity(id,user_id,category,title,detail,amount,server_id,pilot,occurred_at) VALUES(?,?,'exploration',?,?,NULL,?,?,?)`)
   .bind(scanId(characterId),userId,ambushReport.title,JSON.stringify({kind:'ambush',region,...ambushReport}),serverId,pilot,now).run();
  return {outcome:'ambush',report:ambushReport,battleId:started.battle.id};
 }
 // One in four unsuccessful scans finds one Scrap. Scrap is a shared crafting
 // material; world XP/credit multipliers do not apply to it.
 if(eventRoll<.35){
  const builds=JSON.parse(save.payload),bank=builds.find(Boolean)?.inventoryV2;
  const current=I.stackCount(bank,'scrap');
  if(bank&&Number.isSafeInteger(current)&&current>=0&&current<1_000_000_000){
   I.setStackCount(bank,'scrap',current+1);
   const nextPayload=JSON.stringify(builds);
   const id=scanId(characterId),detail=JSON.stringify({kind:'scavenge',region,category:'SALVAGE',message:'Recovered 1 Scrap while sweeping the region.'});
   const results=await env.DB!.batch([
    env.DB!.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND server_id=? AND revision=?').bind(nextPayload,now,userId,serverId,save.revision),
    env.DB!.prepare(`INSERT INTO player_activity(id,user_id,category,title,detail,amount,server_id,pilot,occurred_at)
     SELECT ?,?,'exploration','Scrap recovered',?,1,?,?,? WHERE EXISTS(
      SELECT 1 FROM server_robot_saves WHERE user_id=? AND server_id=? AND revision=? AND payload=?)`)
     .bind(id,userId,detail,serverId,pilot,now,userId,serverId,save.revision+1,nextPayload),
   ]);
   if(!results[0].meta.changes||!results[1].meta.changes)throw Object.assign(Error('Your character save changed during the scan. Reload before exploring again.'),{status:409});
   return {outcome:'scavenged',report:{category:'SALVAGE',title:'Scrap recovered',message:'Recovered 1 Scrap while sweeping the region.'},reward:{scrap:1}};
  }
 }
 await recordFieldReport(userId,serverId,pilot,characterId,region,report,now);
 return {outcome:'quiet',report};
}

async function session(request:Request,requestedServerId?:string|null){
 const userId=request.headers.get('oai-authenticated-user-id');
 if(!userId)throw Object.assign(Error('Sign in to explore the Wastelands.'),{status:401});
 if(!env.DB)throw Object.assign(Error('Wastelands are temporarily offline.'),{status:503});
 const {serverId,save}=await getSelectedServerSave(userId);
 if(!serverId||!save)throw Object.assign(Error('Choose a server and character first.'),{status:409});
 if(requestedServerId&&requestedServerId!==serverId)throw Object.assign(Error('Your server selection changed. Reload the Wastelands.'),{status:409});
 const server=await getPlayableServer(serverId);
 if(!server)throw Object.assign(Error('This world is not accepting exploration.'),{status:409});
 const context=await getPlayContext(userId,serverId);
 if(!context)throw Object.assign(Error('Choose an active character first.'),{status:409});
 const build=JSON.parse(save.payload)?.[context.pilot];
 if(!build?.publicCharacterId)throw Object.assign(Error('Your character record is not ready.'),{status:409});
 await ensureCoreLocations(env.DB!,serverId);
 return {userId,serverId,pilot:context.pilot,character:build,server,save};
}
export async function GET(request:Request){
 try{
  const {userId,serverId,pilot,character}=await session(request,new URL(request.url).searchParams.get('serverId'));
  const nowMs=Date.now(),dailyCycle=campResetWindow('daily',nowMs).cycle,weeklyCycle=campResetWindow('weekly',nowMs).cycle;
  const [found,worldFirst,events,cooldown,patrols,scanRows,secretRows,linkedRows,cacheRows,objectiveRows]=await Promise.all([
   env.DB!.prepare(`SELECT l.id,l.name,l.kind,l.region,l.description,l.visibility,l.reset_mode AS resetMode,l.minimum_level AS minimumLevel,p.discovered_at AS discoveredAt,
      d.callsign AS firstCallsign,d.character_name AS firstCharacter,d.discovered_at AS firstAt,
      (SELECT e.event_key FROM wasteland_world_events e WHERE e.server_id=l.server_id AND e.location_id=l.id AND e.event_type='manual_reset' ORDER BY e.occurred_at DESC,e.event_key DESC LIMIT 1) AS manualCycle
      FROM wasteland_player_discoveries p JOIN wasteland_locations l ON l.id=p.location_id
      LEFT JOIN wasteland_discoveries d ON d.location_id=l.id
      WHERE p.user_id=? AND p.server_id=? ORDER BY p.discovered_at DESC LIMIT 200`).bind(userId,serverId).all<any>(),
   env.DB!.prepare(`SELECT d.location_id AS locationId,CASE WHEN l.reveal_mode='global' THEN l.name ELSE 'Uncharted anomaly' END AS name,
      l.region,l.kind,d.callsign,d.character_name AS characterName,d.discovered_at AS discoveredAt
      FROM wasteland_discoveries d JOIN wasteland_locations l ON l.id=d.location_id
      WHERE d.server_id=? AND l.reveal_mode!='secret'
      ORDER BY d.discovered_at DESC LIMIT 40`).bind(serverId).all<any>(),
   env.DB!.prepare("SELECT event_type AS type,title,body,occurred_at AS occurredAt FROM wasteland_world_events WHERE server_id=? AND event_type IN ('first_discovery','first_clear') ORDER BY occurred_at DESC LIMIT 20").bind(serverId).all<any>(),
   env.DB!.prepare('SELECT explored_at_ms FROM wasteland_exploration_cooldowns WHERE user_id=? AND server_id=?').bind(userId,serverId).first<{explored_at_ms:number}>(),
   env.DB!.prepare(`SELECT json_extract(b.state,'$.locationId') AS locationId,COUNT(*) AS patrolsCleared,
     MAX(b.claimed_at) AS lastPatrolAt,
     MIN(CASE WHEN CAST(json_extract(b.state,'$.campStage') AS INTEGER)=2 THEN b.claimed_at END) AS firstCampClearAt,
     MIN(CASE WHEN CAST(json_extract(b.state,'$.dungeonStage') AS INTEGER)=2 THEN b.claimed_at END) AS firstDungeonClearAt,
     COALESCE(MAX(CASE
       WHEN l.reset_mode='daily' AND json_extract(b.state,'$.campCycle')=? THEN CAST(json_extract(b.state,'$.campStage') AS INTEGER)
       WHEN l.reset_mode='weekly' AND json_extract(b.state,'$.campCycle')=? THEN CAST(json_extract(b.state,'$.campStage') AS INTEGER)
       WHEN l.reset_mode='manual' AND COALESCE(json_extract(b.state,'$.campCycle'),'initial')=COALESCE((SELECT e.event_key FROM wasteland_world_events e WHERE e.server_id=l.server_id AND e.location_id=l.id AND e.event_type='manual_reset' ORDER BY e.occurred_at DESC,e.event_key DESC LIMIT 1),'initial') THEN CAST(json_extract(b.state,'$.campStage') AS INTEGER)
       WHEN l.reset_mode NOT IN ('daily','weekly','manual') THEN CAST(json_extract(b.state,'$.campStage') AS INTEGER)
       ELSE 0 END),0) AS stageCleared,
     COALESCE(MAX(CASE
       WHEN l.reset_mode='daily' AND json_extract(b.state,'$.dungeonCycle')=? THEN CAST(json_extract(b.state,'$.dungeonStage') AS INTEGER)
       WHEN l.reset_mode='weekly' AND json_extract(b.state,'$.dungeonCycle')=? THEN CAST(json_extract(b.state,'$.dungeonStage') AS INTEGER)
       WHEN l.reset_mode='manual' AND COALESCE(json_extract(b.state,'$.dungeonCycle'),'initial')=COALESCE((SELECT e.event_key FROM wasteland_world_events e WHERE e.server_id=l.server_id AND e.location_id=l.id AND e.event_type='manual_reset' ORDER BY e.occurred_at DESC,e.event_key DESC LIMIT 1),'initial') THEN CAST(json_extract(b.state,'$.dungeonStage') AS INTEGER)
       WHEN l.reset_mode NOT IN ('daily','weekly','manual') THEN CAST(json_extract(b.state,'$.dungeonStage') AS INTEGER)
       ELSE 0 END),0) AS dungeonRoomsCleared FROM turn_battles b
     JOIN wasteland_locations l ON l.id=json_extract(b.state,'$.locationId') AND l.server_id=b.server_id
     WHERE b.user_id=? AND b.server_id=? AND b.status='finished' AND b.claimed_at IS NOT NULL
      AND json_extract(b.state,'$.characterId')=? AND json_extract(b.state,'$.outcome')='victory'
     GROUP BY json_extract(b.state,'$.locationId')`).bind(dailyCycle,weeklyCycle,dailyCycle,weeklyCycle,userId,serverId,character.publicCharacterId).all<{locationId:string;patrolsCleared:number;lastPatrolAt:string;firstCampClearAt:string|null;firstDungeonClearAt:string|null;stageCleared:number;dungeonRoomsCleared:number}>(),
   env.DB!.prepare(`SELECT title,detail,occurred_at AS occurredAt FROM player_activity
      WHERE user_id=? AND server_id=? AND pilot=? AND category='exploration' AND substr(id,-length(?))=?
      ORDER BY occurred_at DESC LIMIT 20`).bind(userId,serverId,pilot,character.publicCharacterId,character.publicCharacterId).all<{title:string;detail:string;occurredAt:string}>(),
   env.DB!.prepare(`SELECT b.id,b.parent_location_id AS parentLocationId,b.name,o.cycle,
      b.access_requirement AS accessRequirement,
      CASE WHEN b.access_requirement='none' THEN 1 ELSE EXISTS(
       SELECT 1 FROM wasteland_dungeon_objectives q WHERE q.server_id=o.server_id
        AND q.location_id=b.parent_location_id AND q.user_id=o.user_id AND q.character_id=o.character_id
        AND q.cycle=o.cycle AND q.objective=b.access_requirement) END AS entryReady,
      (SELECT MIN(t.claimed_at) FROM turn_battles t WHERE t.user_id=o.user_id AND t.server_id=o.server_id
       AND t.claimed_at IS NOT NULL AND t.status='finished' AND json_extract(t.state,'$.outcome')='victory'
       AND json_extract(t.state,'$.characterId')=o.character_id AND json_extract(t.state,'$.secretBranchId')=b.id
       AND COALESCE(json_extract(t.state,'$.dungeonCycle'),'initial')=o.cycle) AS clearedAt
     FROM wasteland_secret_outcomes o JOIN wasteland_secret_branches b ON b.id=o.branch_id
     JOIN wasteland_locations l ON l.id=b.parent_location_id AND l.server_id=o.server_id
     WHERE o.user_id=? AND o.server_id=? AND o.character_id=? AND o.revealed=1
       AND b.enabled=1 AND l.visibility='published'
       AND o.cycle=CASE l.reset_mode WHEN 'daily' THEN ? WHEN 'weekly' THEN ?
        WHEN 'manual' THEN COALESCE((SELECT e.event_key FROM wasteland_world_events e
         WHERE e.server_id=l.server_id AND e.location_id=l.id AND e.event_type='manual_reset'
         ORDER BY e.occurred_at DESC,e.event_key DESC LIMIT 1),'initial') ELSE 'initial' END
     ORDER BY o.rolled_at DESC LIMIT 50`).bind(userId,serverId,character.publicCharacterId,dailyCycle,weeklyCycle).all<{id:string;parentLocationId:string;name:string;cycle:string;accessRequirement:string;entryReady:number;clearedAt:string|null}>(),
   env.DB!.prepare(`SELECT k.id,k.source_location_id AS sourceLocationId,t.id AS targetLocationId,
      t.name AS targetName,t.region AS targetRegion,t.description AS targetDescription,
      t.minimum_level AS minimumLevel,t.reset_mode AS targetResetMode,
      (SELECT e.event_key FROM wasteland_world_events e WHERE e.server_id=t.server_id AND e.location_id=t.id
       AND e.event_type='manual_reset' ORDER BY e.occurred_at DESC,e.event_key DESC LIMIT 1) AS targetManualCycle,
      o.rolled_at AS revealedAt
     FROM wasteland_dungeon_link_outcomes o JOIN wasteland_dungeon_links k ON k.id=o.link_id AND k.server_id=o.server_id
     JOIN wasteland_locations s ON s.id=k.source_location_id AND s.server_id=k.server_id
     JOIN wasteland_locations t ON t.id=k.target_location_id AND t.server_id=k.server_id
     WHERE o.user_id=? AND o.server_id=? AND o.character_id=? AND o.revealed=1 AND k.enabled=1
      AND s.visibility='published' AND t.visibility='published' AND t.kind='dungeon'
      AND o.cycle=CASE s.reset_mode WHEN 'daily' THEN ? WHEN 'weekly' THEN ?
       WHEN 'manual' THEN COALESCE((SELECT e.event_key FROM wasteland_world_events e
        WHERE e.server_id=s.server_id AND e.location_id=s.id AND e.event_type='manual_reset'
        ORDER BY e.occurred_at DESC,e.event_key DESC LIMIT 1),'initial') ELSE 'initial' END
     ORDER BY o.rolled_at DESC LIMIT 50`).bind(userId,serverId,character.publicCharacterId,dailyCycle,weeklyCycle)
     .all<{id:string;sourceLocationId:string;targetLocationId:string;targetName:string;targetRegion:string;targetDescription:string;minimumLevel:number;targetResetMode:string;targetManualCycle:string|null;revealedAt:string}>(),
   env.DB!.prepare(`SELECT c.location_id AS locationId,o.cycle,o.scrap_awarded AS scrapAwarded,
      o.equipment_name AS equipmentName,o.rolled_at AS recoveredAt
     FROM wasteland_secret_cache_outcomes o JOIN wasteland_secret_caches c ON c.id=o.cache_id AND c.server_id=o.server_id
     JOIN wasteland_locations l ON l.id=c.location_id AND l.server_id=c.server_id
     WHERE o.user_id=? AND o.server_id=? AND o.character_id=? AND o.revealed=1
      AND (o.scrap_awarded>0 OR o.equipment_name IS NOT NULL)
      AND o.cycle=CASE l.reset_mode WHEN 'daily' THEN ? WHEN 'weekly' THEN ?
       WHEN 'manual' THEN COALESCE((SELECT e.event_key FROM wasteland_world_events e
        WHERE e.server_id=l.server_id AND e.location_id=l.id AND e.event_type='manual_reset'
        ORDER BY e.occurred_at DESC,e.event_key DESC LIMIT 1),'initial') ELSE 'initial' END
     ORDER BY o.rolled_at DESC LIMIT 50`).bind(userId,serverId,character.publicCharacterId,dailyCycle,weeklyCycle)
     .all<{locationId:string;cycle:string;scrapAwarded:number;equipmentName:string|null;recoveredAt:string}>(),
   env.DB!.prepare(`SELECT q.location_id AS locationId,q.cycle,q.objective,q.earned_at AS earnedAt
     FROM wasteland_dungeon_objectives q JOIN wasteland_locations l ON l.id=q.location_id AND l.server_id=q.server_id
     WHERE q.user_id=? AND q.server_id=? AND q.character_id=?
      AND q.cycle=CASE l.reset_mode WHEN 'daily' THEN ? WHEN 'weekly' THEN ?
       WHEN 'manual' THEN COALESCE((SELECT e.event_key FROM wasteland_world_events e
        WHERE e.server_id=l.server_id AND e.location_id=l.id AND e.event_type='manual_reset'
        ORDER BY e.occurred_at DESC,e.event_key DESC LIMIT 1),'initial') ELSE 'initial' END
     ORDER BY q.earned_at DESC LIMIT 100`).bind(userId,serverId,character.publicCharacterId,dailyCycle,weeklyCycle)
     .all<{locationId:string;cycle:string;objective:string;earnedAt:string}>(),
  ]);
  const patrolByLocation=new Map(patrols.results.map(entry=>[entry.locationId,entry]));
  const scanLog=scanRows.results.flatMap(row=>{try{const detail=JSON.parse(row.detail);return typeof detail?.region==='string'&&typeof detail?.message==='string'?[{title:row.title,region:detail.region,kind:detail.kind,category:detail.category||'DISCOVERY',message:detail.message,occurredAt:row.occurredAt}]:[];}catch{return[];}});
  const accessible=new Set<string>(found.results.map(location=>location.id));
  for(let pass=0;pass<linkedRows.results.length;pass++){
   let changed=false;
   for(const link of linkedRows.results)if(accessible.has(link.sourceLocationId)&&!accessible.has(link.targetLocationId)){
    accessible.add(link.targetLocationId);changed=true;
   }
   if(!changed)break;
  }
  const visibleLinks=linkedRows.results.filter(link=>accessible.has(link.sourceLocationId));
  const linkedLocations=visibleLinks.filter(link=>!found.results.some(location=>location.id===link.targetLocationId))
   .filter((link,index,all)=>all.findIndex(other=>other.targetLocationId===link.targetLocationId)===index)
   .map(link=>({id:link.targetLocationId,name:link.targetName,kind:'dungeon',region:link.targetRegion,
    description:link.targetDescription,visibility:'published',minimumLevel:link.minimumLevel,
    resetMode:link.targetResetMode,manualCycle:link.targetManualCycle,discoveredAt:link.revealedAt,linked:true}));
  const allLocations=[...found.results,...linkedLocations];
  const locationsById=new Map(allLocations.map(location=>[location.id,location]));
  const secretBranches=secretRows.results.filter(branch=>{
   const parent=locationsById.get(branch.parentLocationId);
   if(!parent)return false;
   const cycle=parent.resetMode==='daily'?dailyCycle:parent.resetMode==='weekly'?weeklyCycle:parent.resetMode==='manual'?parent.manualCycle||'initial':'initial';
   return branch.cycle===cycle;
  }).map(({cycle,...branch})=>branch);
  const linkedDungeons=visibleLinks.map(({targetResetMode,targetManualCycle,...link})=>({...link,
   dungeonRoomsCleared:patrolByLocation.get(link.targetLocationId)?.dungeonRoomsCleared||0}));
  const secretCaches=cacheRows.results.filter(cache=>{
   const location=locationsById.get(cache.locationId);
   if(!location)return false;
   const cycle=location.resetMode==='daily'?dailyCycle:location.resetMode==='weekly'?weeklyCycle:
    location.resetMode==='manual'?location.manualCycle||'initial':'initial';
   return cache.cycle===cycle;
  }).map(({cycle,...cache})=>cache);
  const dungeonObjectives=objectiveRows.results.filter(objective=>{
   const location=locationsById.get(objective.locationId);
   if(!location)return false;
   const cycle=location.resetMode==='daily'?dailyCycle:location.resetMode==='weekly'?weeklyCycle:
    location.resetMode==='manual'?location.manualCycle||'initial':'initial';
   return objective.cycle===cycle;
  }).map(({cycle,...objective})=>objective);
  return json({serverId,pilot,character:{name:character.name,level:character.progression?.level||1},regions:wastelandRegionDetails,
   discoveries:allLocations.map(location=>({...location,patrolsCleared:patrolByLocation.get(location.id)?.patrolsCleared||0,lastPatrolAt:patrolByLocation.get(location.id)?.lastPatrolAt||null,firstCampClearAt:patrolByLocation.get(location.id)?.firstCampClearAt||null,firstDungeonClearAt:patrolByLocation.get(location.id)?.firstDungeonClearAt||null,campStageCleared:patrolByLocation.get(location.id)?.stageCleared||0,dungeonRoomsCleared:patrolByLocation.get(location.id)?.dungeonRoomsCleared||0,nextCampResetAt:campResetWindow(location.resetMode,nowMs).nextResetAt})),worldFirsts:worldFirst.results,events:events.results,scanLog,
   secretBranches,linkedDungeons,secretCaches,dungeonObjectives,nextExploreAt:cooldown?cooldown.explored_at_ms+exploreCooldownMs:0});
 }catch(e){return json({error:e instanceof Error?e.message:'Wasteland data unavailable.'},(e as any)?.status||503);}
}
export async function POST(request:Request){
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 let regionId:string,requestedServerId:string|undefined;
 try{
  const raw=await request.text();const body=JSON.parse(raw);
  if(raw.length>256||body?.action!=='explore'||!wastelandRegions.includes(body?.region)||
   (body.serverId!==undefined&&(typeof body.serverId!=='string'||body.serverId.length<1||body.serverId.length>80))||
   Object.keys(body).some(k=>!['action','region','serverId'].includes(k)))return json({error:'Choose a valid region to explore.'},400);
  regionId=body.region;
  requestedServerId=body.serverId;
 }catch{return json({error:'Invalid request.'},400);}
 try{
  const {userId,serverId,character,pilot,save}=await session(request,requestedServerId);
  const region=wastelandRegionFor(regionId)!;
  if((character.progression?.level||1)<region.level)return json({error:'This wasteland region requires level '+region.level+'.'},403);
  const nowMs=Date.now(),now=new Date(nowMs).toISOString();
  // Reserve one exploration attempt per account/server, atomically. A second
  // tab cannot use the same cooldown window to reroll discoveries.
  const lock=await env.DB!.prepare(`INSERT INTO wasteland_exploration_cooldowns(user_id,server_id,explored_at_ms)
   VALUES (?,?,?) ON CONFLICT(user_id,server_id) DO UPDATE SET explored_at_ms=excluded.explored_at_ms
   WHERE wasteland_exploration_cooldowns.explored_at_ms<=?`).bind(userId,serverId,nowMs,nowMs-exploreCooldownMs).run();
  if(!lock.meta.changes)return json({error:'Scanners are recharging. Explore again shortly.',nextExploreAt:nowMs+exploreCooldownMs},429);
  const candidates=(await env.DB!.prepare(`SELECT l.* FROM wasteland_locations l
   WHERE l.server_id=? AND l.region=? AND l.visibility='published' AND l.minimum_level<=?
   AND NOT EXISTS(SELECT 1 FROM wasteland_player_discoveries p
      WHERE p.user_id=? AND p.server_id=? AND p.location_id=l.id)
   AND NOT EXISTS(SELECT 1 FROM wasteland_dungeon_links k
      WHERE k.server_id=l.server_id AND k.target_location_id=l.id)
   ORDER BY l.id LIMIT 200`).bind(serverId,regionId,character.progression?.level||1,userId,serverId).all<WastelandLocation>()).results;
  if(!candidates.length){const outcome=await quietOutcome(userId,serverId,pilot,character.publicCharacterId,regionId,save,now,new URL(request.url).origin);return json({...outcome,message:'No undiscovered location is available in this region at your current level.',nextExploreAt:nowMs+exploreCooldownMs});}
  const location=candidates[Math.floor(random()*candidates.length)];
  if(!canExploreLocation(location,character.progression?.level||1)||!rollDiscovery(location.discovery_chance,random())){
   const outcome=await quietOutcome(userId,serverId,pilot,character.publicCharacterId,regionId,save,now,new URL(request.url).origin);
   return json({...outcome,message:'No hidden location was discovered during this scan.',nextExploreAt:nowMs+exploreCooldownMs});
  }
  const call=(await env.DB!.prepare('SELECT callsign FROM player_accounts WHERE user_id=?').bind(userId).first<{callsign:string}>())?.callsign||'Unknown Pilot';
  const notice=discoveryNotice(location,call);
  const results=await env.DB!.batch([
   env.DB!.prepare(`INSERT INTO wasteland_player_discoveries(user_id,server_id,location_id,character_id,discovered_at)
    VALUES(?,?,?,?,?) ON CONFLICT(user_id,server_id,location_id) DO NOTHING`)
    .bind(userId,serverId,location.id,character.publicCharacterId,now),
   env.DB!.prepare(`INSERT INTO wasteland_discoveries(location_id,server_id,user_id,character_id,character_name,callsign,discovered_at)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(location_id) DO NOTHING`)
    .bind(location.id,serverId,userId,character.publicCharacterId,character.name,call,now),
   env.DB!.prepare(`INSERT INTO wasteland_world_events(event_key,server_id,location_id,event_type,title,body,occurred_at)
    SELECT ?,?,?,'first_discovery',?,?,? WHERE ?=1
      AND EXISTS(SELECT 1 FROM wasteland_discoveries WHERE location_id=? AND user_id=? AND discovered_at=?)
    ON CONFLICT(event_key) DO NOTHING`)
    .bind('first:'+location.id,serverId,location.id,notice?.title??'',notice?.body??'',now,notice?1:0,location.id,userId,now),
   env.DB!.prepare(`INSERT INTO player_activity(id,user_id,category,title,detail,amount,server_id,pilot,occurred_at)
    SELECT ?,?,'exploration',?,?,NULL,?,?,? WHERE EXISTS(
      SELECT 1 FROM wasteland_player_discoveries WHERE user_id=? AND server_id=? AND location_id=? AND character_id=? AND discovered_at=?)`)
    .bind(scanId(character.publicCharacterId),userId,location.name,JSON.stringify({kind:'discovery',region:regionId,category:'DISCOVERY',message:location.description}),serverId,pilot,now,userId,serverId,location.id,character.publicCharacterId,now),
  ]);
  if(!results[0].meta.changes)return json({outcome:'already-found',message:'This location was already recorded for your account.',nextExploreAt:nowMs+exploreCooldownMs});
  const first=Boolean(results[1].meta.changes);
  return json({outcome:'discovered',first,location:{id:location.id,name:location.name,kind:location.kind,region:location.region,description:location.description},
   announcement:first?notice:null,nextExploreAt:nowMs+exploreCooldownMs});
 }catch(e){
  const status=(e as any)?.status;
  if(status&&status>=400&&status<500)return json({error:e instanceof Error?e.message:'Exploration unavailable.'},status);
  console.error('Wastelands exploration error',e instanceof Error?e.message:'unknown');
  return json({error:'Unable to finish exploration safely. Please retry.'},503);
 }
}
