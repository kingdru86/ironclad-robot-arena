import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { sessionGate, IDLE_MS } from '../lib/idle-session.js';

const temp = await mkdtemp(path.join(os.tmpdir(), 'ironclad-credentials-'));
const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
const cryptoImpl = globalThis.crypto;
let passwordDerivationStages = 0;
const boundedSubtle = new Proxy(cryptoImpl.subtle, { get(target, property) {
  if (property === 'deriveBits') return (algorithm, ...args) => {
    assert.ok(algorithm.iterations <= 100_000, 'Password hashing must fit the production Workers limit');
    passwordDerivationStages++;
    return target.deriveBits(algorithm, ...args);
  };
  const value = Reflect.get(target, property, target);
  return typeof value === 'function' ? value.bind(target) : value;
} });
Object.defineProperty(globalThis, 'crypto', { configurable: true, value: new Proxy(cryptoImpl, { get(target, property) {
  if (property === 'subtle') return boundedSubtle;
  const value = Reflect.get(target, property, target);
  return typeof value === 'function' ? value.bind(target) : value;
} }) });
const sql = new DatabaseSync(':memory:');
sql.exec(`
 CREATE TABLE player_accounts(user_id TEXT PRIMARY KEY,callsign TEXT NOT NULL UNIQUE,ip_hash TEXT,ip_slot INTEGER NOT NULL DEFAULT 1,server_id TEXT,created_at TEXT NOT NULL,cell_number INTEGER UNIQUE,UNIQUE(ip_hash,ip_slot));
 CREATE TABLE player_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,last_activity INTEGER NOT NULL,created_at INTEGER NOT NULL,revoked INTEGER NOT NULL DEFAULT 0,auth_method TEXT NOT NULL DEFAULT 'chatgpt');
 CREATE TABLE player_credentials(user_id TEXT PRIMARY KEY,username TEXT NOT NULL UNIQUE,email TEXT NOT NULL UNIQUE,password_salt TEXT NOT NULL,password_hash TEXT NOT NULL,password_iterations INTEGER NOT NULL,created_at TEXT NOT NULL);
 CREATE TABLE credential_attempts(key TEXT PRIMARY KEY,attempts INTEGER NOT NULL,window_started INTEGER NOT NULL);
 CREATE TABLE server_robot_saves(user_id TEXT NOT NULL,server_id TEXT NOT NULL,payload TEXT NOT NULL,revision INTEGER NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(user_id,server_id));
`);
const db = {
  prepare(query) { return { bind(...values) { return {
    async first() { return sql.prepare(query).get(...values) ?? null; },
    async run() { return { meta: { changes: Number(sql.prepare(query).run(...values).changes) } }; },
  }; } }; },
  async batch(statements) { sql.exec('BEGIN'); try { const results = []; for (const statement of statements) results.push(await statement.run()); sql.exec('COMMIT'); return results; } catch (error) { sql.exec('ROLLBACK'); throw error; } },
};
globalThis.__credentialTestEnv = { DB: db, ACCOUNT_IP_LIMIT: 2 };
globalThis.__credentialTestUser = null;
const compile = async (sourcePath, outputName, replacements) => {
  let source = await readFile(sourcePath, 'utf8');
  for (const [before, after] of replacements) { assert.ok(source.includes(before), `Missing test import: ${before}`); source = source.replace(before, after); }
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  await writeFile(path.join(temp, outputName), output);
  return pathToFileURL(path.join(temp, outputName)).href;
};
try {
  const passwordModule = await compile('lib/password-auth.ts', 'password-auth.mjs', []);
  const shared = [
    ["import { env } from 'cloudflare:workers';", 'const env = globalThis.__credentialTestEnv;'],
    ["import { registrationIpHash } from '../../../../lib/account-ip';", "const registrationIpHash = async headers => headers.get('cf-connecting-ip');"],
    ["from '../../../../lib/password-auth';", "from './password-auth.mjs';"],
  ];
  const registerModule = await compile('app/api/credentials/register/route.ts', 'register.mjs', [
    ...shared,
    ["import { getChatGPTUser } from '../../../chatgpt-auth';", 'const getChatGPTUser = async () => globalThis.__credentialTestUser;'],
    ["import { getPlayerAccount } from '../../../../lib/player-account';", "const getPlayerAccount = async userId => { const row = sql.prepare('SELECT callsign,cell_number,server_id,created_at FROM player_accounts WHERE user_id=?').get(userId); return row ? { callsign:row.callsign,cellNumber:String(row.cell_number),serverId:row.server_id,createdAt:row.created_at } : null; };".replace('sql.prepare', 'globalThis.__credentialSql.prepare')],
    ["import { recordActivity } from '../../../../lib/newspaper';", 'const recordActivity = async () => {};'],
  ]);
  const loginModule = await compile('app/api/credentials/login/route.ts', 'login.mjs', shared);
  globalThis.__credentialSql = sql;
  const { POST: register } = await import(registerModule);
  const { POST: login } = await import(loginModule);
  const request = (route, body, ip = '203.0.113.10', origin = 'https://arena.test') => new Request(`https://arena.test/api/credentials/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, 'CF-Connecting-IP': ip }, body: JSON.stringify(body) });
  const password = 'a long unique pilot password';
  assert.equal((await register(request('register', { username: 'Atlas_01', email: 'atlas@example.com', password }, '203.0.113.10', 'https://evil.test'))).status, 403);
  assert.equal((await register(request('register', { username: 'Atlas_01', email: 'atlas@example.com', password: 'short' }))).status, 400);
  const created = await register(request('register', { username: 'Atlas_01', email: 'atlas@example.com', password }));
  assert.equal(created.status, 201);
  assert.equal(passwordDerivationStages, 6);
  const createdCookie = created.headers.get('set-cookie').split(';')[0];
  const player = sql.prepare('SELECT user_id,callsign,cell_number FROM player_accounts').get();
  assert.equal(player.callsign, 'ATLAS_01');
  assert.equal(player.cell_number, 1000000);
  assert.ok(player.user_id.startsWith('local:'));
  assert.notEqual(sql.prepare('SELECT password_hash FROM player_credentials').get().password_hash, password);
  assert.equal((await register(request('register', { username: 'Other', email: 'atlas@example.com', password }, '198.51.100.20'))).status, 409);
  const admitted = await sessionGate(new Request('https://arena.test/api/builds', { headers: { Cookie: createdCookie } }), db, forwarded => {
    assert.equal(forwarded.headers.get('oai-authenticated-user-id'), player.user_id);
    assert.equal(forwarded.headers.get('oai-authenticated-user-email'), 'atlas@example.com');
    return new Response('ok');
  });
  assert.equal(admitted.status, 200);
  for (let i = 0; i < 8; i++) assert.equal((await login(request('login', { identifier: 'Atlas_01', password: 'wrong password long enough' }))).status, 401);
  assert.equal((await login(request('login', { identifier: 'Atlas_01', password }))).status, 429);
  sql.prepare('UPDATE credential_attempts SET window_started=?').run(Date.now() - 16 * 60_000);
  const signedIn = await login(request('login', { identifier: 'atlas@example.com', password }));
  assert.equal(signedIn.status, 200);
  assert.ok(signedIn.headers.get('set-cookie').includes('HttpOnly'));
  const sessionCookie = signedIn.headers.get('set-cookie').split(';')[0];
  const expired = await sessionGate(new Request('https://arena.test/api/builds', { headers: { Cookie: sessionCookie } }), db, () => new Response('wrong'), Date.now() + IDLE_MS + 1);
  assert.equal(expired.status, 401);
  globalThis.__credentialTestUser = { userId: 'provider-123', email: 'linked@example.com' };
  sql.prepare('INSERT INTO player_accounts(user_id,callsign,ip_hash,created_at) VALUES (?,?,?,?)').run('provider-123', 'EXISTING', '198.51.100.50', new Date().toISOString());
  sql.prepare('INSERT INTO server_robot_saves(user_id,server_id,payload,revision,updated_at) VALUES (?,?,?,?,?)').run('provider-123', 'forge', '{}', 1, new Date().toISOString());
  const linked = await register(request('register', { username: 'Linked_01', email: 'linked@example.com', password }, '198.51.100.50'));
  assert.equal(linked.status, 201);
  assert.equal((await linked.json()).linked, true);
  assert.equal(sql.prepare('SELECT user_id FROM player_credentials WHERE username=?').get('linked_01').user_id, 'provider-123');
  assert.equal(sql.prepare('SELECT count(*) AS count FROM player_accounts').get().count, 2);
  globalThis.__credentialTestUser = null;
  const linkedLogin = await login(request('login', { identifier: 'Linked_01', password }, '198.51.100.50'));
  assert.equal(linkedLogin.status, 200);
  const linkedCookie = linkedLogin.headers.get('set-cookie').split(';')[0];
  await sessionGate(new Request('https://arena.test/api/builds', { headers: { Cookie: linkedCookie } }), db, forwarded => {
    const id = forwarded.headers.get('oai-authenticated-user-id');
    assert.equal(id, 'provider-123');
    assert.ok(sql.prepare('SELECT payload FROM server_robot_saves WHERE user_id=?').get(id));
    return new Response('ok');
  });
  const household = await register(request('register', { username: 'Housemate', email: 'housemate@example.com', password }));
  assert.equal(household.status, 201);
  assert.equal(sql.prepare('SELECT ip_slot FROM player_accounts WHERE callsign=?').get('HOUSEMATE').ip_slot, 2);
  const overLimit = await register(request('register', { username: 'ThirdPilot', email: 'third@example.com', password }));
  assert.equal(overLimit.status, 409);
  assert.match((await overLimit.json()).error, /2-account registration limit/);
  delete globalThis.__credentialTestEnv.ACCOUNT_IP_LIMIT;
  assert.equal((await register(request('register', { username: 'HostedOne', email: 'hosted@example.com', password }, '192.0.2.11'))).status, 201);
  assert.equal((await register(request('register', { username: 'HostedTwo', email: 'hosted2@example.com', password }, '192.0.2.11'))).status, 409);
  console.log('PASS: credential registration, salted password storage, login throttling, password sessions, expiry, and linking to existing saves.');
} finally { sql.close(); Object.defineProperty(globalThis, 'crypto', originalCrypto); delete globalThis.__credentialTestEnv; delete globalThis.__credentialTestUser; delete globalThis.__credentialSql; await rm(temp, { recursive: true, force: true }); }
