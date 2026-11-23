import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {getSelectedServerSave} from '../../../lib/server-saves';
import {getPlayableServer} from '../../../lib/servers';
import {applyServerRate} from '../../../lib/server-rates';
import {wastelandRegions,wastelandRegionFor,campResetWindow} from '../../../lib/wastelands';
import {rollWastelandEncounter} from '../../../lib/wasteland-encounters';
import {agencyRivalStartSlot,aiPilotLimit} from '../../../lib/active-ai-engine.js';
import {ensureAgencyRivals} from '../../../lib/agency-ai';
import '../../../public/game/items-engine.js';
import '../../../public/game/turn-combat.js';

const I=(globalThis as any).IroncladItems, C=(globalThis as any).IroncladTurnCombat;
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers});
const idSchema=z.string().uuid();
const start=z.object({action:z.literal('start'),pilot:z.number().int().min(0).max(2),serverId:z.string().min(1).max(80).optional(),
 tier:z.enum(['regular','elite','enhanced','boss','uber','world']).default('regular'),
 difficulty:z.enum(['rookie','veteran','elite']).default('veteran'),
 source:z.enum(['wastelands','agency-rival']).optional(),aiSlot:z.number().int().min(10).max(15).optional(),region:z.enum(wastelandRegions).optional(),locationId:z.string().min(1).max(80).optional(),secretBranchId:z.string().uuid().optional(),
 dungeonPath:z.enum(['perimeter','conduit']).optional()}).strict();
const turn=z.object({action:z.literal('turn'),battleId:idSchema,version:z.number().int().min(1),serverId:z.string().min(1).max(80).optional(),
 command:z.enum(['attack','skill','item','run']),choice:z.string().max(32).optional()}).strict();
