import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import ts from 'typescript';

const temp = await mkdtemp(path.join(os.tmpdir(), 'ironclad-account-test-'));
const sql = new DatabaseSync(':memory:');
try {
  for (const file of ['0000_damp_dorian_gray.sql', '0001_lying_iron_fist.sql', '0002_polite_pete_wisdom.sql', '0003_last_supernaut.sql', '0004_huge_sersi.sql', '0005_typical_slipstream.sql', '0006_yummy_starbolt.sql', '0007_broken_sharon_ventura.sql', '0008_naive_forge.sql', '0009_outstanding_proteus.sql', '0010_chunky_giant_girl.sql', '0011_sweet_jetstream.sql', '0012_wakeful_nehzno.sql', '0013_fuzzy_domino.sql', '0014_bumpy_daimon_hellstrom.sql', '0015_parched_vin_gonzales.sql']) sql.exec(await readFile('drizzle/' + file, 'utf8'));
  globalThis.__ironcladTestEnv = { ACCOUNT_IP_SALT: 'test-only-ip-salt', DB: { prepare(query) { return { query, values: [], bind(...values) { return { query, values, async first() { return sql.prepare(query).get(...values) ?? null; }, async all() { return { results: sql.prepare(query).all(...values) }; }, async run() { const result = sql.prepare(query).run(...values); return { meta: { changes: Number(result.changes) } }; } }; }, async first() { return sql.prepare(query).get() ?? null; }, async all() { return { results: sql.prepare(query).all() }; } }; }, async batch(statements) { sql.exec('BEGIN'); try { for (const statement of statements) sql.prepare(statement.query).run(...statement.values); sql.exec('COMMIT'); } catch (error) { sql.exec('ROLLBACK'); throw error; } } } };
  globalThis.__ironcladTestUser = null;
  let helper = await readFile('lib/player-account.ts', 'utf8');
  helper = helper.replace("import { env } from 'cloudflare:workers';", 'const env = globalThis.__ironcladTestEnv;');
  await writeFile(path.join(temp, 'player-account.mjs'), ts.transpileModule(helper, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  await writeFile(path.join(temp, 'servers.mjs'), ts.transpileModule((await readFile('lib/servers.ts', 'utf8')).replace("import { env } from 'cloudflare:workers';", 'const env = globalThis.__ironcladTestEnv;'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  const newspaper = (await readFile('lib/newspaper.ts', 'utf8')).replace("import { env } from 'cloudflare:workers';", 'const env = globalThis.__ironcladTestEnv;').replace("'./servers'", "'./servers.mjs'");
  await writeFile(path.join(temp, 'newspaper.mjs'), ts.transpileModule(newspaper, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  const accountIp = (await readFile('lib/account-ip.ts', 'utf8')).replace("import { env } from 'cloudflare:workers';", 'const env = globalThis.__ironcladTestEnv;');
  await writeFile(path.join(temp, 'account-ip.mjs'), ts.transpileModule(accountIp, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  let source = await readFile('app/api/account/route.ts', 'utf8');
  source = source.replace("import { env } from 'cloudflare:workers';", 'const env = globalThis.__ironcladTestEnv;')
    .replace("import { getChatGPTUser } from '../../chatgpt-auth';", 'const getChatGPTUser = async () => globalThis.__ironcladTestUser;')
    .replace("'../../../lib/player-account'", "'./player-account.mjs'")
    .replace("'../../../lib/newspaper'", "'./newspaper.mjs'")
    .replace("'../../../lib/account-ip'", "'./account-ip.mjs'");
  await writeFile(path.join(temp, 'route.mjs'), ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  const { GET, POST } = await import(pathToFileURL(path.join(temp, 'route.mjs')));
  const serverSource = (await readFile('app/api/server/route.ts', 'utf8'))
    .replace("import { env } from 'cloudflare:workers';", 'const env = globalThis.__ironcladTestEnv;')
    .replace("import { getChatGPTUser } from '../../chatgpt-auth';", 'const getChatGPTUser = async () => globalThis.__ironcladTestUser;')
    .replace("'../../../lib/player-account'", "'./player-account.mjs'")
    .replace("'../../../lib/servers'", "'./servers.mjs'")
    .replace("'../../../lib/newspaper'", "'./newspaper.mjs'");
  await writeFile(path.join(temp, 'server-route.mjs'), ts.transpileModule(serverSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  const { POST: selectServer } = await import(pathToFileURL(path.join(temp, 'server-route.mjs')));
  const request = (callsign, origin = 'https://arena.example', ip = '203.0.113.10') => new Request('https://arena.example/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, ...(ip ? { 'CF-Connecting-IP': ip } : {}) }, body: JSON.stringify({ callsign }) });
  const getRequest = (ip = '203.0.113.10') => new Request('https://arena.example/api/account', { headers: { 'CF-Connecting-IP': ip } });
  const serverRequest = (serverId, origin = 'https://arena.example') => new Request('https://arena.example/api/server', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify({ serverId }) });
  assert.equal((await GET(getRequest())).status, 401);
  assert.equal((await POST(request('ATLAS'))).status, 401);
  assert.equal((await selectServer(serverRequest('vanguard'))).status, 401);
  globalThis.__ironcladTestUser = { userId: 'pilot-a', email: 'pilot@example.com' };
  assert.equal((await selectServer(serverRequest('vanguard'))).status, 409);
  assert.equal((await POST(request('ATLAS', 'https://evil.example'))).status, 403);
  assert.equal((await POST(request('a'))).status, 400);
  assert.equal((await POST(request('A B C'))).status, 400);
  assert.deepEqual(await (await GET(getRequest())).json(), { account: null });
  assert.equal((await POST(request('NOIP', 'https://arena.example', null))).status, 503);
  let response = await POST(request('Atlas_01'));
  assert.equal(response.status, 201);
  assert.equal((await response.json()).account.callsign, 'ATLAS_01');
  assert.equal((await (await GET(getRequest())).json()).account.serverId, null);
  assert.equal((await selectServer(serverRequest('forge', 'https://evil.example'))).status, 403);
  assert.equal((await selectServer(serverRequest('unknown'))).status, 400);
  assert.equal((await selectServer(serverRequest('vanguard'))).status, 200);
  assert.equal((await (await GET(getRequest())).json()).account.serverId, 'vanguard');
  assert.equal((await selectServer(serverRequest('forge'))).status, 200);
  assert.equal((await (await GET(getRequest())).json()).account.serverId, 'forge');
  for (const [status, open] of [['online',0],['maintenance',1],['offline',1],['invalid',1]]) {
    sql.prepare('UPDATE server_settings SET status=?,is_open=? WHERE server_id=?').run(status,open,'forge');
    assert.equal((await selectServer(serverRequest('forge'))).status,409,'Previously selected unavailable server must reject entry');
    assert.equal(sql.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').get('pilot-a').server_id,'forge');
  }
  sql.prepare('UPDATE server_settings SET status=?,is_open=? WHERE server_id=?').run('online',1,'forge');
  assert.equal((await selectServer(serverRequest('forge'))).status,200);

  assert.equal((await POST(request('Different'))).status, 200);
  assert.equal((await (await GET(getRequest())).json()).account.callsign, 'ATLAS_01');
  globalThis.__ironcladTestUser = { userId: 'pilot-b', email: 'other@example.com' };
  assert.equal((await POST(request('REAPER'))).status, 409);
  assert.equal((await POST(request('atlas_01', 'https://arena.example', '198.51.100.20'))).status, 409);
  assert.equal((await (await GET(getRequest('198.51.100.20'))).json()).account, null);
  assert.equal((await selectServer(serverRequest('horizon'))).status, 409);
  response = await POST(request('REAPER', 'https://arena.example', '198.51.100.20'));
  assert.equal(response.status, 201);
  assert.equal(sql.prepare('SELECT count(*) AS count FROM player_accounts').get().count, 2);
  assert.equal(sql.prepare('SELECT count(*) AS count FROM player_activity').get().count, 4);
  assert.equal(sql.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').get('pilot-a').server_id, 'forge');
  assert.equal(sql.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').get('pilot-b').server_id, null);

  const contextSource=(await readFile('lib/play-context.ts','utf8')).replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;').replace("'./game-destinations'","'./game-destinations.mjs'");
  await writeFile(path.join(temp,'game-destinations.mjs'),ts.transpileModule(await readFile('lib/game-destinations.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
  await writeFile(path.join(temp,'play-context.mjs'),ts.transpileModule(contextSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
  const contextRoute=(await readFile('app/api/play-context/route.ts','utf8')).replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;').replace("import { getChatGPTUser } from '../../chatgpt-auth';",'const getChatGPTUser=async()=>globalThis.__ironcladTestUser;').replace("'../../../lib/player-account'","'./player-account.mjs'").replace("'../../../lib/servers'","'./servers.mjs'").replace("'../../../lib/play-context'","'./play-context.mjs'");
  await writeFile(path.join(temp,'context-route.mjs'),ts.transpileModule(contextRoute,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
  const {POST:saveContext}=await import(pathToFileURL(path.join(temp,'context-route.mjs')));
  const {getPlayContext}=await import(pathToFileURL(path.join(temp,'play-context.mjs')));
  const contextRequest=(patch={},origin='https://arena.example')=>new Request('https://arena.example/api/play-context',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({serverId:'forge',pilot:1,destination:'blacksmith',...patch})});
  globalThis.__ironcladTestUser=null;
  assert.equal((await saveContext(contextRequest())).status,401);
  globalThis.__ironcladTestUser={userId:'pilot-a',email:'test@example.com'};
  assert.equal((await saveContext(contextRequest({},'https://evil.example'))).status,403);
  for(const patch of [{pilot:-1},{pilot:3},{pilot:'1'},{destination:'//evil.example'},{destination:'constructor'},{destination:'admin'}])assert.equal((await saveContext(contextRequest(patch))).status,400);
  assert.equal((await saveContext(contextRequest({serverId:'vanguard'}))).status,409);
  assert.equal((await saveContext(contextRequest())).status,409);
  sql.prepare('INSERT INTO server_robot_saves(user_id,server_id,payload,revision,updated_at) VALUES (?,?,?,?,?)').run('pilot-a','forge','[{},{}]',1,new Date().toISOString());
  assert.equal((await saveContext(contextRequest())).status,200);
  assert.deepEqual(await getPlayContext('pilot-a','forge'),{pilot:1,destination:'blacksmith'});
  assert.equal(await getPlayContext('pilot-b','forge'),null);
  assert.equal(await getPlayContext('pilot-a','vanguard'),null);
  sql.prepare('UPDATE server_settings SET status=? WHERE server_id=?').run('maintenance','forge');
  assert.equal((await saveContext(contextRequest({pilot:2}))).status,409);
  assert.equal((await getPlayContext('pilot-a','forge')).pilot,1);
  sql.prepare('UPDATE server_settings SET status=? WHERE server_id=?').run('online','forge');
  sql.prepare('UPDATE server_robot_saves SET payload=? WHERE user_id=? AND server_id=?').run('[{}]','pilot-a','forge');
  assert.equal((await saveContext(contextRequest({pilot:2}))).status,409);
  assert.equal((await saveContext(contextRequest({pilot:0,destination:'newspaper'}))).status,200);
  sql.prepare('UPDATE player_play_context SET destination=? WHERE user_id=?').run('//evil.example','pilot-a');
  assert.deepEqual(await getPlayContext('pilot-a','forge'),{pilot:0,destination:'newspaper'});
  console.log('PASS: character context ownership, server scope, starter slots, existing-slot validation, closed-server rejection, destination allowlist and saved return context.');
  console.log('PASS: authenticated registration, callsign validation, server selection and switching, account isolation, and persistence.');
} finally { sql.close(); delete globalThis.__ironcladTestEnv; delete globalThis.__ironcladTestUser; await rm(temp, { recursive: true, force: true }); }
