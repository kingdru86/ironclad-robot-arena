import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('social dock is server-side gated by authenticated identity',()=>{
 const layout=read('app/layout.tsx');
 assert.match(layout,/await getChatGPTUser\(\)/);
 assert.match(layout,/\{user \? <SocialDock\/> : null\}/);
 const client=read('app/social-dock.tsx');
 assert.match(client,/if\(!authenticated\)return null/);
});

test('social write endpoints independently verify authentication and origin',()=>{
 for(const path of ['app/api/social/route.ts','app/api/social/friends/route.ts']){
  const source=read(path);
  assert.match(source,/await getChatGPTUser\(\)/);
  assert.match(source,/request.headers.get\('Origin'\)/);
  assert.match(source,/status:401|\},401\)/);
 }
});

test('DM messages only address the requesting user and server chat is world-scoped',()=>{
 const source=read('app/api/social/route.ts');
 assert.match(source,/m.sender_id=\? AND m.recipient_id=\?/);
 assert.match(source,/m.scope='server' AND m.server_id=\?/);
 assert.match(source,/m.scope='dm' AND \(m.sender_id=\? OR m.recipient_id=\?\)/);
 assert.match(source,/social_read_state/);
});

test('migration contains unique friend and read-state identities',()=>{
 const sql=read('drizzle/0030_authenticated_social_dock.sql');
 assert.match(sql,/PRIMARY KEY \(`requester_id`,`receiver_id`\)/);
 assert.match(sql,/PRIMARY KEY \(`user_id`,`channel`\)/);
 assert.match(sql,/`recipient_id` text/);
});

test('design record distinguishes guest pages and real combat mechanics from mockups',()=>{
 const doc=read('docs/IRONCLAD-VISUAL-DESIGN-REFERENCE.md');
 assert.match(doc,/Guest pages \*\*must not render the Social Dock\*\*/);
 assert.match(doc,/server-authoritative text-based/);
 assert.match(doc,/Mockup numbers are illustration only/);
});
