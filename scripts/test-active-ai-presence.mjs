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
  sql.exec(`CREATE TABLE player_accounts(user_id TEXT PRIMARY KEY,server_id TEXT);
    CREATE TABLE player_presence(user_id TEXT PRIMARY KEY,server_id TEXT,last_seen TEXT);
    CREATE TABLE server_settings(server_id TEXT PRIMARY KEY,is_active INTEGER,is_open INTEGER,status TEXT);`);
  sql.exec((await readFile('drizzle/0036_active_ai_pilots.sql','utf8')).replaceAll('--> statement-breakpoint',''));
  sql.prepare("INSERT INTO server_settings VALUES ('vanguard',1,1,'online')").run();
  sql.prepare("INSERT INTO server_settings VALUES ('forge',1,1,'online')").run();
  const engine = pathToFileURL(path.resolve('lib/active-ai-engine.js')).href;
  const source = (await readFile('lib/active-ai.ts','utf8'))
    .replace("'./servers'", "'./servers.mjs'")
    .replace("'./active-ai-engine.js'", `'${engine}'`);
  await writeFile(path.join(dir,'active-ai.mjs'),ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
  await writeFile(path.join(dir,'servers.mjs'),"export async function getPlayableServer(id){return ['vanguard','forge'].includes(id)?{id,rateMultiplier:id==='forge'?4.5:1}:null}");
  const {advanceActiveAi,readActiveAi} = await import(pathToFileURL(path.join(dir,'active-ai.mjs')));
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
  sql.prepare("INSERT INTO player_accounts VALUES ('human','vanguard')").run();
  sql.prepare('INSERT INTO player_presence VALUES (?,?,?)').run('human','vanguard',new Date(now).toISOString());
  assert.equal(await advanceActiveAi(db,'vanguard',now),10);
  assert.equal(await advanceActiveAi(db,'vanguard',now),0,'Concurrent heartbeats cannot repeat a tick.');
  assert.equal(await advanceActiveAi(db,'forge',now),0,'An inactive world cannot advance.');
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM active_ai_pilots WHERE server_id='vanguard'").get().n,10);
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM active_ai_pilots WHERE server_id='forge'").get().n,0);
  assert.equal((await readActiveAi(db,now)).length,10);
  assert.equal(await advanceActiveAi(db,'vanguard',now+46_000),10);
  assert.equal(sql.prepare("SELECT MIN(version) AS n FROM active_ai_pilots WHERE server_id='vanguard'").get().n,2);
  assert.equal(await advanceActiveAi(db,'vanguard',now+100_000),0,'Pilots stop after the human heartbeat expires.');
  assert.equal((await readActiveAi(db,now+100_000)).length,0);
  console.log('PASS: active human presence advances ten saved pilots only in that world and only once per tick.');
  console.log('PASS: pilot activity stops when human presence expires and stays out of other worlds.');
} finally { sql.close(); await rm(dir,{recursive:true,force:true}); }
