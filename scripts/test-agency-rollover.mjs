import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';
import {createAiPilot} from '../lib/active-ai-engine.js';

const directory=await mkdtemp(path.join(os.tmpdir(),'ironclad-agency-rollover-'));
const sql=new DatabaseSync(':memory:');
const oldNow=Date.now;
try {
  sql.exec(`CREATE TABLE server_settings(server_id TEXT PRIMARY KEY,number TEXT,name TEXT,motto TEXT,description TEXT,
    status TEXT,is_open INTEGER,is_active INTEGER,online_since TEXT,updated_at TEXT,updated_by TEXT,
    mode TEXT,rate_multiplier REAL,duration_months INTEGER,cycle_started_at INTEGER,cycle_ends_at INTEGER);
    CREATE TABLE active_ai_pilots(server_id TEXT,slot INTEGER,state TEXT,version INTEGER,last_action_at TEXT,
    PRIMARY KEY(server_id,slot));
    CREATE TABLE hall_of_fame_entries(world_id TEXT,category TEXT,eligible INTEGER);
    CREATE TABLE hall_of_fame_archives(world_id TEXT PRIMARY KEY,world_mode TEXT,round_number INTEGER,
    finalized_at TEXT,entry_count INTEGER);
    CREATE TABLE server_robot_saves(user_id TEXT,server_id TEXT,payload TEXT);`);
  const now=Date.parse('2027-08-02T00:01:00.000Z');
  const start=Date.parse('2026-12-01T00:00:00.000Z');
  const end=Date.parse('2027-08-01T00:00:00.000Z');
  for(const [id,mode,number,months,started,ends] of [
    ['vanguard','seasonal','01',8,start,end],
    ['forge','blitz','02',5,Date.parse('2027-05-01T00:00:00.000Z'),Date.parse('2027-10-01T00:00:00.000Z')],
    ['horizon','eternal','03',null,null,null],
  ]) sql.prepare(`INSERT INTO server_settings VALUES (?,?,?,'motto','description','online',1,1,
      '2026-01-01','2026-01-01','system',?,?,?,?,?)`).run(id,number,mode,mode,mode==='blitz'?4.5:1,months,started,ends);
  for(let slot=10;slot<16;slot++) {
    const pilot=createAiPilot(slot,new Date(start).toISOString());
    pilot.battle={status:'active',outcome:null};
    sql.prepare('INSERT INTO active_ai_pilots VALUES (?,?,?,?,?)').run('vanguard',slot,JSON.stringify(pilot),1,new Date(start).toISOString());
    sql.prepare("INSERT INTO hall_of_fame_entries VALUES ('vanguard','battle_power',1)").run();
  }
  sql.prepare("INSERT INTO server_robot_saves VALUES ('human','vanguard','preserve-this-save')").run();
  const db={
    prepare(query){
      const statement=args=>({query,args,
        async first(){return sql.prepare(query).get(...args)??null},
        async all(){return{results:sql.prepare(query).all(...args)}},
        async run(){return{meta:{changes:sql.prepare(query).run(...args).changes}}},
      });
      return {...statement([]),bind(...args){return statement(args)}};
    },
    async batch(statements){sql.exec('BEGIN');try{
      const result=statements.map(s=>({meta:{changes:sql.prepare(s.query).run(...s.args).changes}}));
      sql.exec('COMMIT');return result;
    }catch(error){sql.exec('ROLLBACK');throw error}},
  };
  globalThis.__ironcladTestEnv={DB:db};
  const source=(await readFile('lib/servers.ts','utf8'))
    .replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;');
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  await writeFile(path.join(directory,'servers.mjs'),compiled);
  Date.now=()=>now;
  const {getServers}=await import(pathToFileURL(path.join(directory,'servers.mjs')));
  const worlds=await getServers();
  assert.equal(worlds.find(world=>world.mode==='seasonal')?.id,'seasonal-20270801');
  assert.equal(worlds.find(world=>world.mode==='seasonal')?.roundNumber,2);
  assert.equal(worlds.find(world=>world.mode==='blitz')?.id,'forge');
  assert.equal(worlds.find(world=>world.mode==='eternal')?.id,'horizon');
  assert.equal(sql.prepare("SELECT is_active FROM server_settings WHERE server_id='vanguard'").get().is_active,0);
  assert.equal(sql.prepare("SELECT entry_count FROM hall_of_fame_archives WHERE world_id='vanguard'").get().entry_count,6);
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM active_ai_pilots WHERE server_id='vanguard' AND json_type(state,'$.battle')='null'").get().count,6,
    'Old active agency battles must be terminated during rollover.');
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM active_ai_pilots WHERE server_id='seasonal-20270801'").get().count,0,
    'Fresh rivals are created by the independent scheduler.');
  assert.equal(sql.prepare("SELECT payload FROM server_robot_saves WHERE user_id='human'").get().payload,'preserve-this-save');
  assert.equal((await getServers()).length,3,'Repeated registry reads cannot create duplicate rounds.');
  console.log('PASS: Seasonal rollover archives prior standings, ends old agency battles and preserves human saves; Blitz and Eternal remain unchanged.');
}finally{
  Date.now=oldNow;
  delete globalThis.__ironcladTestEnv;
  sql.close();
  await rm(directory,{recursive:true,force:true});
}
