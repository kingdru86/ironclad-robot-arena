import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import ts from 'typescript';

const temp = await mkdtemp(path.join(os.tmpdir(), 'ironclad-news-test-'));
const db = new DatabaseSync(':memory:');
try {
  for (const file of ['0000_damp_dorian_gray.sql', '0001_lying_iron_fist.sql', '0002_polite_pete_wisdom.sql', '0003_last_supernaut.sql', '0004_huge_sersi.sql', '0005_typical_slipstream.sql', '0006_yummy_starbolt.sql', '0007_broken_sharon_ventura.sql', '0008_naive_forge.sql', '0009_outstanding_proteus.sql', '0010_chunky_giant_girl.sql', '0011_sweet_jetstream.sql', '0012_wakeful_nehzno.sql', '0013_fuzzy_domino.sql']) db.exec(await readFile('drizzle/' + file, 'utf8'));
  globalThis.__ironcladTestEnv = { DB: { prepare(query) { return { query, values: [], bind(...values) { return { query, values, async first() { return db.prepare(query).get(...values) ?? null; }, async all() { return { results: db.prepare(query).all(...values) }; }, async run() { const result = db.prepare(query).run(...values); return { meta: { changes: Number(result.changes) } }; } }; }, async first() { return db.prepare(query).get() ?? null; }, async all() { return { results: db.prepare(query).all() }; } }; }, async batch(statements) { db.exec('BEGIN'); try { for (const statement of statements) db.prepare(statement.query).run(...statement.values); db.exec('COMMIT'); } catch (error) { db.exec('ROLLBACK'); throw error; } } } };
  await writeFile(path.join(temp, 'servers.mjs'), ts.transpileModule((await readFile('lib/servers.ts', 'utf8')).replace("import { env } from 'cloudflare:workers';", 'const env = globalThis.__ironcladTestEnv;'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  const source = (await readFile('lib/newspaper.ts', 'utf8')).replace("import { env } from 'cloudflare:workers';", 'const env = globalThis.__ironcladTestEnv;').replace("'./servers'", "'./servers.mjs'");
  await writeFile(path.join(temp, 'newspaper.mjs'), ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  const { recordActivity, getNewspaperActivity } = await import(pathToFileURL(path.join(temp, 'newspaper.mjs')));
  await recordActivity('pilot-a', 'income', 'Sold equipment', 'Iron Gauntlets', 45, 'vanguard');
  await recordActivity('pilot-a', 'equipment', 'Deposited equipment', 'Iron Gauntlets', null, 'vanguard');
  await recordActivity('pilot-a', 'income', 'Forge sale', 'Forge-only gear', 900, 'forge');
  await recordActivity('pilot-a', 'account', 'Pilot account registered', 'Global account event');
  await recordActivity('pilot-b', 'income', 'Sold equipment', 'Other gear', 999, 'vanguard');
  const summary = { mode: 'hunt', enemyTier: 'world', robots: [{ name: 'ATLAS' }, { name: 'SENTINEL' }], winner: 0, score: [1, 0] };
  db.prepare('INSERT INTO match_history (id,user_id,server_id,summary,replay,created_at) VALUES (?,?,?,?,?,?)').run('match-1', 'pilot-a', 'vanguard', JSON.stringify(summary), '[]', new Date().toISOString());
  db.prepare('INSERT INTO match_history (id,user_id,server_id,summary,replay,created_at) VALUES (?,?,?,?,?,?)').run('match-2', 'pilot-a', 'forge', JSON.stringify(summary), '[]', new Date().toISOString());
  const paper = await getNewspaperActivity('pilot-a', 'vanguard');
  assert.equal(paper.fightCount, 1);
  assert.equal(paper.income, 45);
  assert.equal(paper.events.length, 4);
  assert.ok(paper.events.some(event => event.title === 'ATLAS defeated SENTINEL' && event.detail.includes('WORLD')));
  assert.ok(paper.events.some(event => event.category === 'fight' && event.detail.includes('VANGUARD')));
  assert.ok(paper.events.every(event => !event.detail.includes('Other gear')));
  assert.ok(paper.events.every(event => !event.detail.includes('Forge-only gear')));
  const other = await getNewspaperActivity('pilot-b', 'vanguard');
  assert.equal(other.fightCount, 0);
  assert.equal(other.income, 999);
  console.log('PASS: personal fight history, recorded income, equipment activity, and account isolation.');
} finally { db.close(); delete globalThis.__ironcladTestEnv; await rm(temp, { recursive: true, force: true }); }
