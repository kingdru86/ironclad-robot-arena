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
    CREATE TABLE server_settings(server_id TEXT PRIMARY KEY,name TEXT NOT NULL,mode TEXT,is_active INTEGER NOT NULL);`);
  const now=Date.parse('2026-11-08T16:00:00.000Z');
  const account=db.prepare('INSERT INTO player_accounts VALUES (?,?)');
  const presence=db.prepare('INSERT INTO player_presence VALUES (?,?,?)');
  const server=db.prepare('INSERT INTO server_settings VALUES (?,?,?,?)');
  server.run('vanguard','Emberforge','seasonal',1);server.run('forge','Blitz','blitz',1);server.run('archived','Old Round','seasonal',0);
  account.run('a','ALPHA');account.run('b','BRAVO');account.run('c','STALE');account.run('d','ARCHIVED');
  presence.run('a','vanguard','2026-11-08T15:59:30.000Z');presence.run('b','forge','2026-11-08T15:58:00.000Z');
  presence.run('c','vanguard','2026-11-08T15:54:59.000Z');presence.run('d','archived','2026-11-08T15:59:59.000Z');
  const source=await readFile('lib/public-actives.ts','utf8');
  const modulePath=path.join(temp,'public-actives.mjs');
  await writeFile(modulePath,ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
  const {readPublicActives}=await import(pathToFileURL(modulePath));
  const D1={prepare(query){return{bind(...values){return{async all(){return{results:db.prepare(query).all(...values)}}}}}}};
  const rows=await readPublicActives(D1,now);
  assert.deepEqual(rows,[
    {callsign:'ALPHA',worldId:'vanguard',worldName:'Emberforge',worldMode:'seasonal'},
    {callsign:'BRAVO',worldId:'forge',worldName:'Blitz',worldMode:'blitz'},
  ]);
  assert.deepEqual(Object.keys(rows[0]).sort(),['callsign','worldId','worldMode','worldName']);
  console.log('PASS: public actives expose only callsign and active-world fields inside the five-minute presence window.');
} finally { db.close(); await rm(temp,{recursive:true,force:true}); }
