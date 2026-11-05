import assert from 'node:assert/strict';
import { readFile, readdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import ts from 'typescript';

const temp = await mkdtemp(path.join(os.tmpdir(), 'ironclad-admin-test-'));
const db = new DatabaseSync(':memory:');
try {
  for (const file of (await readdir('drizzle')).filter(file => file.endsWith('.sql')).sort()) db.exec(await readFile('drizzle/' + file, 'utf8'));
  globalThis.__ironcladTestEnv = { ADMIN_USER_IDS: 'admin-a', DB: { prepare(query) { return { query, values: [], bind(...values) { return { query, values, async first() { return db.prepare(query).get(...values) ?? null; }, async all() { return { results: db.prepare(query).all(...values) }; }, async run() { const result = db.prepare(query).run(...values); return { meta: { changes: Number(result.changes) } }; } }; }, async first() { return db.prepare(query).get() ?? null; }, async all() { return { results: db.prepare(query).all() }; } }; }, async batch(statements) { db.exec('BEGIN'); try { const results=statements.map(statement=>{const result=db.prepare(statement.query).run(...statement.values);return{meta:{changes:Number(result.changes)}};}); db.exec('COMMIT'); return results; } catch (error) { db.exec('ROLLBACK'); throw error; } } } };
  globalThis.__ironcladTestUser = null;
  const serversSource = (await readFile('lib/servers.ts', 'utf8')).replace("import { env } from 'cloudflare:workers';", 'const env=globalThis.__ironcladTestEnv;');
  await writeFile(path.join(temp, 'servers.mjs'), ts.transpileModule(serversSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  const adminSource = (await readFile('lib/admin.ts', 'utf8')).replace("import { env } from 'cloudflare:workers';", 'const env=globalThis.__ironcladTestEnv;');
  await writeFile(path.join(temp, 'admin.mjs'), ts.transpileModule(adminSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  const permissions=await import(pathToFileURL(path.join(temp,'admin.mjs')));
  assert.equal(permissions.getAdminRole('admin-a'),'owner');assert.equal(permissions.getAdminRole('pilot-a'),null);
  for(const permission of permissions.adminPermissions){assert.equal(permissions.hasAdminPermission('admin-a',permission),true);assert.equal(permissions.hasAdminPermission('pilot-a',permission),false);}
  const auditSource=(await readFile('lib/admin-audit.ts','utf8')).replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;');
  await writeFile(path.join(temp,'admin-audit.mjs'),ts.transpileModule(auditSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
  const routeSource = (await readFile('app/api/admin/servers/route.ts', 'utf8'))
    .replace("import { env } from 'cloudflare:workers';", 'const env=globalThis.__ironcladTestEnv;')
    .replace("from 'zod'", `from '${import.meta.resolve('zod')}'`)
    .replace("import { getChatGPTUser } from '../../../chatgpt-auth';", 'const getChatGPTUser=async()=>globalThis.__ironcladTestUser;')
    .replace("'../../../../lib/admin'", "'./admin.mjs'")
    .replace("'../../../../lib/servers'", "'./servers.mjs'")
    .replace("'../../../../lib/admin-audit'", "'./admin-audit.mjs'");
  await writeFile(path.join(temp, 'route.mjs'), ts.transpileModule(routeSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  const { PUT } = await import(pathToFileURL(path.join(temp, 'route.mjs')));
  const records = [
    { id:'vanguard', number:'01', name:'Vanguard Prime', motto:'Hold the line.', description:'Primary combat server.', status:'online', isOpen:true },
    { id:'forge', number:'02', name:'The Forge', motto:'Built under heat.', description:'Crafting world.', status:'maintenance', isOpen:false },
    { id:'horizon', number:'03', name:'Horizon', motto:'Beyond the frontier.', description:'Exploration world.', status:'offline', isOpen:false },
  ];
  const request = (body, origin='https://arena.example') => new Request('https://arena.example/api/admin/servers', { method:'PUT', headers:{ 'Content-Type':'application/json', Origin:origin }, body:JSON.stringify(body) });
  assert.equal((await PUT(request({ servers:records }))).status, 401);
  globalThis.__ironcladTestUser = { userId:'pilot-a' };
  assert.equal((await PUT(request({ servers:records }))).status, 403);
  globalThis.__ironcladTestUser = { userId:'admin-a' };
  assert.equal((await PUT(request({ servers:records }, 'https://evil.example'))).status, 403);
  assert.equal((await PUT(request({ servers:[] }))).status, 400);
  assert.equal((await PUT(request({ servers:Array.from({ length:25 }, (_, index) => ({ ...records[0], id:`server-${index}`, number:String(index + 1) })) }))).status, 400);
  const saved = await PUT(request({ servers:records })); assert.equal(saved.status, 200);
  assert.equal(db.prepare('SELECT name FROM server_settings WHERE server_id=?').get('vanguard').name, 'Vanguard Prime');
  assert.equal(db.prepare('SELECT is_open FROM server_settings WHERE server_id=?').get('forge').is_open, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM admin_audit_logs WHERE action='server.settings.update' AND actor_user_id='admin-a'").get().count,1);
  const { getServers } = await import(pathToFileURL(path.join(temp, 'servers.mjs')));
  const configured = await getServers();
  assert.equal(configured[0].name, 'Vanguard Prime'); assert.equal(configured[1].status, 'maintenance'); assert.equal(configured[1].isOpen, false);
  const announcementSource = (await readFile('app/api/admin/announcements/route.ts', 'utf8'))
    .replace("import { env } from 'cloudflare:workers';", 'const env=globalThis.__ironcladTestEnv;')
    .replace("from 'zod'", `from '${import.meta.resolve('zod')}'`)
    .replace("import { getChatGPTUser } from '../../../chatgpt-auth';", 'const getChatGPTUser=async()=>globalThis.__ironcladTestUser;')
    .replace("'../../../../lib/admin'", "'./admin.mjs'")
    .replace("'../../../../lib/servers'", "'./servers.mjs'")
    .replace("'../../../../lib/admin-audit'", "'./admin-audit.mjs'");
  await writeFile(path.join(temp, 'announcements-route.mjs'), ts.transpileModule(announcementSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  const { POST: publish, DELETE: removeNotice } = await import(pathToFileURL(path.join(temp, 'announcements-route.mjs')));
  const noticeRequest = (method, body, origin='https://arena.example') => new Request('https://arena.example/api/admin/announcements', { method, headers:{ 'Content-Type':'application/json', Origin:origin }, body:JSON.stringify(body) });
  globalThis.__ironcladTestUser = null;
  assert.equal((await publish(noticeRequest('POST',{serverId:null,title:'Maintenance',body:'All worlds are online.'}))).status,401);
  globalThis.__ironcladTestUser = { userId:'pilot-a' };
  assert.equal((await publish(noticeRequest('POST',{serverId:null,title:'Maintenance',body:'All worlds are online.'}))).status,403);
  globalThis.__ironcladTestUser = { userId:'admin-a' };
  assert.equal((await publish(noticeRequest('POST',{serverId:null,title:'Maintenance',body:'All worlds are online.'},'https://evil.example'))).status,403);
  assert.equal((await publish(noticeRequest('POST',{serverId:'fake-world',title:'Maintenance',body:'All worlds are online.'}))).status,400);
  const published = await publish(noticeRequest('POST',{serverId:'vanguard',title:'Season update',body:'New arena route is available.'}));
  assert.equal(published.status,201);
  const publishedId = (await published.json()).announcement.id;
  assert.equal(db.prepare('SELECT server_id FROM server_announcements WHERE id=?').get(publishedId).server_id,'vanguard');
  assert.equal((await removeNotice(noticeRequest('DELETE',{id:publishedId}))).status,200);
  assert.equal(db.prepare('SELECT count(*) AS count FROM server_announcements WHERE id=?').get(publishedId).count,0);
  assert.deepEqual(db.prepare("SELECT action FROM admin_audit_logs WHERE target_id=? ORDER BY occurred_at").all(publishedId).map(row=>row.action),['announcement.publish','announcement.delete']);
  const {readAdminAudit,adminAuditStatement}=await import(pathToFileURL(path.join(temp,'admin-audit.mjs')));
  const auditView=await readAdminAudit({query:'Season update'});assert.equal(auditView.entries.length,2);assert.equal(auditView.entries.every(entry=>entry.actorUserId==='admin-a'),true);
  assert.equal((await readAdminAudit({query:'%'})).entries.length,0);await assert.rejects(()=>readAdminAudit({action:'permission.escalate'}),/action is invalid/);
  const auditCount=db.prepare('SELECT COUNT(*) AS count FROM admin_audit_logs').get().count;
  await globalThis.__ironcladTestEnv.DB.batch([globalThis.__ironcladTestEnv.DB.prepare('UPDATE server_settings SET name=name WHERE server_id=?').bind('missing-world'),adminAuditStatement(globalThis.__ironcladTestEnv.DB,{actorUserId:'admin-a',action:'item.test_grant',targetType:'character',targetId:'missing',summary:'Must not be written.',requirePreviousChange:true})]);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM admin_audit_logs').get().count,auditCount);
  const notesRouteSource=(await readFile('app/api/admin/users/notes/route.ts','utf8'))
    .replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;')
    .replace("from 'zod'",`from '${import.meta.resolve('zod')}'`)
    .replace("import { getChatGPTUser } from '../../../../chatgpt-auth';",'const getChatGPTUser=async()=>globalThis.__ironcladTestUser;')
    .replace("'../../../../../lib/admin'","'./admin.mjs'")
    .replace("'../../../../../lib/admin-audit'","'./admin-audit.mjs'");
  await writeFile(path.join(temp,'notes-route.mjs'),ts.transpileModule(notesRouteSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
  const {POST:addNote,DELETE:deleteNote}=await import(pathToFileURL(path.join(temp,'notes-route.mjs')));
  const noteRequest=(method,body,origin='https://arena.example')=>new Request('https://arena.example/api/admin/users/notes',{method,headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)});
  db.prepare('INSERT INTO player_accounts(user_id,callsign,created_at) VALUES(?,?,?)').run('note-target','NOTED',new Date().toISOString());
  globalThis.__ironcladTestUser=null;assert.equal((await addNote(noteRequest('POST',{targetUserId:'note-target',body:'Support context.'}))).status,401);
  globalThis.__ironcladTestUser={userId:'pilot-a'};assert.equal((await addNote(noteRequest('POST',{targetUserId:'note-target',body:'Support context.'}))).status,403);
  globalThis.__ironcladTestUser={userId:'admin-a'};assert.equal((await addNote(noteRequest('POST',{targetUserId:'note-target',body:'Support context.'},'https://evil.example'))).status,403);
  assert.equal((await addNote(noteRequest('POST',{targetUserId:'missing',body:'Support context.'}))).status,404);
  const noteResponse=await addNote(noteRequest('POST',{targetUserId:'note-target',body:'Support context.'}));assert.equal(noteResponse.status,201);
  const noteId=(await noteResponse.json()).note.id;assert.equal(db.prepare('SELECT body FROM admin_account_notes WHERE id=?').get(noteId).body,'Support context.');
  assert.equal((await deleteNote(noteRequest('DELETE',{id:noteId}))).status,200);assert.equal(db.prepare('SELECT count(*) AS count FROM admin_account_notes WHERE id=?').get(noteId).count,0);
  assert.deepEqual(db.prepare("SELECT action FROM admin_audit_logs WHERE target_id='note-target' ORDER BY occurred_at,id").all().map(row=>row.action),['account.note.create','account.note.delete']);
  assert.ok(db.prepare('SELECT online_since FROM server_settings WHERE server_id=?').get('vanguard').online_since);
  assert.equal(db.prepare('SELECT online_since FROM server_settings WHERE server_id=?').get('forge').online_since, null);
  const statusSource = (await readFile('lib/admin-status.ts', 'utf8')).replace("import { env } from 'cloudflare:workers';", 'const env=globalThis.__ironcladTestEnv;');
  await writeFile(path.join(temp, 'admin-status.mjs'), ts.transpileModule(statusSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  db.prepare('INSERT INTO player_presence (user_id,server_id,last_seen) VALUES (?,?,?)').run('online-a','vanguard',new Date().toISOString());
  db.prepare('INSERT INTO player_presence (user_id,server_id,last_seen) VALUES (?,?,?)').run('stale-a','vanguard','2020-01-01T00:00:00.000Z');
  const { getAdminStatus } = await import(pathToFileURL(path.join(temp, 'admin-status.mjs')));
  const liveStatus = await getAdminStatus();
  assert.equal(liveStatus.playersOnline, 1); assert.equal(liveStatus.servers.find(server => server.id === 'vanguard').playersOnline, 1);
  const fourth = { id:'citadel', number:'04', name:'Citadel', motto:'Stand together.', description:'A fourth independent world.', status:'offline', isOpen:false };
  assert.equal((await PUT(request({ servers:[...records, fourth] }))).status, 400);
  assert.equal((await getServers()).length, 3);
  db.prepare('INSERT INTO player_accounts (user_id,callsign,server_id,created_at) VALUES (?,?,?,?)').run('pilot-citadel','CITADEL','citadel',new Date().toISOString());
  assert.equal((await PUT(request({ servers:[records[0]] }))).status, 400);
  assert.equal((await PUT(request({ servers:[records[0],records[1],fourth] }))).status, 409);
  assert.equal((await getServers()).length, 3);
  assert.equal(db.prepare('SELECT count(*) AS count FROM player_accounts WHERE server_id=?').get('citadel').count, 1);
  const original = await getServers();
  assert.deepEqual(original.map(server => server.mode), ['seasonal','blitz','eternal']);
  assert.deepEqual(original.map(server => server.roundNumber), [1,1,1]);
  assert.deepEqual(original.map(server => server.rateMultiplier), [1,4.5,1]);
  db.prepare('INSERT INTO player_accounts (user_id,callsign,server_id,created_at) VALUES (?,?,?,?)').run('pilot-old','ARCHIVED','forge',new Date().toISOString());
  db.prepare("UPDATE server_settings SET cycle_started_at=?,cycle_ends_at=? WHERE mode IN ('seasonal','blitz')").run(Date.now()-400*86400000,Date.now()-1000);
  const rolled = await getServers();
  assert.deepEqual(rolled.map(server => server.mode), ['seasonal','blitz','eternal']);
  assert.equal(rolled.length, 3);
  assert.notEqual(rolled[0].id, 'vanguard');
  assert.notEqual(rolled[1].id, 'forge');
  assert.equal(rolled[2].id, 'horizon');
  assert.deepEqual(rolled.map(server => server.roundNumber), [2,2,1]);
  assert.equal(db.prepare('SELECT is_active FROM server_settings WHERE server_id=?').get('forge').is_active, 0);
  assert.equal(db.prepare('SELECT round_number FROM hall_of_fame_archives WHERE world_id=?').get('forge').round_number, 1);
  assert.equal(db.prepare('SELECT entry_count FROM hall_of_fame_archives WHERE world_id=?').get('forge').entry_count, 0);
  assert.equal(db.prepare('SELECT count(*) AS count FROM player_accounts WHERE server_id=?').get('forge').count, 1);
  assert.deepEqual((await getServers()).map(server => server.id), rolled.map(server => server.id));
  console.log('PASS: administrator authorization, exactly-three validation, fixed modes, preserved server data, live presence, uptime state, and entry availability.');
} finally { db.close(); delete globalThis.__ironcladTestEnv; delete globalThis.__ironcladTestUser; await rm(temp, { recursive:true, force:true }); }
