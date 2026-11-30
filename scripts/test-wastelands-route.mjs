import assert from 'node:assert/strict';
import {readFile,readdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';
import '../public/game/items-engine.js';

const temp=await mkdtemp(path.join(os.tmpdir(),'ironclad-wastelands-route-'));
let sql;
try{
 const compile=async(name,source)=>writeFile(path.join(temp,name),ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
 await compile('wastelands.mjs',await readFile('lib/wastelands.ts','utf8'));
 await writeFile(path.join(temp,'server-saves.mjs'),`export async function getSelectedServerSave(userId){const db=globalThis.__ironcladTestEnv.DB;const account=await db.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').bind(userId).first();const serverId=account?.server_id??null;return{serverId,save:serverId?await db.prepare('SELECT payload,revision FROM server_robot_saves WHERE user_id=? AND server_id=?').bind(userId,serverId).first():null};}`);
 await writeFile(path.join(temp,'play-context.mjs'),`export async function getPlayContext(userId,serverId){return globalThis.__ironcladTestEnv.DB.prepare('SELECT pilot FROM player_play_context WHERE user_id=? AND server_id=?').bind(userId,serverId).first();}`);
 await writeFile(path.join(temp,'servers.mjs'),`export async function getPlayableServer(id){return ['vanguard','forge'].includes(id)?{id}:null;}`);
 await writeFile(path.join(temp,'turn-battle.mjs'),`export async function POST(){return Response.json({battle:{id:'trusted-ambush-id'}});}`);
 const source=(await readFile('app/api/wastelands/route.ts','utf8'))
  .replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;')
  .replace("'../../../lib/server-saves'","'./server-saves.mjs'")
  .replace("'../../../lib/play-context'","'./play-context.mjs'")
  .replace("'../../../lib/servers'","'./servers.mjs'")
  .replace("'../turn-battle/route'","'./turn-battle.mjs'")
  .replace("'../../../lib/wastelands'","'./wastelands.mjs'")
  .replace("import '../../../public/game/items-engine.js';",'');
 await compile('route.mjs',source);
 sql=new DatabaseSync(path.join(temp,'wastelands.sqlite'));
 for(const file of (await readdir('drizzle')).filter(file=>/^\d{4}_.*\.sql$/.test(file)).sort())sql.exec(await readFile(path.join('drizzle',file),'utf8'));
 const db={
  prepare(query){return{query,values:[],async all(){return{results:sql.prepare(query).all()};},bind(...values){return{query,values,
   async first(){return sql.prepare(query).get(...values)??null;},
   async all(){return{results:sql.prepare(query).all(...values)};},
   async run(){return{meta:{changes:Number(sql.prepare(query).run(...values).changes)}};}};}};},
  async batch(statements){sql.exec('BEGIN');try{const results=statements.map(s=>({meta:{changes:Number(sql.prepare(s.query).run(...s.values).changes)}}));sql.exec('COMMIT');return results;}catch(error){sql.exec('ROLLBACK');throw error;}}
 };
 globalThis.__ironcladTestEnv={DB:db};
 const {GET,POST}=await import(pathToFileURL(path.join(temp,'route.mjs')));
 const now=new Date().toISOString();
 for(const user of ['scout-a','scout-b']){
  sql.prepare('INSERT INTO player_accounts(user_id,callsign,server_id,created_at) VALUES(?,?,?,?)').run(user,user.toUpperCase(),'vanguard',now);
  sql.prepare('INSERT INTO server_robot_saves(user_id,server_id,payload,revision,updated_at) VALUES(?,?,?,?,?)').run(user,'vanguard',JSON.stringify([{publicCharacterId:crypto.randomUUID(),name:user,progression:{level:1}}]),1,now);
  sql.prepare('INSERT INTO player_play_context(user_id,server_id,pilot,destination,updated_at) VALUES(?,?,?,?,?)').run(user,'vanguard',0,'wastelands',now);
 }
 sql.prepare('INSERT INTO wasteland_locations(id,server_id,name,region,kind,description,minimum_level,discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run('site-one','vanguard','Old Relay','outskirts','hidden-facility','A derelict relay.',1,10000,'published','global','never',now,now,'owner');
 const request=(user,method,body,serverId='vanguard')=>new Request('https://arena.example/api/wastelands?serverId='+serverId,{method,headers:{'oai-authenticated-user-id':user,...(method==='POST'?{Origin:'https://arena.example','Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify({...body,serverId})}:{})});
 const post=async(user,body,serverId)=>{const response=await POST(request(user,'POST',body,serverId));return{status:response.status,data:await response.json()};};
 const get=async(user,serverId)=>{const response=await GET(request(user,'GET',null,serverId));return{status:response.status,data:await response.json()};};
 sql.prepare('INSERT INTO player_accounts(user_id,callsign,server_id,created_at) VALUES(?,?,?,?)').run('scout-c','SCOUT-C','forge',now);
 sql.prepare('INSERT INTO server_robot_saves(user_id,server_id,payload,revision,updated_at) VALUES(?,?,?,?,?)').run('scout-c','forge',JSON.stringify([{publicCharacterId:crypto.randomUUID(),name:'scout-c',progression:{level:1}}]),1,now);
 sql.prepare('INSERT INTO player_play_context(user_id,server_id,pilot,destination,updated_at) VALUES(?,?,?,?,?)').run('scout-c','forge',0,'wastelands',now);
 assert.equal((await get('scout-c','forge')).status,200);
 const core=sql.prepare("SELECT id,kind,visibility,reset_mode FROM wasteland_locations WHERE server_id='forge' ORDER BY kind").all();
 assert.deepEqual(core.map(location=>[location.kind,location.visibility,location.reset_mode]),[['dungeon','published','weekly'],['raider-camp','published','daily']]);
 assert.ok(core.every(location=>/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(location.id)));
 assert.equal((await get('scout-c','forge')).status,200);
 assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_locations WHERE server_id='forge'").get().count,2,'Repeat visits do not duplicate core sites.');
 const firstCore=await post('scout-c',{action:'explore',region:'outskirts'},'forge');
 assert.equal(firstCore.status,200);
 assert.equal(firstCore.data.outcome,'discovered','The starter route has a guaranteed first discovery.');
 assert.equal((await get('scout-c','forge')).data.discoveries.length,1,'The discovered site survives reload.');
 assert.equal((await post('scout-c',{action:'explore',region:'outskirts'},'forge')).status,429,'The scan cooldown prevents rerolls.');
 sql.prepare("UPDATE wasteland_locations SET visibility='disabled' WHERE id=?").run(core[0].id);
 assert.equal((await get('scout-c','forge')).status,200);
 assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_locations WHERE server_id='forge'").get().count,2,'Admin-disabled core sites stay disabled.');
 assert.equal((await get('')).status,401,'Guests cannot read private expedition records.');
 assert.equal((await post('',{action:'explore',region:'outskirts'})).status,401,'Guests cannot record discoveries.');
 assert.equal((await get('scout-a')).data.discoveries.length,0);
 assert.equal((await post('scout-a',{action:'explore',region:'scrapyard'})).status,403,'Region gate must use saved level.');
 assert.equal((await post('scout-a',{action:'explore',region:'outskirts'},'forge')).status,409,'Stale server tab cannot explore another world.');
 const first=await post('scout-a',{action:'explore',region:'outskirts'});
 assert.equal(first.status,200,JSON.stringify(first.data));
 assert.equal(first.data.first,true);
 assert.equal(first.data.location.name,'Old Relay');
 assert.equal((await get('scout-a')).data.scanLog.length,1,'A discovery is retained in the selected character’s scan log.');
 assert.equal((await post('scout-a',{action:'explore',region:'outskirts'})).status,429,'Cooldown prevents immediate reroll.');
 assert.equal((await get('scout-a')).data.scanLog.length,1,'A rejected cooldown retry cannot add another report.');
 const originalCrypto=globalThis.crypto;
 const readySave=sql.prepare('SELECT payload FROM server_robot_saves WHERE user_id=? AND server_id=?').get('scout-a','vanguard');
 const readyBuilds=JSON.parse(readySave.payload);
 readyBuilds[0].inventoryV2={materials:{scrap:0}};
 sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(readyBuilds),'scout-a','vanguard');
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{randomUUID:()=>originalCrypto.randomUUID(),getRandomValues:array=>{array[0]=858993459;return array;}}});
 sql.prepare('UPDATE wasteland_exploration_cooldowns SET explored_at_ms=0 WHERE user_id=? AND server_id=?').run('scout-a','vanguard');
 const quiet=await post('scout-a',{action:'explore',region:'outskirts'});
 assert.equal(quiet.status,200);
 assert.equal(quiet.data.outcome,'scavenged');
 assert.ok(quiet.data.report?.title&&quiet.data.report?.message,'A non-discovery scan returns a regional field report.');
 assert.equal(quiet.data.location,undefined,'A field report cannot reveal an unpublished location.');
 assert.deepEqual(quiet.data.reward,{scrap:1},'Only one server-selected Scrap is awarded.');
 assert.equal(JSON.parse(sql.prepare('SELECT payload FROM server_robot_saves WHERE user_id=? AND server_id=?').get('scout-a','vanguard').payload)[0].inventoryV2.materials.scrap,1);
 assert.equal((await post('scout-a',{action:'explore',region:'outskirts'})).status,429,'A duplicate scan cannot repeat its salvage award.');
 sql.prepare('UPDATE wasteland_exploration_cooldowns SET explored_at_ms=0 WHERE user_id=? AND server_id=?').run('scout-a','vanguard');
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{randomUUID:()=>originalCrypto.randomUUID(),getRandomValues:array=>{array[0]=0;return array;}}});
 const ambush=await post('scout-a',{action:'explore',region:'outskirts'});
 assert.equal(ambush.data.outcome,'ambush','An ambush starts a server-owned combat encounter.');
 assert.equal(ambush.data.battleId,'trusted-ambush-id');
 assert.equal(ambush.data.reward,undefined,'Ambush scans never grant XP, money or loot before combat is claimed.');
 assert.equal((await post('scout-a',{action:'explore',region:'outskirts'})).status,429,'A duplicate scan cannot create another ambush.');
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:originalCrypto});
 const reports=(await get('scout-a')).data.scanLog;
 assert.equal(reports.length,3,'Scavenge and ambush outcomes survive a fresh GET.');
 assert.equal(reports[0].kind,'ambush');
 assert.equal(reports[1].kind,'scavenge');
 assert.equal((await get('scout-a')).data.discoveries.length,1);
 assert.equal((await get('scout-a')).data.discoveries[0].visibility,'published');
 assert.equal((await get('scout-a')).data.discoveries[0].minimumLevel,1);
 assert.equal((await get('scout-b')).data.discoveries.length,0,'Another player cannot see private discoveries.');
 assert.equal((await get('scout-b')).data.scanLog.length,0,'Another account cannot read private scan history.');
 assert.equal((await get('scout-a','forge')).status,409);
 const second=await post('scout-b',{action:'explore',region:'outskirts'});
 assert.equal(second.status,200);
 assert.equal(second.data.first,false);
 assert.equal((await get('scout-b')).data.scanLog.length,1,'A second player’s scan history stays separate.');
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_discoveries WHERE server_id='vanguard'").get().count,1);
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_world_events WHERE server_id='vanguard'").get().count,1);
 const characterA=JSON.parse(sql.prepare('SELECT payload FROM server_robot_saves WHERE user_id=? AND server_id=?').get('scout-a','vanguard').payload)[0];
 sql.prepare('INSERT INTO wasteland_locations(id,server_id,name,region,kind,description,minimum_level,discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run('camp-record','vanguard','Old Raider Camp','outskirts','raider-camp','A discovered camp.',1,10000,'published','global','never',now,now,'owner');
 sql.prepare('INSERT INTO wasteland_player_discoveries(user_id,server_id,location_id,character_id,discovered_at) VALUES(?,?,?,?,?)')
  .run('scout-a','vanguard','camp-record',characterA.publicCharacterId,now);
 const recordBattle=(id,characterId,outcome,claimedAt,world='vanguard',campStage=null,campCycle=null,locationId='camp-record',dungeonStage=null,dungeonCycle=null)=>sql.prepare('INSERT INTO turn_battles(id,user_id,server_id,pilot,state,version,status,claimed_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
  .run(id,'scout-a',world,0,JSON.stringify({locationId,characterId,outcome,campStage,campCycle,dungeonStage,dungeonCycle}),2,'finished',claimedAt,now,now);
 recordBattle('claimed-camp',characterA.publicCharacterId,'victory',now,'vanguard',1);
 recordBattle('unclaimed-camp',characterA.publicCharacterId,'victory',null);
 recordBattle('unclaimed-commander',characterA.publicCharacterId,'victory',null,'vanguard',2);
 recordBattle('lost-camp',characterA.publicCharacterId,'defeat',now);
 recordBattle('other-world-camp',characterA.publicCharacterId,'victory',now,'forge');
 recordBattle('other-character-camp',crypto.randomUUID(),'victory',now);
 const campRecord=(await get('scout-a')).data.discoveries.find(location=>location.id==='camp-record');
 assert.equal(campRecord.patrolsCleared,1,'Only the selected character’s claimed victories count.');
 assert.equal(campRecord.campStageCleared,1,'Claimed patrol unlocks the commander stage.');
 assert.equal(campRecord.firstCampClearAt,null,'An unclaimed commander win is not a first clear.');
 assert.equal(campRecord.lastPatrolAt,now);
 const firstCampClear=new Date(Date.now()+1000).toISOString();
 recordBattle('claimed-commander',characterA.publicCharacterId,'victory',firstCampClear,'vanguard',2);
 assert.equal((await get('scout-a')).data.discoveries.find(location=>location.id==='camp-record').campStageCleared,2,'Claimed commander victory secures the camp.');
 assert.equal((await get('scout-a')).data.discoveries.find(location=>location.id==='camp-record').firstCampClearAt,firstCampClear,'First camp clear is recorded separately from first discovery.');
 sql.prepare("UPDATE wasteland_locations SET reset_mode='daily' WHERE id='camp-record'").run();
 const {campResetWindow}=await import(pathToFileURL(path.join(temp,'wastelands.mjs')));
 const cycle=campResetWindow('daily',Date.now());
 assert.equal((await get('scout-a')).data.discoveries.find(location=>location.id==='camp-record').campStageCleared,0,'Historic one-time clears do not secure a new daily window.');
 assert.equal((await get('scout-a')).data.discoveries.find(location=>location.id==='camp-record').firstCampClearAt,firstCampClear,'A replay window does not erase the first clear.');
 recordBattle('daily-patrol',characterA.publicCharacterId,'victory',now,'vanguard',1,cycle.cycle);
 const dailyRecord=(await get('scout-a')).data.discoveries.find(location=>location.id==='camp-record');
 assert.equal(dailyRecord.campStageCleared,1);
 assert.equal(dailyRecord.nextCampResetAt,cycle.nextResetAt);
 sql.prepare("UPDATE wasteland_locations SET reset_mode='manual' WHERE id='camp-record'").run();
 assert.equal((await get('scout-a')).data.discoveries.find(location=>location.id==='camp-record').campStageCleared,2,'Historical manual clears remain secured before a staff reset.');
 const manualCycle='manual-reset:camp-record:'+crypto.randomUUID();
 sql.prepare("INSERT INTO wasteland_world_events(event_key,server_id,location_id,event_type,title,body,occurred_at) VALUES(?,?,?,'manual_reset','Manual replay reset','A new cycle opened.',?)").run(manualCycle,'vanguard','camp-record',new Date(Date.now()+2000).toISOString());
 const manualRecord=(await get('scout-a')).data.discoveries.find(location=>location.id==='camp-record');
 assert.equal(manualRecord.campStageCleared,0,'Staff reset starts a fresh manual clear cycle.');
 assert.equal(manualRecord.firstCampClearAt,firstCampClear,'Staff reset preserves the original first clear.');
 assert.equal((await get('scout-a')).data.events.some(event=>event.type==='manual_reset'),false,'Administrative reset tokens stay out of the public event feed.');
 recordBattle('manual-patrol',characterA.publicCharacterId,'victory',now,'vanguard',1,manualCycle);
 assert.equal((await get('scout-a')).data.discoveries.find(location=>location.id==='camp-record').campStageCleared,1,'Only the new manual cycle advances after reset.');
 assert.equal(campResetWindow('weekly',Date.parse('2026-11-11T12:00:00Z')).cycle,'2026-11-09T00:00:00.000Z','Weekly replays begin Monday UTC.');
 assert.equal(campResetWindow('manual',Date.now()).cycle,null,'Manual mode remains inactive.');
 sql.prepare('INSERT INTO wasteland_locations(id,server_id,name,region,kind,description,minimum_level,discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run('dungeon-record','vanguard','Old Vault','outskirts','dungeon','A discovered dungeon.',1,10000,'published','global','weekly',now,now,'owner');
 sql.prepare('INSERT INTO wasteland_player_discoveries(user_id,server_id,location_id,character_id,discovered_at) VALUES(?,?,?,?,?)')
  .run('scout-a','vanguard','dungeon-record',characterA.publicCharacterId,now);
 const weeklyCycle=campResetWindow('weekly',Date.now());
 recordBattle('old-dungeon',characterA.publicCharacterId,'victory',now,'vanguard',null,null,'dungeon-record',2,'2026-01-05T00:00:00.000Z');
 recordBattle('new-dungeon',characterA.publicCharacterId,'victory',now,'vanguard',null,null,'dungeon-record',1,weeklyCycle.cycle);
 const dungeonRecord=(await get('scout-a')).data.discoveries.find(location=>location.id==='dungeon-record');
 assert.equal(dungeonRecord.dungeonRoomsCleared,1,'Dungeon rooms are scoped to the current weekly window.');
 assert.equal(dungeonRecord.firstDungeonClearAt,now,'Historic claimed guardian wins remain a first clear after a replay reset.');
 assert.equal(dungeonRecord.nextCampResetAt,weeklyCycle.nextResetAt);
 const hiddenBranch=crypto.randomUUID();
 sql.prepare('INSERT INTO wasteland_secret_branches(id,server_id,parent_location_id,name,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)')
  .run(hiddenBranch,'vanguard','dungeon-record','Hidden Guardian',0,'owner',now,now);
 assert.equal((await get('scout-a')).data.secretBranches.length,0,'An unconfigured branch is invisible.');
 sql.prepare('UPDATE wasteland_secret_branches SET enabled=1,chance_basis_points=10000 WHERE id=?').run(hiddenBranch);
 sql.prepare('INSERT INTO wasteland_secret_outcomes(branch_id,server_id,user_id,character_id,cycle,revealed,rolled_at) VALUES(?,?,?,?,?,?,?)')
  .run(hiddenBranch,'vanguard','scout-a',characterA.publicCharacterId,weeklyCycle.cycle,0,now);
 assert.equal((await get('scout-a')).data.secretBranches.length,0,'A failed secret roll is never disclosed.');
 sql.prepare('UPDATE wasteland_secret_outcomes SET revealed=1 WHERE branch_id=?').run(hiddenBranch);
 sql.prepare("UPDATE wasteland_secret_branches SET access_requirement='guardian_key' WHERE id=?").run(hiddenBranch);
 const visibleBranch=(await get('scout-a')).data.secretBranches;
 assert.equal(visibleBranch.length,1,'Only a successful saved roll reveals the secret boss.');
 assert.equal(visibleBranch[0].name,'Hidden Guardian');
 assert.equal(visibleBranch[0].entryReady,0,'A revealed chamber remains sealed without its configured objective.');
 sql.prepare('INSERT INTO wasteland_dungeon_objectives(server_id,location_id,user_id,character_id,cycle,objective,earned_at) VALUES(?,?,?,?,?,?,?)')
  .run('vanguard','dungeon-record','scout-a',characterA.publicCharacterId,weeklyCycle.cycle,'guardian_key',now);
 assert.equal((await get('scout-a')).data.secretBranches[0].entryReady,1,'Only the saved current-cycle key opens entry.');
 assert.equal((await get('scout-a')).data.dungeonObjectives[0].objective,'guardian_key','Dungeon objectives survive refresh.');
 sql.prepare('UPDATE wasteland_dungeon_objectives SET cycle=? WHERE location_id=?').run('2026-01-05T00:00:00.000Z','dungeon-record');
 assert.equal((await get('scout-a')).data.secretBranches[0].entryReady,0,'A previous-cycle key cannot open the current chamber.');
 assert.equal((await get('scout-a')).data.dungeonObjectives.length,0,'Previous-cycle objectives stay out of the current location card.');
 sql.prepare('UPDATE wasteland_dungeon_objectives SET cycle=? WHERE location_id=?').run(weeklyCycle.cycle,'dungeon-record');
 sql.prepare('INSERT INTO turn_battles(id,user_id,server_id,pilot,state,version,status,claimed_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
  .run('secret-clear','scout-a','vanguard',0,JSON.stringify({locationId:'dungeon-record',characterId:characterA.publicCharacterId,secretBranchId:hiddenBranch,dungeonCycle:weeklyCycle.cycle,outcome:'victory'}),2,'finished',now,now,now);
 assert.equal((await get('scout-a')).data.secretBranches[0].clearedAt,now,'Claimed boss victory marks the private branch clear.');
 const linkedTarget=crypto.randomUUID(),linkedId=crypto.randomUUID();
 sql.prepare('INSERT INTO wasteland_locations(id,server_id,name,region,kind,description,minimum_level,discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(linkedTarget,'vanguard','Linked Vault','outskirts','dungeon','A second hidden dungeon.',1,10000,'published','secret','never',now,now,'owner');
 sql.prepare('INSERT INTO wasteland_dungeon_links(id,server_id,source_location_id,target_location_id,chance_basis_points,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
  .run(linkedId,'vanguard','dungeon-record',linkedTarget,9999,1,'owner',now,now);
 sql.prepare('INSERT INTO wasteland_dungeon_link_outcomes(link_id,server_id,user_id,character_id,cycle,revealed,rolled_at) VALUES(?,?,?,?,?,?,?)')
  .run(linkedId,'vanguard','scout-a',characterA.publicCharacterId,weeklyCycle.cycle,0,now);
 assert.equal((await get('scout-a')).data.linkedDungeons.length,0,'A failed linked-dungeon roll remains hidden.');
 sql.prepare('UPDATE wasteland_dungeon_link_outcomes SET revealed=1 WHERE link_id=?').run(linkedId);
 assert.equal((await get('scout-a')).data.linkedDungeons[0].targetName,'Linked Vault','A successful current-cycle link is visible to its character.');
 const chainTarget=crypto.randomUUID(),chainId=crypto.randomUUID(),linkedBranch=crypto.randomUUID();
 sql.prepare('INSERT INTO wasteland_locations(id,server_id,name,region,kind,description,minimum_level,discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(chainTarget,'vanguard','Deep Vault','outskirts','dungeon','A third hidden dungeon.',1,10000,'published','secret','never',now,now,'owner');
 sql.prepare('INSERT INTO wasteland_dungeon_links(id,server_id,source_location_id,target_location_id,chance_basis_points,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
  .run(chainId,'vanguard',linkedTarget,chainTarget,9999,1,'owner',now,now);
 sql.prepare('INSERT INTO wasteland_dungeon_link_outcomes(link_id,server_id,user_id,character_id,cycle,revealed,rolled_at) VALUES(?,?,?,?,?,?,?)')
  .run(chainId,'vanguard','scout-a',characterA.publicCharacterId,'initial',1,now);
 sql.prepare('INSERT INTO wasteland_secret_branches(id,server_id,parent_location_id,name,chance_basis_points,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
  .run(linkedBranch,'vanguard',linkedTarget,'Vault Guardian',9999,1,'owner',now,now);
 sql.prepare('INSERT INTO wasteland_secret_outcomes(branch_id,server_id,user_id,character_id,cycle,revealed,rolled_at) VALUES(?,?,?,?,?,?,?)')
  .run(linkedBranch,'vanguard','scout-a',characterA.publicCharacterId,'initial',1,now);
 sql.prepare('INSERT INTO wasteland_dungeon_objectives(server_id,location_id,user_id,character_id,cycle,objective,earned_at) VALUES(?,?,?,?,?,?,?)')
  .run('vanguard',linkedTarget,'scout-a',characterA.publicCharacterId,'initial','guardian_key',now);
 const chained=(await get('scout-a')).data;
 assert.equal(chained.discoveries.find(location=>location.id===linkedTarget)?.linked,true,'A linked destination gets its own location card.');
 assert.equal(chained.discoveries.find(location=>location.id===chainTarget)?.linked,true,'A reachable second link gets its own location card.');
 assert.equal(chained.linkedDungeons.length,2,'Both reachable links are shown.');
 assert.equal(chained.secretBranches.find(branch=>branch.id===linkedBranch)?.entryReady,1,'A linked dungeon can show its private, unlocked secret chamber.');
 assert.equal(chained.dungeonObjectives.find(objective=>objective.locationId===linkedTarget)?.objective,'guardian_key','Linked dungeon objectives appear after refresh.');
 sql.prepare('UPDATE wasteland_dungeon_link_outcomes SET cycle=? WHERE link_id=?').run('2026-01-05T00:00:00.000Z',linkedId);
 assert.equal((await get('scout-a')).data.linkedDungeons.length,0,'A previous replay cycle cannot reveal a linked entrance.');
 assert.equal((await get('scout-a')).data.discoveries.some(location=>location.id===chainTarget),false,'A downstream link is hidden when the parent entrance expires.');
 sql.prepare('UPDATE wasteland_dungeon_link_outcomes SET cycle=? WHERE link_id=?').run(weeklyCycle.cycle,linkedId);
 const recoveredCache=crypto.randomUUID();
 sql.prepare('INSERT INTO wasteland_secret_caches(id,server_id,location_id,chance_basis_points,scrap_amount,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
  .run(recoveredCache,'vanguard','dungeon-record',9999,2,0,'owner',now,now);
 sql.prepare('INSERT INTO wasteland_secret_cache_outcomes(cache_id,server_id,user_id,character_id,cycle,revealed,scrap_awarded,rolled_at) VALUES(?,?,?,?,?,?,?,?)')
  .run(recoveredCache,'vanguard','scout-a',characterA.publicCharacterId,weeklyCycle.cycle,0,0,now);
 assert.equal((await get('scout-a')).data.secretCaches.length,0,'Failed caches remain private.');
 sql.prepare('UPDATE wasteland_secret_cache_outcomes SET revealed=1,scrap_awarded=2 WHERE cache_id=?').run(recoveredCache);
 assert.equal((await get('scout-a')).data.secretCaches[0].scrapAwarded,2,'A recovered cache remains visible after refresh even if configuration is disabled.');
 sql.prepare('UPDATE wasteland_secret_cache_outcomes SET cycle=? WHERE cache_id=?').run('2026-01-05T00:00:00.000Z',recoveredCache);
 assert.equal((await get('scout-a')).data.secretCaches.length,0,'An old replay-cycle cache does not appear in the current record.');
 sql.prepare('UPDATE wasteland_secret_cache_outcomes SET cycle=? WHERE cache_id=?').run(weeklyCycle.cycle,recoveredCache);
 const gearCache=crypto.randomUUID();
 sql.prepare('INSERT INTO wasteland_secret_caches(id,server_id,location_id,chance_basis_points,scrap_amount,grant_equipment,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
  .run(gearCache,'vanguard',linkedTarget,9999,2,1,1,'owner',now,now);
 sql.prepare('INSERT INTO wasteland_secret_cache_outcomes(cache_id,server_id,user_id,character_id,cycle,revealed,scrap_awarded,equipment_item_id,equipment_name,rolled_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
  .run(gearCache,'vanguard','scout-a',characterA.publicCharacterId,'initial',1,0,crypto.randomUUID(),'Test Cache Visor',now);
 assert.equal((await get('scout-a')).data.secretCaches.find(cache=>cache.locationId===linkedTarget)?.equipmentName,'Test Cache Visor','A gear-only cache receipt persists in a linked dungeon.');
 const oldBranch=sql.prepare('INSERT INTO wasteland_secret_outcomes(branch_id,server_id,user_id,character_id,cycle,revealed,rolled_at) VALUES(?,?,?,?,?,?,?)');
 const oldCache=sql.prepare('INSERT INTO wasteland_secret_cache_outcomes(cache_id,server_id,user_id,character_id,cycle,revealed,scrap_awarded,rolled_at) VALUES(?,?,?,?,?,?,?,?)');
 const oldObjective=sql.prepare('INSERT INTO wasteland_dungeon_objectives(server_id,location_id,user_id,character_id,cycle,objective,earned_at) VALUES(?,?,?,?,?,?,?)');
 for(let index=0;index<55;index++){
  const cycle='old-'+index,late=`2099-01-01T00:00:${String(index).padStart(2,'0')}.000Z`;
  oldBranch.run(hiddenBranch,'vanguard','scout-a',characterA.publicCharacterId,cycle,1,late);
  oldCache.run(recoveredCache,'vanguard','scout-a',characterA.publicCharacterId,cycle,1,2,late);
  oldObjective.run('vanguard','dungeon-record','scout-a',characterA.publicCharacterId,cycle,'guardian_key',late);
 }
 const currentRecords=(await get('scout-a')).data;
 assert.ok(currentRecords.secretBranches.some(branch=>branch.id===hiddenBranch),'Old secret outcomes cannot crowd the current branch out of a bounded query.');
 assert.ok(currentRecords.secretCaches.some(cache=>cache.locationId==='dungeon-record'),'Old caches cannot crowd the current reward out of a bounded query.');
 assert.ok(currentRecords.dungeonObjectives.some(objective=>objective.locationId==='dungeon-record'),'Old objectives cannot crowd the current key out of a bounded query.');
 assert.equal((await get('scout-b')).data.discoveries.some(location=>location.id==='camp-record'),false,'Other accounts cannot see camp progress.');
 assert.equal((await get('scout-b')).data.secretBranches.length,0,'Another account cannot see a secret branch.');
 assert.equal((await get('scout-b')).data.linkedDungeons.length,0,'Another account cannot see a linked entrance.');
 assert.equal((await get('scout-b')).data.discoveries.some(location=>location.id===linkedTarget||location.id===chainTarget),false,'Another account cannot see linked location cards.');
 assert.equal((await get('scout-b')).data.secretCaches.length,0,'Another account cannot see a recovered cache.');
 assert.equal((await get('scout-b')).data.dungeonObjectives.length,0,'Another account cannot see a dungeon objective.');
 const secondCharacter={publicCharacterId:crypto.randomUUID(),name:'scout-a-alt',progression:{level:1}};
 sql.prepare('UPDATE server_robot_saves SET payload=? WHERE user_id=? AND server_id=?').run(JSON.stringify([characterA,secondCharacter]),'scout-a','vanguard');
 sql.prepare('UPDATE player_play_context SET pilot=1 WHERE user_id=? AND server_id=?').run('scout-a','vanguard');
 assert.equal((await get('scout-a')).data.discoveries.find(location=>location.id==='camp-record').patrolsCleared,0,'Another character cannot inherit camp patrol progress.');
 assert.equal((await get('scout-a')).data.discoveries.find(location=>location.id==='camp-record').firstCampClearAt,null,'Another character cannot inherit a first clear.');
 assert.equal((await get('scout-a')).data.scanLog.length,0,'Another character cannot inherit scan reports.');
 assert.equal((await get('scout-a')).data.secretBranches.length,0,'Another character cannot inherit a secret branch unlock.');
 assert.equal((await get('scout-a')).data.linkedDungeons.length,0,'Another character cannot inherit a linked entrance.');
 assert.equal((await get('scout-a')).data.discoveries.some(location=>location.id===linkedTarget||location.id===chainTarget),false,'Another character cannot inherit linked location cards.');
 assert.equal((await get('scout-a')).data.secretCaches.length,0,'Another character cannot inherit a recovered cache.');
 assert.equal((await get('scout-a')).data.dungeonObjectives.length,0,'Another character cannot inherit a dungeon objective.');
 sql.prepare('UPDATE server_robot_saves SET payload=? WHERE user_id=? AND server_id=?').run(JSON.stringify([characterA,{...secondCharacter,publicCharacterId:crypto.randomUUID()}]),'scout-a','vanguard');
 assert.equal((await get('scout-a')).data.scanLog.length,0,'Reusing a character slot cannot inherit a deleted robot’s reports.');
 await writeFile(path.join(temp,'admin-auth.mjs'),`export async function getChatGPTUser(){return globalThis.__adminAllowed?{userId:'owner'}:null;} export function hasAdminPermission(){return globalThis.__adminAllowed;}`);
 await writeFile(path.join(temp,'admin-audit.mjs'),`export function adminAuditStatement(db,input){return db.prepare("INSERT INTO admin_audit_logs(id,actor_user_id,action,target_type,summary,occurred_at) SELECT ?,?,?,?,?,? WHERE changes()>0").bind(crypto.randomUUID(),input.actorUserId,input.action,input.targetType,input.summary,input.occurredAt||'2026-11-09T00:00:00.000Z');}`);
 const adminSource=(await readFile('app/api/admin/wastelands/first-clears/route.ts','utf8'))
  .replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;')
  .replace("'../../../../chatgpt-auth'","'./admin-auth.mjs'")
  .replace("'../../../../../lib/admin'","'./admin-auth.mjs'")
  .replace("'../../../../../lib/admin-audit'","'./admin-audit.mjs'");
 await compile('admin-first-clears.mjs',adminSource);
 const {POST:reconcile}=await import(pathToFileURL(path.join(temp,'admin-first-clears.mjs')));
 const adminRequest=()=>new Request('https://arena.example/api/admin/wastelands/first-clears',{method:'POST',headers:{Origin:'https://arena.example','Content-Type':'application/json'},body:'{}'});
 globalThis.__adminAllowed=false;
 assert.equal((await reconcile(adminRequest())).status,401,'Guests cannot backfill public records.');
 globalThis.__adminAllowed=true;
 sql.prepare("INSERT INTO wasteland_world_events(event_key,server_id,location_id,event_type,title,body,occurred_at) VALUES('first-clear:camp-record','vanguard','camp-record','first_clear','FIRST CAMP CLEAR','Later pilot','2099-01-01T00:00:00.000Z')").run();
 const backfillResponse=await reconcile(adminRequest());
 assert.equal(backfillResponse.status,200,await backfillResponse.text());
 assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_world_events WHERE event_type='first_clear'").get().count,2,'Only claimed final-stage victories are reconciled.');
 assert.equal(sql.prepare("SELECT occurred_at FROM wasteland_world_events WHERE event_key='first-clear:camp-record'").get().occurred_at,firstCampClear,'An older historical clear supersedes a later live record.');
 assert.equal((await reconcile(adminRequest())).status,200,'Historical reconciliation can be retried.');
 assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_world_events WHERE event_type='first_clear'").get().count,2,'Retries do not duplicate public first clears.');
 const resetSource=(await readFile('app/api/admin/wastelands/reset/route.ts','utf8'))
  .replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;')
  .replace("import { z } from 'zod';",'const z=globalThis.__ironcladTestZod;')
  .replace("'../../../../chatgpt-auth'","'./admin-auth.mjs'")
  .replace("'../../../../../lib/admin'","'./admin-auth.mjs'")
  .replace("'../../../../../lib/admin-audit'","'./admin-audit.mjs'");
 await compile('admin-reset.mjs',resetSource);
 globalThis.__ironcladTestZod=(await import('zod')).z;
 const {POST:reset}=await import(pathToFileURL(path.join(temp,'admin-reset.mjs')));
 const resetLocationId=crypto.randomUUID(),resetRequestId=crypto.randomUUID();
 sql.prepare('INSERT INTO wasteland_locations(id,server_id,name,region,kind,description,minimum_level,discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(resetLocationId,'vanguard','Manual Camp','outskirts','raider-camp','A replayable camp.',1,10000,'published','global','manual',now,now,'owner');
 const resetRequest=(id=resetRequestId,confirmed=true)=>new Request('https://arena.example/api/admin/wastelands/reset',{method:'POST',headers:{Origin:'https://arena.example','Content-Type':'application/json'},body:JSON.stringify({locationId:resetLocationId,requestId:id,confirmed})});
 globalThis.__adminAllowed=false;
 assert.equal((await reset(resetRequest())).status,401,'Guests cannot reset a camp.');
 globalThis.__adminAllowed=true;
 assert.equal((await reset(resetRequest(resetRequestId,false))).status,400,'Reset requires explicit confirmation.');
 const resetResponse=await reset(resetRequest());
 assert.equal(resetResponse.status,200,await resetResponse.text());
 assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_world_events WHERE location_id=? AND event_type='manual_reset'").get(resetLocationId).count,1);
 assert.equal((await reset(resetRequest())).status,200,'The same reset token can be safely retried.');
 assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_world_events WHERE location_id=? AND event_type='manual_reset'").get(resetLocationId).count,1,'Retry cannot open another cycle.');
 assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM admin_audit_logs WHERE action='wasteland.location.manual_reset'").get().count,1,'Exactly one reset audit entry is saved.');
 const branchSource=(await readFile('app/api/admin/wastelands/secret-branches/route.ts','utf8'))
  .replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;')
  .replace("import { z } from 'zod';",'const z=globalThis.__ironcladTestZod;')
  .replace("'../../../../chatgpt-auth'","'./admin-auth.mjs'")
  .replace("'../../../../../lib/admin'","'./admin-auth.mjs'")
  .replace("'../../../../../lib/admin-audit'","'./admin-audit.mjs'");
 await compile('admin-secret-branches.mjs',branchSource);
 const {POST:saveBranch,GET:getBranches}=await import(pathToFileURL(path.join(temp,'admin-secret-branches.mjs')));
 const configDungeonId=crypto.randomUUID();
 sql.prepare('INSERT INTO wasteland_locations(id,server_id,name,region,kind,description,minimum_level,discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(configDungeonId,'vanguard','Secret Test Dungeon','outskirts','dungeon','An eligible dungeon.',1,10000,'published','secret','never',now,now,'owner');
 const configRequest=(chanceBasisPoints,enabled,revision,accessRequirement)=>new Request('https://arena.example/api/admin/wastelands/secret-branches',{method:'POST',headers:{Origin:'https://arena.example','Content-Type':'application/json'},body:JSON.stringify({parentLocationId:configDungeonId,name:'Hidden Warden',chanceBasisPoints,enabled,revision,...(accessRequirement?{accessRequirement}:{})})});
 globalThis.__adminAllowed=false;
 assert.equal((await saveBranch(configRequest(null,false,null))).status,401,'Guests cannot configure secret bosses.');
 assert.equal((await getBranches()).status,401,'Guests cannot inspect secret configuration.');
 globalThis.__adminAllowed=true;
 assert.equal((await saveBranch(configRequest(null,true,null))).status,400,'A boss cannot be enabled without an explicit approved chance.');
 assert.equal((await saveBranch(configRequest(null,false,null))).status,200,'A disabled unconfigured branch can be drafted.');
 assert.equal(sql.prepare('SELECT enabled,chance_basis_points FROM wasteland_secret_branches WHERE parent_location_id=?').get(configDungeonId).enabled,0);
 assert.equal((await saveBranch(configRequest(10000,true,1))).status,400,'A guaranteed secret branch is not permitted.');
 assert.equal((await saveBranch(configRequest(9999,true,1))).status,200,'Staff can explicitly configure and enable a branch.');
 assert.equal((await saveBranch(configRequest(9999,true,1))).status,409,'Stale staff edits are rejected.');
 assert.equal((await saveBranch(configRequest(9999,true,2,'forged_key'))).status,400,'Only approved objective requirements are accepted.');
 assert.equal((await saveBranch(configRequest(9999,true,2,'conduit_clue'))).status,200,'Staff can require a saved Conduit clue.');
 const configuredBranch=sql.prepare('SELECT id FROM wasteland_secret_branches WHERE parent_location_id=?').get(configDungeonId).id;
 sql.prepare('INSERT INTO wasteland_secret_outcomes(branch_id,server_id,user_id,character_id,cycle,revealed,rolled_at) VALUES(?,?,?,?,?,?,?)')
  .run(configuredBranch,'vanguard','scout-a',characterA.publicCharacterId,'initial',1,now);
 const lockedResponse=await getBranches(),lockedBody=await lockedResponse.json();
 assert.equal(lockedResponse.status,200,JSON.stringify(lockedBody));
 const lockedConfig=lockedBody.branches.find(branch=>branch.id===configuredBranch);
 assert.equal(lockedConfig.hasOutcomes,1,'Staff can see that an access rule is locked by existing outcomes.');
 assert.equal((await saveBranch(configRequest(9999,true,3,'guardian_key'))).status,409,'A branch with player outcomes cannot change its access requirement.');
 assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM wasteland_secret_branches WHERE parent_location_id=?').get(configDungeonId).count,1,'A dungeon has one configured boss branch.');
 const linkSource=(await readFile('app/api/admin/wastelands/dungeon-links/route.ts','utf8'))
  .replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;')
  .replace("import { z } from 'zod';",'const z=globalThis.__ironcladTestZod;')
  .replace("'../../../../chatgpt-auth'","'./admin-auth.mjs'")
  .replace("'../../../../../lib/admin'","'./admin-auth.mjs'")
  .replace("'../../../../../lib/admin-audit'","'./admin-audit.mjs'");
 await compile('admin-dungeon-links.mjs',linkSource);
 const {POST:saveLink,GET:getLinks}=await import(pathToFileURL(path.join(temp,'admin-dungeon-links.mjs')));
 const linkRequest=(destination,chanceBasisPoints,enabled,revision,sourceLocationId=configDungeonId)=>new Request('https://arena.example/api/admin/wastelands/dungeon-links',{method:'POST',headers:{Origin:'https://arena.example','Content-Type':'application/json'},body:JSON.stringify({sourceLocationId,targetLocationId:destination,chanceBasisPoints,enabled,revision})});
 globalThis.__adminAllowed=false;
 assert.equal((await getLinks()).status,401,'Guests cannot inspect linked-dungeon configuration.');
 assert.equal((await saveLink(linkRequest(linkedTarget,null,false,null))).status,401,'Guests cannot configure linked dungeons.');
 globalThis.__adminAllowed=true;
 assert.equal((await saveLink(linkRequest(configDungeonId,null,false,null))).status,400,'A dungeon cannot link to itself.');
 assert.equal((await saveLink(linkRequest(linkedTarget,null,true,null))).status,400,'An enabled link needs an explicit chance.');
 assert.equal((await saveLink(linkRequest(linkedTarget,null,false,null))).status,200,'Staff can draft a disabled link.');
 assert.equal((await saveLink(linkRequest(linkedTarget,10000,true,1))).status,400,'A linked dungeon cannot be guaranteed.');
 assert.equal((await saveLink(linkRequest(linkedTarget,9999,true,1))).status,200,'Staff can enable a reviewed link.');
 assert.equal((await saveLink(linkRequest(linkedTarget,9999,true,1))).status,409,'Stale link edits are rejected.');
 const configuredLink=sql.prepare('SELECT id FROM wasteland_dungeon_links WHERE source_location_id=?').get(configDungeonId).id;
 sql.prepare('INSERT INTO wasteland_dungeon_link_outcomes(link_id,server_id,user_id,character_id,cycle,revealed,rolled_at) VALUES(?,?,?,?,?,?,?)')
  .run(configuredLink,'vanguard','scout-a',characterA.publicCharacterId,'initial',0,now);
 const alternateTarget=crypto.randomUUID();
 sql.prepare('INSERT INTO wasteland_locations(id,server_id,name,region,kind,description,minimum_level,discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(alternateTarget,'vanguard','Other Vault','outskirts','dungeon','Another secret dungeon.',1,10000,'published','secret','never',now,now,'owner');
 assert.equal((await saveLink(linkRequest(alternateTarget,9999,true,2))).status,409,'A new destination cannot inherit an existing character outcome.');
 const freshSource=crypto.randomUUID();
 sql.prepare('INSERT INTO wasteland_locations(id,server_id,name,region,kind,description,minimum_level,discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(freshSource,'vanguard','Fresh Source','outskirts','dungeon','Another source dungeon.',1,10000,'published','secret','never',now,now,'owner');
 sql.prepare('INSERT INTO wasteland_player_discoveries(user_id,server_id,location_id,character_id,discovered_at) VALUES(?,?,?,?,?)')
  .run('scout-a','vanguard',alternateTarget,characterA.publicCharacterId,now);
 assert.equal((await saveLink(linkRequest(alternateTarget,9999,true,null,freshSource))).status,409,'An already discovered destination cannot be made a secret linked dungeon.');
 const cacheSource=(await readFile('app/api/admin/wastelands/secret-caches/route.ts','utf8'))
  .replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;')
  .replace("import { z } from 'zod';",'const z=globalThis.__ironcladTestZod;')
  .replace("'../../../../chatgpt-auth'","'./admin-auth.mjs'")
  .replace("'../../../../../lib/admin'","'./admin-auth.mjs'")
  .replace("'../../../../../lib/admin-audit'","'./admin-audit.mjs'");
 await compile('admin-secret-caches.mjs',cacheSource);
 const {POST:saveCache,GET:getCaches}=await import(pathToFileURL(path.join(temp,'admin-secret-caches.mjs')));
 const cacheRequest=(chanceBasisPoints,scrapAmount,enabled,revision,grantEquipment=false)=>new Request('https://arena.example/api/admin/wastelands/secret-caches',{method:'POST',headers:{Origin:'https://arena.example','Content-Type':'application/json'},body:JSON.stringify({locationId:configDungeonId,chanceBasisPoints,scrapAmount,grantEquipment,enabled,revision})});
 globalThis.__adminAllowed=false;
 assert.equal((await getCaches()).status,401,'Guests cannot inspect secret cache configuration.');
 assert.equal((await saveCache(cacheRequest(null,null,false,null))).status,401,'Guests cannot configure secret caches.');
 globalThis.__adminAllowed=true;
 assert.equal((await saveCache(cacheRequest(null,2,true,null))).status,400,'Enabled caches need a configured chance.');
 assert.equal((await saveCache(cacheRequest(500,null,true,null))).status,400,'Enabled caches need a configured award.');
 assert.equal((await saveCache(cacheRequest(null,null,false,null))).status,200,'A cache can be drafted disabled.');
 assert.equal((await saveCache(cacheRequest(10000,2,true,1))).status,400,'A cache cannot be guaranteed.');
 assert.equal((await saveCache(cacheRequest(9999,2,true,1))).status,200,'Staff can enable a configured Scrap cache.');
 assert.equal((await saveCache(cacheRequest(9999,2,true,1))).status,409,'Stale cache edits are rejected.');
 assert.equal((await saveCache(cacheRequest(9999,2,true,2,true))).status,200,'Staff can add an equipment reward to an existing cache.');
 assert.equal(sql.prepare('SELECT grant_equipment AS grantEquipment FROM wasteland_secret_caches WHERE location_id=?').get(configDungeonId).grantEquipment,1);
 console.log('PASS: Wastelands discovery, private secret bosses, linked dungeons and Scrap/equipment caches, staff configuration, manual cycles, and authorized reconciliation.');
}finally{sql?.close();await rm(temp,{recursive:true,force:true});}