const claim=z.object({action:z.literal('claim'),battleId:idSchema,version:z.number().int().min(1),serverId:z.string().min(1).max(80).optional()}).strict();
const requestSchema=z.discriminatedUnion('action',[start,turn,claim]);
const makeRandom=()=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]/4294967296;};
function present(row:any){return{...JSON.parse(row.state),id:row.id,version:row.version,claimed:Boolean(row.claimed_at)};}
async function context(request:Request,requestedServerId?:string|null){
 const userId=request.headers.get('oai-authenticated-user-id');
 if(!userId)throw Object.assign(Error('Sign in to fight.'),{status:401});
 if(!env.DB)throw Object.assign(Error('Combat storage unavailable.'),{status:503});
 const db=env.DB;
 const {serverId,save}=await getSelectedServerSave(userId);
 if(!serverId||!save)throw Object.assign(Error('Select a server and load a character first.'),{status:409});
 if(requestedServerId&&requestedServerId!==serverId)throw Object.assign(Error('Your server selection changed. Reload the game.'),{status:409});
 const server=await getPlayableServer(serverId);
 if(!server)throw Object.assign(Error('This server is not accepting combat.'),{status:409});
 const selected=await db.prepare('SELECT pilot FROM player_play_context WHERE user_id=? AND server_id=?').bind(userId,serverId).first<{pilot:number}>();
 const builds=JSON.parse(save.payload);
 if(!selected||!Number.isInteger(selected.pilot)||!builds[selected.pilot])throw Object.assign(Error('Select a character before fighting.'),{status:409});
 const characterId=builds[selected.pilot].publicCharacterId;
 if(typeof characterId!=='string')throw Object.assign(Error('Character identity is unavailable. Reload the game.'),{status:409});
 return{userId,serverId,server,save,db,pilot:selected.pilot,characterId};
}
export async function GET(request:Request){
 try{
  const {userId,serverId,db,pilot,characterId}=await context(request,new URL(request.url).searchParams.get('serverId'));
  const row=await db.prepare("SELECT id,state,version,claimed_at FROM turn_battles WHERE user_id=? AND server_id=? AND pilot=? AND json_extract(state,'$.characterId')=? ORDER BY updated_at DESC LIMIT 1").bind(userId,serverId,pilot,characterId).first<any>();
  return json({battle:row?present(row):null});
 }catch(e){return json({error:e instanceof Error?e.message:'Unable to fetch battle.'},(e as any)?.status||503);}
}
export async function POST(request:Request){
 if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required.'},415);
 let body:z.infer<typeof requestSchema>;
 try{const raw=await request.text();if(raw.length>4096)return json({error:'Command too large.'},413);
  body=requestSchema.parse(JSON.parse(raw));
 }catch{return json({error:'Invalid battle command.'},400);}
 try{
  const {userId,serverId,server,save,db,pilot,characterId}=await context(request,body.serverId),now=new Date().toISOString();
  if(body.action==='start'){
   if(body.pilot!==pilot)return json({error:'Character selection changed. Reload the game.'},409);
   if(body.source!=='wastelands'&&(body.region||body.locationId||body.dungeonPath||body.secretBranchId))return json({error:'Region and location are only valid for a Wastelands encounter.'},400);
   if((body.source==='agency-rival')!==Boolean(body.aiSlot!==undefined))return json({error:'Select a valid agency rival.'},400);
   const active=await db.prepare("SELECT id,state,version,claimed_at FROM turn_battles WHERE user_id=? AND server_id=? AND pilot=? AND json_extract(state,'$.characterId')=? AND (status='active' OR (status='finished' AND claimed_at IS NULL AND json_extract(state,'$.outcome')='victory')) ORDER BY updated_at DESC LIMIT 1").bind(userId,serverId,pilot,characterId).first<any>();
   if(active)return json({battle:present(active),resumed:true});
   const builds=JSON.parse(save.payload),build=builds[body.pilot];
   if(!build?.inventoryV2)return json({error:'Initialize this character’s equipment first.'},409);
   let encounter:ReturnType<typeof rollWastelandEncounter>=null;
   let site:{id:string;name:string;region:string;kind:string;minimum_level:number;reset_mode:string}|null=null;
   let siteStage=0;
   let dungeonPath:'perimeter'|'conduit'|null=null;
   let secretBoss:{id:string;name:string}|null=null;
   let siteCycle:string|null=null;
   if(body.source==='wastelands'){
    if(!body.region)return json({error:'Select a Wastelands region.'},400);
    const region=wastelandRegionFor(body.region);
    if(!region||(build.progression?.level||1)<region.level)return json({error:'Your character cannot enter this region.'},403);
    if(body.locationId){
     site=await db.prepare(`SELECT l.id,l.name,l.region,l.kind,l.minimum_level,l.reset_mode FROM wasteland_locations l
      WHERE l.id=? AND l.server_id=? AND l.region=? AND l.kind IN ('raider-camp','dungeon') AND l.visibility='published'`)
      .bind(body.locationId,serverId,body.region).first<{id:string;name:string;region:string;kind:string;minimum_level:number;reset_mode:string}>();
     if(!site||site.minimum_level>(build.progression?.level||1))return json({error:'This location is not available to your character.'},403);
     const discovered=await db.prepare(`SELECT 1 AS found FROM wasteland_player_discoveries
      WHERE user_id=? AND server_id=? AND location_id=?`).bind(userId,serverId,site.id).first<{found:number}>();
     if(!discovered){
      const linked=await db.prepare(`WITH RECURSIVE accessible(id) AS (
       SELECT location_id FROM wasteland_player_discoveries WHERE user_id=? AND server_id=?
       UNION
       SELECT k.target_location_id FROM accessible a
        JOIN wasteland_dungeon_links k ON k.source_location_id=a.id AND k.server_id=? AND k.enabled=1
        JOIN wasteland_dungeon_link_outcomes o ON o.link_id=k.id AND o.server_id=k.server_id
        JOIN wasteland_locations s ON s.id=k.source_location_id AND s.server_id=k.server_id AND s.visibility='published'
        JOIN wasteland_locations t ON t.id=k.target_location_id AND t.server_id=k.server_id AND t.visibility='published'
       WHERE o.user_id=? AND o.character_id=? AND o.revealed=1
        AND o.cycle=CASE s.reset_mode
         WHEN 'daily' THEN ? WHEN 'weekly' THEN ? WHEN 'manual' THEN COALESCE(
          (SELECT e.event_key FROM wasteland_world_events e WHERE e.server_id=s.server_id AND e.location_id=s.id
           AND e.event_type='manual_reset' ORDER BY e.occurred_at DESC,e.event_key DESC LIMIT 1),'initial')
         ELSE 'initial' END)
       SELECT 1 AS found FROM accessible WHERE id=? LIMIT 1`)
       .bind(userId,serverId,serverId,userId,characterId,
        campResetWindow('daily',Date.parse(now)).cycle,campResetWindow('weekly',Date.parse(now)).cycle,site.id).first<{found:number}>();
      if(!linked)return json({error:'This location is not available to your character.'},403);
     }
     siteCycle=campResetWindow(site.reset_mode,Date.parse(now)).cycle;
     if(site.reset_mode==='manual'){
      const reset=await db.prepare(`SELECT event_key AS cycle FROM wasteland_world_events
       WHERE server_id=? AND location_id=? AND event_type='manual_reset'
       ORDER BY occurred_at DESC,event_key DESC LIMIT 1`).bind(serverId,site.id).first<{cycle:string}>();
      siteCycle=reset?.cycle||'initial';
     }
     if(body.secretBranchId){
      if(site.kind!=='dungeon'||body.dungeonPath)return json({error:'Choose an unlocked secret dungeon branch.'},400);
      secretBoss=await db.prepare(`SELECT b.id,b.name FROM wasteland_secret_branches b
       JOIN wasteland_secret_outcomes o ON o.branch_id=b.id AND o.server_id=b.server_id
       WHERE b.id=? AND b.server_id=? AND b.parent_location_id=? AND b.kind='boss' AND b.enabled=1
        AND o.user_id=? AND o.character_id=? AND o.cycle=? AND o.revealed=1
        AND (b.access_requirement='none' OR EXISTS(SELECT 1 FROM wasteland_dungeon_objectives q
         WHERE q.server_id=b.server_id AND q.location_id=b.parent_location_id AND q.user_id=?
          AND q.character_id=? AND q.cycle=? AND q.objective=b.access_requirement))
        AND NOT EXISTS(SELECT 1 FROM turn_battles t WHERE t.user_id=? AND t.server_id=? AND t.status='finished'
         AND t.claimed_at IS NOT NULL AND json_extract(t.state,'$.outcome')='victory'
         AND json_extract(t.state,'$.secretBranchId')=b.id AND json_extract(t.state,'$.characterId')=?
         AND COALESCE(json_extract(t.state,'$.dungeonCycle'),'initial')=?)`)
       .bind(body.secretBranchId,serverId,site.id,userId,characterId,siteCycle||'initial',
        userId,characterId,siteCycle||'initial',userId,serverId,characterId,siteCycle||'initial')
       .first<{id:string;name:string}>();
      if(!secretBoss)return json({error:'This secret branch is unavailable or already cleared.'},403);
     }
     if(!secretBoss){
     const stageField=site.kind==='dungeon'?'dungeonStage':'campStage',cycleField=site.kind==='dungeon'?'dungeonCycle':'campCycle';
     const progress=await db.prepare(`SELECT COALESCE(MAX(CAST(json_extract(state,'$.${stageField}') AS INTEGER)),0) AS stageCleared
      FROM turn_battles WHERE user_id=? AND server_id=? AND status='finished' AND claimed_at IS NOT NULL
       AND json_extract(state,'$.characterId')=? AND json_extract(state,'$.locationId')=?
       AND json_extract(state,'$.outcome')='victory'
       AND (? IS NULL OR COALESCE(json_extract(state,'$.${cycleField}'),'initial')=?)`).bind(userId,serverId,characterId,site.id,siteCycle,siteCycle).first<{stageCleared:number}>();
     if((progress?.stageCleared||0)>=2)return json({error:'This location has already been cleared by this character.'},409);
     siteStage=(progress?.stageCleared||0)+1;
     if(site.kind==='dungeon'){
      if(siteStage===1)dungeonPath=body.dungeonPath||'perimeter';
      else{
       if(body.dungeonPath)return json({error:'The guardian follows the route chosen in the first room.'},400);
       const previous=await db.prepare(`SELECT json_extract(state,'$.dungeonPath') AS path FROM turn_battles
        WHERE user_id=? AND server_id=? AND status='finished' AND claimed_at IS NOT NULL
        AND json_extract(state,'$.characterId')=? AND json_extract(state,'$.locationId')=?
        AND json_extract(state,'$.outcome')='victory' AND CAST(json_extract(state,'$.dungeonStage') AS INTEGER)=1
        AND (? IS NULL OR COALESCE(json_extract(state,'$.dungeonCycle'),'initial')=?)
        ORDER BY claimed_at DESC,id DESC LIMIT 1`).bind(userId,serverId,characterId,site.id,siteCycle,siteCycle).first<{path:string|null}>();
       dungeonPath=previous?.path==='conduit'?'conduit':'perimeter';
      }
     }else if(body.dungeonPath)return json({error:'Dungeon routes are only available in dungeon rooms.'},400);
     }
    }
    else if(body.dungeonPath||body.secretBranchId)return json({error:'Choose a discovered dungeon before selecting a branch.'},400);
    encounter=rollWastelandEncounter(body.region,build.progression?.level||1,makeRandom);
    if(!encounter)return json({error:'No encounter is available in this region.'},409);
   }
   let aiOpponent:any=null;
   if(body.source==='agency-rival'){
    if(body.aiSlot===undefined||body.aiSlot<agencyRivalStartSlot||body.aiSlot>=aiPilotLimit)return json({error:'Invalid rival.'},400);
    await ensureAgencyRivals(db,server);
    const ai=await db.prepare('SELECT state FROM active_ai_pilots WHERE server_id=? AND slot=?').bind(serverId,body.aiSlot).first<{state:string}>();
    if(!ai)return json({error:'Agency rival has not appeared in this world yet. Try again shortly.'},409);
    aiOpponent=JSON.parse(ai.state)?.build;
    if(!aiOpponent?.agencyRival||!aiOpponent.inventoryV2)return json({error:'Agency rival loadout is unavailable.'},409);
   }
   const state=C.create(build,{pilot:body.pilot,tier:secretBoss||siteStage===2?'boss':dungeonPath?(dungeonPath==='conduit'?'enhanced':'regular'):encounter?.tier||body.tier,difficulty:encounter?.difficulty||body.difficulty,...(aiOpponent?{opponentBuild:aiOpponent}:{})},makeRandom);
   if(aiOpponent){
    state.mode='agency-rival';state.aiSlot=body.aiSlot;
    state.log[0].text='Agency challenge: '+state.player.name+' vs '+aiOpponent.name+'.';
   }
   if(encounter){
    state.mode='wastelands';
    state.region=encounter.region;
    state.regionName=encounter.regionName;
    if(site){state.locationId=site.id;state.locationName=site.name;
     if(secretBoss){state.secretBoss=true;state.secretBranchId=secretBoss.id;state.dungeonCycle=siteCycle;}
     else if(site.kind==='dungeon'){state.dungeonStage=siteStage;state.dungeonRooms=2;state.dungeonCycle=siteCycle;state.dungeonPath=dungeonPath;}
     else{state.campStage=siteStage;state.campStages=2;state.campCycle=siteCycle;}}
    state.enemy.name=secretBoss?secretBoss.name:site?(site.kind==='dungeon'?(siteStage===2?'Dungeon Guardian':dungeonPath==='conduit'?'Conduit Enforcer':'Perimeter Sentinel'):(siteStage===2?'Raider Commander':'Raider Patrol')):encounter.enemyName;
    state.log[0].text=site
     ?secretBoss?'Hidden chamber: '+state.player.name+' encounters '+state.enemy.name+' beneath '+site.name+'.'
      :(site.kind==='dungeon'?'Dungeon '+(dungeonPath==='conduit'?'conduit':'perimeter')+' route, room ':'Raider Camp stage ')+siteStage+'/2: '+state.player.name+' encounters '+state.enemy.name+' at '+site.name+'.'
     :'Wastelands encounter: '+state.player.name+' encounters '+encounter.enemyName+' in '+encounter.regionName+'.';
    if(site?.kind==='dungeon'&&!secretBoss){
     if(siteStage===1){
      const damage=Math.min(state.player.hp-1,Math.max(1,Math.round(state.player.maxHp*.05)));
      state.player.hp-=damage;
      state.dungeonHazard={kind:'collapsing-entry',name:'Collapsing Entry',effect:'life',amount:damage};
      state.log.splice(1,0,{turn:0,type:'hazard',text:'Collapsing Entry damages '+state.player.name+' for '+damage+' Life. The trap cannot disable a robot before combat.'});
     }else{
      const drained=Math.min(state.player.energy,Math.max(1,Math.round(state.player.maxEnergy*.10)));
      state.player.energy-=drained;
      state.dungeonHazard={kind:'energy-surge',name:'Energy Surge',effect:'energy',amount:drained};
      state.log.splice(1,0,{turn:0,type:'hazard',text:'Energy Surge drains '+drained+' Energy from '+state.player.name+' before the guardian fight.'});
     }
    }
   }
   state.characterId=characterId;
   state.saveCycle=build.progression?.cycle||'initial';
   state.startLevel=build.progression?.level||1;
   const id=crypto.randomUUID();
   const inserted=await db.prepare("INSERT INTO turn_battles(id,user_id,server_id,pilot,state,version,status,created_at,updated_at) SELECT ?,?,?,?,?,1,?,?,? WHERE EXISTS(SELECT 1 FROM player_play_context WHERE user_id=? AND server_id=? AND pilot=?) AND NOT EXISTS(SELECT 1 FROM turn_battles WHERE user_id=? AND server_id=? AND pilot=? AND json_extract(state,'$.characterId')=? AND (status='active' OR (status='finished' AND claimed_at IS NULL AND json_extract(state,'$.outcome')='victory')))").bind(id,userId,serverId,body.pilot,JSON.stringify(state),'active',now,now,userId,serverId,pilot,userId,serverId,pilot,characterId).run();
   if(!inserted.meta.changes){
    const resumed=await db.prepare("SELECT id,state,version,claimed_at FROM turn_battles WHERE user_id=? AND server_id=? AND pilot=? AND json_extract(state,'$.characterId')=? AND (status='active' OR (status='finished' AND claimed_at IS NULL AND json_extract(state,'$.outcome')='victory')) ORDER BY updated_at DESC LIMIT 1").bind(userId,serverId,pilot,characterId).first<any>();
    return resumed?json({battle:present(resumed),resumed:true}):json({error:'Encounter changed. Reload the Arena.'},409);
   }
   return json({battle:{...state,id,version:1,claimed:false}});
  }
  const row=await db.prepare('SELECT id,pilot,state,version,status,claimed_at FROM turn_battles WHERE id=? AND user_id=? AND server_id=?').bind(body.battleId,userId,serverId).first<any>();
  if(!row)return json({error:'Battle not found on this server.'},404);
  if(row.pilot!==pilot)return json({error:'This battle belongs to another character.'},409);
  if(row.version!==body.version)return json({error:'Battle changed in another tab. Reload its latest turn.'},409);
  const state=JSON.parse(row.state);
  if(state.characterId!==characterId)return json({error:'This battle belongs to a previous character. Start a new encounter.'},409);
  if(body.action==='turn'){
   if(row.status!=='active')return json({error:'This encounter has finished.'},409);
   const builds=JSON.parse(save.payload),build=builds[row.pilot];
   if(!build||build.progression?.cycle!==state.saveCycle)return json({error:'Character progression changed. Encounter cannot continue.'},409);
   const isItem=body.command==='item';
   if(isItem){const key=body.choice==='repair'?'repairKits':body.choice==='energy'?'energyCells':null;
    if(!key)return json({error:'Unknown supply.'},400);
    if(I.stackCount(build,body.choice)<1)return json({error:'No supplies left in your inventory.'},409);
   }
   C.act(state,{action:body.command,choice:body.choice},makeRandom);
   // Lock the Wastelands loot roll into the victorious battle state before
   // persistence. Repeated claim attempts can never reroll item eligibility.
   if(state.mode==='wastelands'&&state.status==='finished'&&state.outcome==='victory')
    state.equipmentDrop=['boss','uber','world'].includes(state.tier)||makeRandom()<.35;
   const steps:any[]=[];
   const actionId=isItem?crypto.randomUUID():null;
   if(actionId)state.actionId=actionId;
   steps.push(db.prepare('UPDATE turn_battles SET state=?,version=version+1,status=?,updated_at=? WHERE id=? AND user_id=? AND server_id=? AND version=? AND EXISTS(SELECT 1 FROM server_robot_saves WHERE user_id=? AND server_id=? AND revision=?) AND EXISTS(SELECT 1 FROM player_play_context WHERE user_id=? AND server_id=? AND pilot=?)').bind(JSON.stringify(state),state.status,now,row.id,userId,serverId,row.version,userId,serverId,save.revision,userId,serverId,pilot));
   if(state.mode==='agency-rival'&&state.status==='finished'&&Number.isInteger(state.aiSlot)&&state.aiSlot>=agencyRivalStartSlot&&state.aiSlot<aiPilotLimit){
    const agencyOutcome=state.outcome==='victory'?'loss':state.outcome==='defeat'?'win':state.outcome==='draw'?'draw':'escape';
    steps.push(db.prepare(`INSERT INTO agency_challenge_results(battle_id,server_id,ai_slot,player_character_id,agency_outcome,completed_at)
      SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM turn_battles WHERE id=? AND user_id=? AND server_id=?
        AND version=? AND status='finished' AND json_extract(state,'$.mode')='agency-rival'
        AND json_extract(state,'$.aiSlot')=? AND json_extract(state,'$.characterId')=?
        AND json_extract(state,'$.outcome')=?)
      ON CONFLICT(battle_id) DO NOTHING`).bind(row.id,serverId,state.aiSlot,characterId,agencyOutcome,now,
      row.id,userId,serverId,row.version+1,state.aiSlot,characterId,state.outcome));
   }
   if(isItem){I.setStackCount(build,body.choice,I.stackCount(build,body.choice)-1);
    steps.push(db.prepare("UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND server_id=? AND revision=? AND EXISTS(SELECT 1 FROM turn_battles WHERE id=? AND version=? AND json_extract(state,'$.actionId')=?)").bind(JSON.stringify(builds),now,userId,serverId,save.revision,row.id,row.version+1,actionId));
   }
   const results=await db.batch(steps);
   if(results.some((x:any)=>!x.meta.changes))return json({error:'Battle or supplies changed. Reload the encounter.'},409);
   return json({battle:{...state,id:row.id,version:row.version+1,claimed:false}});
  }
  if(row.status!=='finished'||state.outcome!=='victory'||row.claimed_at)return json({error:'Only an unclaimed victory awards equipment and experience.'},409);
  const builds=JSON.parse(save.payload),build=builds[row.pilot];
  if(!build||build.progression?.cycle!==state.saveCycle)return json({error:'This character has already rebirthed. Rewards cannot be claimed.'},409);
  const tier=state.tier;
  const dropsItem=state.mode==='agency-rival'?false:state.mode!=='wastelands'||['boss','uber','world'].includes(tier)||state.equipmentDrop===true;
  if(dropsItem&&build.inventoryV2.items.length>=I.backpackCapacity)return json({error:'Backpack is full. Free one slot before claiming.'},409);
  const reward=applyServerRate(I.progression.matchRewards({winner:0,mode:'hunt',enemyTier:tier,pilot:row.pilot,difficulty:state.difficulty,progressionSnapshot:{level:state.startLevel,rebirth:build.progression.rebirth||0,cycle:state.saveCycle}}),server.rateMultiplier);
  const gained=I.progression.addExperience(build,reward.xp);
  build.inventoryV2.silver=(build.inventoryV2.silver||0)+reward.credits;
  const slots=Object.keys(I.slots),slot=slots[Math.floor(makeRandom()*slots.length)],rarity=I.progression.rollRarity(tier,makeRandom),model=Math.floor(makeRandom()*3);
  const itemLevel=state.startLevel===I.progression.rules.levelCap?I.progression.rules.levelCap:Math.max(1,Math.min(I.progression.rules.levelCap,state.startLevel+Math.floor(makeRandom()*15)-7));
  let item=dropsItem?I.makeItem({id:crypto.randomUUID(),slot,model,rarity,origin:'found',itemLevel},makeRandom):null;
  if(item)build.inventoryV2.items.push(item);
  const token=crypto.randomUUID();
  const secretConfig=state.dungeonStage===1&&state.locationId
   ?await db.prepare(`SELECT id,name,chance_basis_points AS chance FROM wasteland_secret_branches
      WHERE server_id=? AND parent_location_id=? AND kind='boss' AND room=1
      AND unlock_rule='room_one_clear' AND enabled=1 AND chance_basis_points BETWEEN 1 AND 9999`)
      .bind(serverId,state.locationId).first<{id:string;name:string;chance:number}>():null;
  const secretRevealed=Boolean(secretConfig&&Math.floor(makeRandom()*10000)<secretConfig.chance);
  const secretCycle=state.dungeonCycle||'initial';
  const objectiveEarned=state.dungeonStage===1&&state.dungeonPath==='conduit'?'conduit_clue':
   state.dungeonStage===2?'guardian_key':null;
  const dungeonLink=state.dungeonStage===2&&state.locationId
   ?await db.prepare(`SELECT k.id,k.chance_basis_points AS chance,t.name AS targetName
      FROM wasteland_dungeon_links k JOIN wasteland_locations t ON t.id=k.target_location_id AND t.server_id=k.server_id
      WHERE k.server_id=? AND k.source_location_id=? AND k.enabled=1 AND k.chance_basis_points BETWEEN 1 AND 9999
       AND t.kind='dungeon' AND t.visibility='published'`).bind(serverId,state.locationId)
     .first<{id:string;chance:number;targetName:string}>():null;
  const linkRevealed=Boolean(dungeonLink&&Math.floor(makeRandom()*10000)<dungeonLink.chance);
  const cacheConfig=state.dungeonStage===1&&state.locationId
   ?await db.prepare(`SELECT id,chance_basis_points AS chance,scrap_amount AS scrapAmount,grant_equipment AS grantEquipment
      FROM wasteland_secret_caches WHERE server_id=? AND location_id=? AND enabled=1
       AND chance_basis_points BETWEEN 1 AND 9999 AND scrap_amount BETWEEN 1 AND 1000000000`)
     .bind(serverId,state.locationId).first<{id:string;chance:number;scrapAmount:number;grantEquipment:number}>():null;
  const cacheRoll=Boolean(cacheConfig&&Math.floor(makeRandom()*10000)<cacheConfig.chance);
  const bank=builds.find(Boolean)?.inventoryV2,currentScrap=I.stackCount(bank,'scrap');
  const cacheAwarded=cacheRoll&&bank&&Number.isSafeInteger(currentScrap)&&currentScrap>=0
   &&currentScrap+cacheConfig!.scrapAmount<=1000000000?cacheConfig!.scrapAmount:0;
  if(cacheAwarded)I.setStackCount(bank,'scrap',currentScrap+cacheAwarded);
  // The unique cache item takes the last free slot ahead of an ordinary drop.
  if(cacheRoll&&cacheConfig?.grantEquipment===1&&item&&build.inventoryV2.items.length>=I.backpackCapacity){
   build.inventoryV2.items.pop();item=null;
  }
  const cacheItem=cacheRoll&&cacheConfig?.grantEquipment===1&&build.inventoryV2.items.length<I.backpackCapacity
   ?I.makeItem({id:crypto.randomUUID(),slot:slots[Math.floor(makeRandom()*slots.length)],model:Math.floor(makeRandom()*3),
     rarity:I.progression.rollRarity(tier,makeRandom),origin:'found',itemLevel},makeRandom):null;
  if(cacheItem)build.inventoryV2.items.push(cacheItem);
  const firstClear=state.locationId&&(state.campStage===2||state.dungeonStage===2);
  const firstClearKind=state.campStage===2?'camp':'dungeon';
  const firstClearEvent=firstClear?db.prepare(`INSERT INTO wasteland_world_events(event_key,server_id,location_id,event_type,title,body,occurred_at)
    SELECT ?,?,l.id,'first_clear',?,?,? FROM wasteland_locations l
    WHERE l.id=? AND l.server_id=? AND l.kind=? AND l.reveal_mode!='secret'
      AND EXISTS(SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)
    ON CONFLICT(event_key) DO NOTHING`).bind('first-clear:'+state.locationId,serverId,
    'FIRST '+(firstClearKind==='camp'?'CAMP':'DUNGEON')+' CLEAR',
    build.name+' claimed the first '+(firstClearKind==='camp'?'Raider Camp':'dungeon')+' clear on this world.',
    now,state.locationId,serverId,firstClearKind==='camp'?'raider-camp':'dungeon',row.id,token):null;
  const results=await db.batch([
   db.prepare('INSERT INTO reward_claims(match_id,user_id,server_id,pilot,token,xp,credits,created_at) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM server_robot_saves WHERE user_id=? AND server_id=? AND revision=?) AND EXISTS(SELECT 1 FROM player_play_context WHERE user_id=? AND server_id=? AND pilot=?) AND EXISTS(SELECT 1 FROM turn_battles WHERE id=? AND version=? AND status=? AND claimed_at IS NULL) ON CONFLICT(match_id) DO NOTHING').bind(row.id,userId,serverId,row.pilot,token,reward.xp,reward.credits,now,userId,serverId,save.revision,userId,serverId,pilot,row.id,row.version,'finished'),
   db.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND server_id=? AND revision=? AND EXISTS(SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)').bind(JSON.stringify(builds),now,userId,serverId,save.revision,row.id,token),
   db.prepare('UPDATE turn_battles SET claimed_at=?,version=version+1,updated_at=? WHERE id=? AND user_id=? AND server_id=? AND version=? AND claimed_at IS NULL AND EXISTS(SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)').bind(now,now,row.id,userId,serverId,row.version,row.id,token),
   ...(item?[db.prepare(`INSERT INTO player_activity(id,user_id,category,title,detail,amount,server_id,pilot,occurred_at)
    SELECT ?,?,'loot','Equipment found',?,NULL,?,?,? WHERE EXISTS(SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)
    ON CONFLICT(id) DO NOTHING`).bind('loot:'+row.id+':'+characterId,userId,item.name+' · Level '+item.itemLevel+' '+I.rarities[item.rarity].name,serverId,row.pilot,now,row.id,token)]:[]),
   ...(firstClearEvent?[firstClearEvent]:[])
   ,...(secretConfig?[db.prepare(`INSERT INTO wasteland_secret_outcomes(branch_id,server_id,user_id,character_id,cycle,revealed,rolled_at)
    SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)
    ON CONFLICT(branch_id,server_id,character_id,cycle) DO NOTHING`)
    .bind(secretConfig.id,serverId,userId,characterId,secretCycle,secretRevealed?1:0,now,row.id,token)]:[])
   ,...(objectiveEarned?[db.prepare(`INSERT INTO wasteland_dungeon_objectives(server_id,location_id,user_id,character_id,cycle,objective,earned_at)
    SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)
    ON CONFLICT(server_id,location_id,character_id,cycle,objective) DO NOTHING`)
    .bind(serverId,state.locationId,userId,characterId,secretCycle,objectiveEarned,now,row.id,token)]:[])
   ,...(dungeonLink?[db.prepare(`INSERT INTO wasteland_dungeon_link_outcomes(link_id,server_id,user_id,character_id,cycle,revealed,rolled_at)
    SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)
    ON CONFLICT(link_id,server_id,character_id,cycle) DO NOTHING`)
    .bind(dungeonLink.id,serverId,userId,characterId,secretCycle,linkRevealed?1:0,now,row.id,token)]:[])
   ,...(cacheConfig?[db.prepare(`INSERT INTO wasteland_secret_cache_outcomes(cache_id,server_id,user_id,character_id,cycle,revealed,scrap_awarded,equipment_item_id,equipment_name,rolled_at)
    SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)
    ON CONFLICT(cache_id,server_id,character_id,cycle) DO NOTHING`)
    .bind(cacheConfig.id,serverId,userId,characterId,secretCycle,cacheAwarded||cacheItem?1:0,cacheAwarded,
     cacheItem?.id||null,cacheItem?.name||null,now,row.id,token)]:[])
   ,...(cacheAwarded?[db.prepare(`INSERT INTO player_activity(id,user_id,category,title,detail,amount,server_id,pilot,occurred_at)
    SELECT ?,?,'loot','Secret Scrap cache',?,?,?, ?,? WHERE EXISTS(SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)
    ON CONFLICT(id) DO NOTHING`).bind('cache:'+row.id+':'+characterId,userId,
     'Recovered '+cacheAwarded+' Scrap from a hidden dungeon cache.',cacheAwarded,serverId,row.pilot,now,row.id,token)]:[])
   ,...(cacheItem?[db.prepare(`INSERT INTO player_activity(id,user_id,category,title,detail,amount,server_id,pilot,occurred_at)
    SELECT ?,?,'loot','Secret cache equipment',?,NULL,?,?,? WHERE EXISTS(SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)
    ON CONFLICT(id) DO NOTHING`).bind('cache-item:'+row.id+':'+characterId,userId,
     cacheItem.name+' · Level '+cacheItem.itemLevel+' '+I.rarities[cacheItem.rarity].name,serverId,row.pilot,now,row.id,token)]:[])
  ]);
  if(results.slice(0,3).some((x:any)=>!x.meta.changes))return json({error:'Reward was already claimed or the save changed. Reload the battle.'},409);
  return json({battle:{...state,id:row.id,version:row.version+1,claimed:true},reward:{xp:reward.xp,credits:reward.credits,levelsGained:gained,item:item?{name:item.name,itemLevel:item.itemLevel,rarity:I.rarities[item.rarity].name,hiddenTrait:item.hiddenTrait||null}:null},
   secretBranch:secretRevealed?{id:secretConfig!.id,name:secretConfig!.name}:null,
   objectiveEarned,
   linkedDungeon:linkRevealed?{name:dungeonLink!.targetName}:null,
   secretCache:cacheAwarded||cacheItem?{scrap:cacheAwarded,equipment:cacheItem?{
    name:cacheItem.name,itemLevel:cacheItem.itemLevel,rarity:I.rarities[cacheItem.rarity].name}:null}:null});
 }catch(e){return json({error:e instanceof Error?e.message:'Unable to process this turn.'},(e as any)?.status||400);}
}
