import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import ts from 'typescript';

const dir = await mkdtemp(path.join(os.tmpdir(), 'ironclad-ai-presence-'));
const sql = new DatabaseSync(':memory:');
try {
  await import(pathToFileURL(path.resolve('public/game/items-engine.js')));
  sql.exec(`CREATE TABLE player_accounts(user_id TEXT PRIMARY KEY,server_id TEXT,cell_number INTEGER);
    CREATE TABLE player_presence(user_id TEXT PRIMARY KEY,server_id TEXT,last_seen TEXT);
    CREATE TABLE server_settings(server_id TEXT PRIMARY KEY,name TEXT,mode TEXT,is_active INTEGER,is_open INTEGER,status TEXT);`);
  sql.exec(await readFile('drizzle/0021_skinny_speed_demon.sql','utf8'));
  sql.exec((await readFile('drizzle/0036_active_ai_pilots.sql','utf8')).replaceAll('--> statement-breakpoint',''));
  sql.exec((await readFile('drizzle/0037_agency_ai_rivals.sql','utf8')).replaceAll('--> statement-breakpoint',''));
  sql.prepare("INSERT INTO server_settings VALUES ('vanguard','Seasonal','seasonal',1,1,'online')").run();
  sql.prepare("INSERT INTO server_settings VALUES ('forge','Blitz','blitz',1,1,'online')").run();
  const engine = pathToFileURL(path.resolve('lib/active-ai-engine.js')).href;
  const {standardAiNames,createAiPilot}=await import(engine);
  const source = (await readFile('lib/active-ai.ts','utf8'))
    .replace("'./servers'", "'./servers.mjs'")
    .replace("'./active-ai-engine.js'", `'${engine}'`)
    .replace("'./ai-play-window.js'", "'./window.mjs'")
    .replace("'./hall-of-fame'", "'./hall.mjs'");
  await writeFile(path.join(dir,'active-ai.mjs'),ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
  const hall=(await readFile('lib/hall-of-fame.ts','utf8')).replace("import '../public/game/items-engine.js';",'').replaceAll("'./servers'","'./servers.mjs'");
  await writeFile(path.join(dir,'hall.mjs'),ts.transpileModule(hall,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
  await writeFile(path.join(dir,'servers.mjs'),"export async function getPlayableServer(id){return ['vanguard','forge'].includes(id)?{id,mode:id==='forge'?'blitz':'seasonal',roundNumber:1,rateMultiplier:id==='forge'?4.5:1}:null};export async function getServer(id){return getPlayableServer(id)}");
  await writeFile(path.join(dir,'window.mjs'),'export function aiPlayWindow(world,slot){return {active:globalThis.__blockedAi!==`${world}:${slot}`}}');
  const {advanceActiveAi,advanceScheduledAi,readActiveAi} = await import(pathToFileURL(path.join(dir,'active-ai.mjs')));
  const {readHallOfFame,readPublicRobotProfile,hallOfFameStatements,reconcileAiHallOfFame} = await import(pathToFileURL(path.join(dir,'hall.mjs')));
  const db = {
    prepare(query) { return { bind(...args) { return {
      async first() { return sql.prepare(query).get(...args) ?? null; },
      async all() { return {results:sql.prepare(query).all(...args)}; },
      async run() { return {meta:{changes:sql.prepare(query).run(...args).changes}}; },
      query, args,
    }; } }; },
    async batch(statements) { sql.exec('BEGIN'); try {
      const result=statements.map(s=>({meta:{changes:sql.prepare(s.query).run(...s.args).changes}}));
      sql.exec('COMMIT');return result;
    } catch(error) { sql.exec('ROLLBACK');throw error; } },
  };
  const now=Date.parse('2026-11-16T20:00:00.000Z');
  assert.equal(await advanceActiveAi(db,'vanguard',now),0);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM active_ai_pilots').get().n,0);
  sql.prepare("INSERT INTO player_accounts(user_id,server_id) VALUES ('human','vanguard')").run();
  sql.prepare('INSERT INTO player_presence VALUES (?,?,?)').run('human','vanguard',new Date(now).toISOString());
  assert.equal(await advanceActiveAi(db,'vanguard',now),10);
  assert.equal(await advanceActiveAi(db,'vanguard',now),0,'Concurrent heartbeats cannot repeat a tick.');
  assert.equal(await advanceActiveAi(db,'forge',now),0,'An inactive world cannot advance.');
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM active_ai_pilots WHERE server_id='vanguard'").get().n,10);
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM hall_of_fame_entries WHERE world_id='vanguard' AND user_id='__ironclad_ai_pilots__'").get().n,10);
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM active_ai_pilots WHERE server_id='forge'").get().n,0);
  const ranked=await readHallOfFame(db,'vanguard',{page:1,pageSize:25,search:''});
  assert.equal(ranked.entries.length,10);
  assert.ok(ranked.entries.every(entry=>entry.isAi));
  const profile=await readPublicRobotProfile(db,ranked.entries[0].publicCharacterId);
  assert.equal(profile.isAi,true);
  assert.ok(profile.details?.equipment.length);
  const savedAi=sql.prepare("SELECT state FROM active_ai_pilots WHERE server_id='vanguard'").all()
    .map(row=>JSON.parse(row.state)).find(pilot=>pilot.build.publicCharacterId===profile.publicCharacterId);
  assert.equal(profile.combatRecord.wins,savedAi.wins);
  assert.equal(profile.combatRecord.losses,savedAi.losses);
  assert.equal(profile.combatRecord.totalDamage,null,'Damage is not yet recorded for AI and must not be fabricated.');
  const humanBuild={publicCharacterId:crypto.randomUUID(),name:'HUMAN ACE',archetype:'strength',chassis:0,
    progression:{level:70,rebirth:3},inventoryV2:{version:2,items:[],equipped:{}}};
  await db.batch(hallOfFameStatements(db,'human',{id:'vanguard',mode:'seasonal',roundNumber:1},[humanBuild],new Date(now).toISOString()));
  const mixed=await readHallOfFame(db,'vanguard',{page:1,pageSize:25,search:''});
  assert.equal(mixed.entries.length,11);
  assert.ok(mixed.entries.some(entry=>entry.name==='HUMAN ACE'));
  assert.equal(mixed.entries.find(entry=>entry.name==='HUMAN ACE').isAi,false);
  assert.equal((await readHallOfFame(db,'vanguard',{page:1,pageSize:25,search:'Vex Mercer'})).entries.length,1);
  const activeRoster=await readActiveAi(db,now);
  assert.equal(activeRoster.length,10);
  const robotRows=sql.prepare("SELECT slot,state FROM active_ai_pilots WHERE server_id='vanguard' AND slot<10 ORDER BY slot").all();
  const robotNames=robotRows.map(row=>JSON.parse(row.state).build.name);
  assert.equal(new Set(robotNames).size,10,'Standard AI usernames must be unique per world.');
  assert.deepEqual(robotNames,standardAiNames,'All ten AI robots have stable individual names.');
  assert.ok(robotNames.every(name=>name.length<=18),'Robot username must fit public profile name limits.');
  assert.deepEqual(activeRoster.slice(0,10).map(pilot=>pilot.callsign),robotNames,'Actives shows saved robot usernames.');
  // Simulate a preexisting pilot and verify its UUID and wins survive a one-time rename.
  const legacy=JSON.parse(robotRows[7].state),legacyId=legacy.build.publicCharacterId;
  legacy.build.name='AI Pilot 08';legacy.wins=9;
  sql.prepare("UPDATE active_ai_pilots SET state=? WHERE server_id='vanguard' AND slot=7").run(JSON.stringify(legacy));
  assert.equal(activeRoster[0].publicCharacterId,ranked.entries.find(entry=>entry.name===activeRoster[0].callsign).publicCharacterId);
  assert.equal(activeRoster[0].battlePower,ranked.entries.find(entry=>entry.name===activeRoster[0].callsign).battlePower);
  assert.equal(await advanceActiveAi(db,'vanguard',now+46_000),10);
  const renamedPilot=JSON.parse(sql.prepare("SELECT state FROM active_ai_pilots WHERE server_id='vanguard' AND slot=7").get().state);
  assert.equal(renamedPilot.build.publicCharacterId,legacyId);
  assert.ok(renamedPilot.wins>=9,'Renaming preserves previous wins while normal combat may earn another.');
  assert.equal(renamedPilot.build.name,'Vale Drifter','Legacy pilot gets its individual name.');
  const renamedProfile=await readPublicRobotProfile(db,legacyId);
  assert.equal(renamedProfile.combatRecord.wins,renamedPilot.wins,'Public robot records use the saved AI victory count.');
  assert.equal(renamedProfile.combatRecord.tierKills.regular,renamedPilot.wins);
  assert.equal((await readHallOfFame(db,'vanguard',{page:1,pageSize:25,search:'Vale Drifter'})).entries.length,1);

  assert.equal(sql.prepare("SELECT MIN(version) AS n FROM active_ai_pilots WHERE server_id='vanguard'").get().n,2);
  assert.equal(await advanceActiveAi(db,'vanguard',now+100_000),0,'Pilots stop after the human heartbeat expires.');
  assert.equal((await readActiveAi(db,now+100_000)).length,10,
    'Recently scheduled standard pilots remain visible after a human leaves.');
  assert.equal((await readHallOfFame(db,'vanguard',{page:1,pageSize:25,search:'Vex Mercer'})).entries.length,1,
    'Saved AI competitors remain ranked while they are idle.');
  sql.prepare("DELETE FROM hall_of_fame_entries WHERE user_id='__ironclad_ai_pilots__'").run();
  assert.equal(await reconcileAiHallOfFame(db,{id:'vanguard',mode:'seasonal',roundNumber:1}),10,
    'A public ranking read can restore missing AI projections without a new AI turn.');
  assert.equal((await readHallOfFame(db,'vanguard',{page:1,pageSize:25,search:'Vex Mercer'})).entries.length,1);
  assert.equal(await reconcileAiHallOfFame(db,{id:'vanguard',mode:'seasonal',roundNumber:1}),0,
    'Repeated ranking reads do not rewrite current AI entries.');
  sql.prepare("DELETE FROM player_presence WHERE user_id='human'").run();
  const agencyAt=new Date(now-6*60_000).toISOString();
  const agency=createAiPilot(10,agencyAt,()=>crypto.randomUUID(),{agencyStart:'fresh'});
  sql.prepare('INSERT INTO active_ai_pilots(server_id,slot,state,version,last_action_at) VALUES (?,?,?,?,?)')
    .run('vanguard',10,JSON.stringify(agency),1,agencyAt);
  const agencyBuilds=Array(16).fill(null);agencyBuilds[10]=agency.build;
  await db.batch(hallOfFameStatements(db,'__ironclad_ai_pilots__',{id:'vanguard',mode:'seasonal',roundNumber:1},agencyBuilds,agencyAt,16,true));
  assert.equal((await readActiveAi(db,now)).length,11,
    'Agency and recently active standard rivals remain visible without a human.');
  assert.equal((await readActiveAi(db,now+10*60_000)).length,10,
    'A stalled agency rival leaves Actives after fifteen minutes.');
  assert.equal(await advanceScheduledAi(db,'forge',now+10*60_000),10,
    'The trusted schedule creates and advances Blitz pilots without human presence.');
  assert.equal(await advanceScheduledAi(db,'forge',now+10*60_000),0,
    'A duplicate scheduled turn cannot advance the same world twice.');
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM active_ai_pilots WHERE server_id='forge' AND slot<10").get().n,10);
  assert.equal((await readActiveAi(db,now+10*60_000)).length,20,
    'Scheduled standard pilots appear on both worlds without current human presence.');
  const rested=sql.prepare("SELECT state,version FROM active_ai_pilots WHERE server_id='forge' AND slot=0").get();
  globalThis.__blockedAi='forge:0';
  assert.equal(await advanceScheduledAi(db,'forge',now+10*60_000+46_000),9,
    'A resting pilot takes no turn while the other nine continue.');
  assert.deepEqual(sql.prepare("SELECT state,version FROM active_ai_pilots WHERE server_id='forge' AND slot=0").get(),rested,
    'The play limit cannot modify a resting pilot save.');
  assert.equal((await readHallOfFame(db,'forge',{page:1,pageSize:25,search:''})).entries.length,10,
    'A resting pilot keeps its saved ranking.');
  assert.equal((await readActiveAi(db,now+10*60_000+46_000)).filter(pilot=>pilot.worldId==='forge').length,9,
    'A resting pilot leaves Actives without deleting its profile.');
  delete globalThis.__blockedAi;
  console.log('PASS: active human presence advances ten ordinary pilots in one world per tick.');
  console.log('PASS: the trusted schedule advances ordinary pilots without humans while world leases reject duplicate turns.');
  console.log('PASS: human and AI Battle Power share rankings; AI profiles and idle ranking history persist.');
} finally { sql.close(); await rm(dir,{recursive:true,force:true}); }
