import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';
import {createAiPilot,agencyRivals} from '../lib/active-ai-engine.js';

const dir=await mkdtemp(path.join(os.tmpdir(),'ironclad-agency-ai-'));
const sql=new DatabaseSync(':memory:');
try {
  sql.exec(`CREATE TABLE server_settings(server_id TEXT PRIMARY KEY,mode TEXT,is_active INTEGER,cycle_started_at INTEGER);
    CREATE TABLE player_presence(user_id TEXT,server_id TEXT,last_seen TEXT);`);
  for(const migration of ['0021_skinny_speed_demon.sql','0036_active_ai_pilots.sql','0037_agency_ai_rivals.sql','0038_agency_ai_ticks.sql'])
    sql.exec((await readFile(path.join('drizzle',migration),'utf8')).replaceAll('--> statement-breakpoint',''));
  const start=Date.parse('2027-08-01T00:00:00.000Z');
  for(const [id,mode,active,started] of [
    ['vanguard','seasonal',0,Date.parse('2026-12-01T00:00:00.000Z')],
    ['seasonal-new','seasonal',1,start],
    ['forge','blitz',0,Date.parse('2027-03-01T00:00:00.000Z')],
    ['blitz-new','blitz',1,start],
    ['horizon','eternal',1,null],
  ]) sql.prepare('INSERT INTO server_settings VALUES (?,?,?,?)').run(id,mode,active,started);
  const engine=pathToFileURL(path.resolve('lib/active-ai-engine.js')).href;
  const compile=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  const hall=(await readFile('lib/hall-of-fame.ts','utf8')).replace("import '../public/game/items-engine.js';",'').replaceAll("'./servers'","'./servers.mjs'");
  await writeFile(path.join(dir,'hall.mjs'),compile(hall));
  await writeFile(path.join(dir,'servers.mjs'),'export async function getServers(){return []};export async function getServer(){return null}');
  const agency=(await readFile('lib/agency-ai.ts','utf8')).replace("'./servers'","'./servers.mjs'")
    .replace("'./active-ai-engine.js'",`'${engine}'`).replace("'./hall-of-fame'","'./hall.mjs'")
    .replace("'./ai-play-window.js'","'./window.mjs'");
  await writeFile(path.join(dir,'agency.mjs'),compile(agency));
  await writeFile(path.join(dir,'window.mjs'),'export function aiPlayWindow(){return {active:true}}');
  const {advanceAgencyAi,ensureAgencyRivals}=await import(pathToFileURL(path.join(dir,'agency.mjs')));
  const {hallOfFameStatements,readHallOfFame,aiHallUserId}=await import(pathToFileURL(path.join(dir,'hall.mjs')));
  const db = {
    prepare(query) {
      return {
        bind(...args) {
          return {
            query, args,
            async first() { return sql.prepare(query).get(...args) ?? null; },
            async all() { return {results:sql.prepare(query).all(...args)}; },
            async run() { return {meta:{changes:sql.prepare(query).run(...args).changes}}; },
          };
        },
      };
    },
    async batch(statements) {
      sql.exec('BEGIN');
      try {
        const result=statements.map(s=>({meta:{changes:sql.prepare(s.query).run(...s.args).changes}}));
        sql.exec('COMMIT');
        return result;
      } catch(error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const oldBuilds=Array(16).fill(null),oldIds=[];
  for(let slot=10;slot<16;slot++){
    const pilot=createAiPilot(slot,new Date(start-1000).toISOString());
    if(slot===11)pilot.build.combat.passive='evasion-matrix';
    pilot.wins=12;
    oldBuilds[slot]=pilot.build;
    oldIds.push(pilot.build.publicCharacterId);
    sql.prepare('INSERT INTO active_ai_pilots VALUES (?,?,?,?,?)').run('vanguard',slot,JSON.stringify(pilot),1,new Date(start-1000).toISOString());
  }
  await db.batch(hallOfFameStatements(db,aiHallUserId,{id:'vanguard',mode:'seasonal',roundNumber:1},oldBuilds,new Date(start-1000).toISOString(),16,true));
  const worlds=[
    {id:'seasonal-new',mode:'seasonal',roundNumber:2,cycleStartedAt:start,status:'online',isOpen:true,rateMultiplier:1},
    {id:'blitz-new',mode:'blitz',roundNumber:2,cycleStartedAt:start,status:'online',isOpen:true,rateMultiplier:4.5},
    {id:'horizon',mode:'eternal',roundNumber:1,cycleStartedAt:null,status:'online',isOpen:true,rateMultiplier:1},
  ];
  assert.equal(await advanceAgencyAi(db,start,worlds),18,'The six rivals advance in all three worlds with no human presence.');
  assert.equal(await advanceAgencyAi(db,start,worlds),0,'A repeated schedule cannot double-advance.');
  for(const world of worlds){
    const rows=sql.prepare('SELECT slot,state,version FROM active_ai_pilots WHERE server_id=? ORDER BY slot').all(world.id);
    assert.equal(rows.length,6);
    assert.deepEqual(rows.map(row=>JSON.parse(row.state).build.name),agencyRivals.map(rival=>rival.name));
    for(const row of rows){
      const pilot=JSON.parse(row.state),build=pilot.build;
      assert.equal(build.agencyRival,true);
      assert.equal(pilot.encounters,world.mode==='eternal'?0:1);
      assert.ok(pilot.wins+pilot.losses+pilot.draws<=1,'A single scheduled visit resolves at most one encounter.');
      if(pilot.wins)assert.ok(build.inventoryV2.silver>0,'A fresh rival earns credits only through a real victory.');
      if(world.mode!=='eternal'){
        assert.equal(build.agencyStart,'fresh');
        assert.ok(build.progression.level>=1&&build.progression.level<70,'A fresh rival starts low and can advance through its first fight.');
        assert.equal(build.progression.rebirth,0);
        if(!pilot.wins)assert.equal(build.progression.xp,0,'No XP is granted without a victory.');
        assert.ok(build.inventoryV2.items.length>=3&&build.inventoryV2.items.length<=4,'Only starter gear and at most one earned drop exist.');
        assert.ok(build.inventoryV2.items.every(item=>!item.npcBound&&!item.agencyPower));
        assert.ok(globalThis.IroncladItems.power(build).total<300);
      }else {
        assert.equal(build.agencyStart,'legacy');
        assert.equal(build.progression.rebirth,1,'A capped first-round rival follows normal rebirth progression.');
      }
    }
    assert.equal((await readHallOfFame(db,world.id,{page:1,pageSize:25,search:''})).entries.length,6);
  }
  const seasonal=sql.prepare("SELECT state FROM active_ai_pilots WHERE server_id='seasonal-new' AND slot=11").get();
  assert.equal(JSON.parse(seasonal.state).build.combat.passive,'evasion-matrix','Behavior configuration carries into a fresh round.');
  assert.deepEqual(sql.prepare("SELECT state FROM active_ai_pilots WHERE server_id='vanguard' ORDER BY slot").all().map(row=>JSON.parse(row.state).build.publicCharacterId),oldIds);
  assert.equal((await readHallOfFame(db,'vanguard',{page:1,pageSize:25,search:''})).entries.length,6,'Archived standings remain intact.');
  const before=sql.prepare("SELECT state FROM active_ai_pilots WHERE server_id='seasonal-new' AND slot=10").get().state;
  assert.equal(await advanceAgencyAi(db,start+61_000,worlds),18);
  const after=sql.prepare("SELECT state FROM active_ai_pilots WHERE server_id='seasonal-new' AND slot=10").get().state;
  assert.equal(JSON.parse(after).build.publicCharacterId,JSON.parse(before).build.publicCharacterId,'Scheduled turns keep identity.');
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM active_ai_pilots WHERE server_id='seasonal-new'").get().n,6);
  const seasonalOnly=[worlds[0]];
  assert.equal(await advanceAgencyAi(db,start-60_000,seasonalOnly),0,'Catch-up cannot play a new round before it starts.');
  let recovered=0;
  for(let minute=9;minute>=0;minute--)
    recovered+=await advanceAgencyAi(db,start+10*60_000-minute*60_000,seasonalOnly);
  assert.equal(recovered,8*6,'A late schedule can recover bounded missed minutes without replaying claimed turns.');
  let onTime=0;
  for(let minute=9;minute>=0;minute--)
    onTime+=await advanceAgencyAi(db,start+15*60_000-minute*60_000,seasonalOnly);
  assert.equal(onTime,5*6,'An on-time five-minute schedule still grants only five ordinary turns.');
  assert.equal(await advanceAgencyAi(db,start+15*60_000,seasonalOnly),0,'A repeat cannot duplicate the last catch-up turn.');
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM active_ai_pilots WHERE server_id='seasonal-new'").get().n,6);
  const staticWorlds=[
    {id:'seasonal-static',mode:'seasonal',roundNumber:2,cycleStartedAt:start,status:'online',isOpen:true},
    {id:'blitz-static',mode:'blitz',roundNumber:2,cycleStartedAt:start,status:'online',isOpen:true},
    {id:'eternal-static',mode:'eternal',roundNumber:1,cycleStartedAt:null,status:'online',isOpen:true},
    {id:'first-static',mode:'seasonal',roundNumber:1,cycleStartedAt:start,status:'online',isOpen:true},
  ];
  for(const world of staticWorlds){
    assert.equal(await ensureAgencyRivals(db,world,new Date(start).toISOString()),6);
    const before=sql.prepare('SELECT slot,state,version FROM active_ai_pilots WHERE server_id=? ORDER BY slot').all(world.id);
    assert.equal(before.length,6);
    assert.deepEqual(before.map(row=>JSON.parse(row.state).build.name),agencyRivals.map(rival=>rival.name));
    assert.ok(before.every(row=>JSON.parse(row.state).actions===0),'Static rivals never take automatic turns.');
    for(const row of before){
      const build=JSON.parse(row.state).build;
      if(world.roundNumber>1){
        assert.equal(build.progression.level,1);
        assert.equal(build.progression.rebirth,0);
        assert.equal(build.inventoryV2.silver,0);
        assert.ok(globalThis.IroncladItems.power(build).total<300);
      }else assert.equal(globalThis.IroncladItems.power(build).total,agencyRivals[row.slot-10].targetBP);
    }
    assert.equal((await readHallOfFame(db,world.id,{page:1,pageSize:25,search:''})).entries.length,6);
    assert.equal(await ensureAgencyRivals(db,world,new Date(start+60_000).toISOString()),0);
    const after=sql.prepare('SELECT slot,state,version FROM active_ai_pilots WHERE server_id=? ORDER BY slot').all(world.id);
    assert.deepEqual(after,before,'Repeated roster reads preserve saved AI state and identity.');
  }
  const partialWorld={id:'partial-static',mode:'eternal',roundNumber:1,cycleStartedAt:null,status:'online',isOpen:true};
  const existingPilot=createAiPilot(10,new Date(start-1000).toISOString());
  existingPilot.wins=4;
  const existingState=JSON.stringify(existingPilot);
  sql.prepare('INSERT INTO active_ai_pilots VALUES (?,?,?,?,?)').run(partialWorld.id,10,existingState,9,new Date(start-1000).toISOString());
  assert.equal(await ensureAgencyRivals(db,partialWorld,new Date(start).toISOString()),5);
  const preserved=sql.prepare('SELECT state,version FROM active_ai_pilots WHERE server_id=? AND slot=10').get(partialWorld.id);
  assert.equal(preserved.state,existingState,'Static seeding preserves previously saved rival progress.');
  assert.equal(preserved.version,9);
  assert.equal((await readHallOfFame(db,partialWorld.id,{page:1,pageSize:25,search:''})).entries.length,6);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM active_agency_ticks').get().n,3,'Roster creation does not schedule agency combat.');
  console.log('PASS: six static agency rivals appear once per world, retain their saves, and receive normal new-round starts.');
  console.log('PASS: six agency rivals act on a server schedule without human presence and without duplicate ticks.');
  console.log('PASS: Seasonal and Blitz start fresh with normal gear; Eternal and archived rankings keep their identities.');
}finally{sql.close();await rm(dir,{recursive:true,force:true})}
