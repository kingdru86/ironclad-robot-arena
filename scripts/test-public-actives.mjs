import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import ts from 'typescript';

const temp=await mkdtemp(path.join(os.tmpdir(),'ironclad-actives-test-'));
const db=new DatabaseSync(':memory:');
try {
  db.exec(`CREATE TABLE player_presence(user_id TEXT PRIMARY KEY,server_id TEXT,last_seen TEXT NOT NULL);
    CREATE TABLE player_accounts(user_id TEXT PRIMARY KEY,callsign TEXT NOT NULL);
    CREATE TABLE server_settings(server_id TEXT PRIMARY KEY,name TEXT NOT NULL,mode TEXT,is_active INTEGER NOT NULL);
    CREATE TABLE player_play_context(user_id TEXT,server_id TEXT,pilot INTEGER,PRIMARY KEY(user_id,server_id));
    CREATE TABLE hall_of_fame_entries(user_id TEXT,world_id TEXT,character_slot INTEGER,category TEXT,eligible INTEGER,public_character_id TEXT);`);
  const now=Date.parse('2026-11-08T16:00:00.000Z');
  const account=db.prepare('INSERT INTO player_accounts VALUES (?,?)');
  const presence=db.prepare('INSERT INTO player_presence VALUES (?,?,?)');
  const server=db.prepare('INSERT INTO server_settings VALUES (?,?,?,?)');
  server.run('vanguard','Emberforge','seasonal',1);server.run('forge','Blitz','blitz',1);server.run('archived','Old Round','seasonal',0);
  account.run('a','ALPHA');account.run('b','BRAVO');account.run('c','STALE');account.run('d','ARCHIVED');account.run('e','ECHO');
  presence.run('a','vanguard','2026-11-08T15:59:30.000Z');presence.run('b','forge','2026-11-08T15:58:00.000Z');
  presence.run('c','vanguard','2026-11-08T15:54:59.000Z');presence.run('d','archived','2026-11-08T15:59:59.000Z');presence.run('e','vanguard','2026-11-08T15:57:00.000Z');
  const alphaSelected='00000000-0000-4000-8000-000000000002',bravoFirst='00000000-0000-4000-8000-000000000003';
  db.prepare('INSERT INTO player_play_context VALUES (?,?,?)').run('a','vanguard',1);
  const ranked=db.prepare("INSERT INTO hall_of_fame_entries VALUES (?,?,?,'battle_power',1,?)");
  ranked.run('a','vanguard',0,'00000000-0000-4000-8000-000000000001');
  ranked.run('a','vanguard',1,alphaSelected);
  ranked.run('b','forge',0,bravoFirst);
  ranked.run('b','vanguard',0,'00000000-0000-4000-8000-000000000004');
  const source=await readFile('lib/public-actives.ts','utf8');
  const modulePath=path.join(temp,'public-actives.mjs');
  await writeFile(modulePath,ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
  const {readPublicActives}=await import(pathToFileURL(modulePath));
  const D1={prepare(query){return{bind(...values){return{async all(){return{results:db.prepare(query).all(...values)}}}}}}};
  const rows=await readPublicActives(D1,now);
  assert.deepEqual(rows,[
    {callsign:'ALPHA',worldId:'vanguard',worldName:'Emberforge',worldMode:'seasonal',publicCharacterId:alphaSelected},
    {callsign:'BRAVO',worldId:'forge',worldName:'Blitz',worldMode:'blitz',publicCharacterId:bravoFirst},
    {callsign:'ECHO',worldId:'vanguard',worldName:'Emberforge',worldMode:'seasonal',publicCharacterId:null},
  ]);
  assert.deepEqual(Object.keys(rows[0]).sort(),['callsign','publicCharacterId','worldId','worldMode','worldName']);
  console.log('PASS: public actives link the selected robot, fall back to a ranked robot, and keep unranked callsigns plain.');
} finally { db.close(); await rm(temp,{recursive:true,force:true}); }
