const combatBalance=await readFile('public/game/combat-balance.js','utf8');
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,writeFile,mkdtemp,readdir,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';

const temp=await mkdtemp(path.join(os.tmpdir(),'ironclad-multiplayer-'));
const sql=new DatabaseSync(path.join(temp,'rooms.sqlite'));
const sources=await Promise.all(['items-engine.js','equipment-ui.js','class-system.js','pve-system.js','npc-ai.js','enemy-tiers.js','game.js','multiplayer.js'].map(file=>readFile('public/game/'+file,'utf8')));
let GET,POST;
function request(id,action,body={},origin){return new Request('https://arena.example/api/friend-room'+(action==='get'?'?code='+body.code+(body.lite?'&lite=1':''):''),{method:action==='get'?'GET':'POST',headers:{...(id?{'oai-authenticated-user-id':id}:{}),'Content-Type':'application/json',...(origin?{Origin:origin}:{})},...(action==='get'?{}:{body:JSON.stringify({action,...body})})});}
function client(id){
 const elements=new Map(),listeners={};
 const el=()=>({style:{},dataset:{},value:'',textContent:'',classList:{toggle(){},add(){},remove(){}},querySelector(){return el();},querySelectorAll(){return[];},addEventListener(){},insertAdjacentHTML(){},scrollIntoView(){}});
 const context={document:{getElementById(key){if(!elements.has(key))elements.set(key,el());return elements.get(key);},querySelectorAll(){return[];}},localStorage:{getItem(){return null;}},sessionStorage:{setItem(){},getItem(){return null;},removeItem(){}},window:{addEventListener(name,fn){(listeners[name]??=[]).push(fn);}},requestAnimationFrame(){},setTimeout(){return 1;},clearTimeout(){},structuredClone,Math:Object.create(Math),Date,AbortSignal,console,fetch:async(url,options={})=>{if(!url.startsWith('/api/friend-room'))throw Error('Unexpected write outside friendly room: '+url);const parsed=new URL(url,'https://arena.example');return options.method==='POST'?POST(request(id,JSON.parse(options.body).action,JSON.parse(options.body))):GET(request(id,'get',{code:parsed.searchParams.get('code'),lite:parsed.searchParams.get('lite')}));}};
 for(const key of ['preview','arena']){const e=el();e.getContext=()=>({});elements.set(key,e);}
 vm.createContext(context);vm.runInContext(combatBalance,context);
 for(let i=0;i<sources.length;i++)vm.runInContext(i===6?sources[i].replace("renderGarage();$('garage').inert=true;loadCloud();requestAnimationFrame(frame);",'').replaceAll('ensureItemDetailUI();',''):sources[i],context);
 return {run:code=>vm.runInContext(code,context),json:code=>JSON.parse(vm.runInContext('JSON.stringify('+code+')',context)),elements,listeners};
}
try{
 for(const [source,target] of [['lib/servers.ts','servers'],['lib/hall-of-fame.ts','hall-of-fame'],['lib/server-saves.ts','server-saves'],['lib/build-schema.ts','build-schema'],['app/api/friend-room/route.ts','route']]){
  let text=await readFile(source,'utf8');text=text.replace(/import \{\s*env\s*\} from 'cloudflare:workers';/,'const env=globalThis.__ironcladTestEnv;').replace("from 'zod'",`from '${import.meta.resolve('zod')}'`).replaceAll("'./servers'","'./servers.mjs'").replaceAll("'./hall-of-fame'","'./hall-of-fame.mjs'").replace("'../public/game/items-engine.js'",JSON.stringify(pathToFileURL(path.resolve("public/game/items-engine.js")).href)).replace("'../../../lib/server-saves'","'./server-saves.mjs'").replace("'../../../lib/build-schema'","'./build-schema.mjs'");
  await writeFile(path.join(temp,target+'.mjs'),ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
 }
 for(const file of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort())sql.exec(await readFile('drizzle/'+file,'utf8'));
 globalThis.__ironcladTestEnv={DB:{prepare(query){const statement={query,values:[],bind(...values){return {...statement,values,async first(){return sql.prepare(query).get(...values)??null;},async all(){return{results:sql.prepare(query).all(...values)};},async run(){return{meta:{changes:Number(sql.prepare(query).run(...values).changes)}};}};},async first(){return sql.prepare(query).get()??null;},async all(){return{results:sql.prepare(query).all()};}};return statement;},async batch(statements){for(const s of statements)sql.prepare(s.query).run(...s.values);}}};
 ({GET,POST}=await import(pathToFileURL(path.join(temp,'route.mjs'))));
 const host=client('host'),guest=client('guest');
 const builds=host.json('builds');
 // Fixtures come from the actual game, with a private backpack item to test redaction.
 host.run('Items.migrate(builds[1],1,{},()=>.4)');const hostBuilds=host.json('builds');
 for(const [id,server] of [['host','vanguard'],['guest','vanguard'],['third','vanguard'],['elsewhere','forge']]){
  sql.prepare('INSERT INTO player_accounts (user_id,callsign,server_id,created_at) VALUES (?,?,?,?)').run(id,id.toUpperCase(),server,new Date().toISOString());
  sql.prepare('INSERT INTO server_robot_saves (user_id,server_id,payload,revision,updated_at) VALUES (?,?,?,1,?)').run(id,server,JSON.stringify(id==='host'?hostBuilds:builds),new Date().toISOString());
 }
 assert.equal((await POST(request(null,'create',{pilot:0}))).status,401);
 assert.equal((await POST(request('host','create',{pilot:1},'https://evil.example'))).status,403);
 assert.equal((await POST(request('host','create',{pilot:4}))).status,409);
 host.run('cloudReady=true;pilot=1');await host.run("enterRoom('create')");const code=host.run('friendRoom.code');assert.match(code,/^[A-HJ-NP-Z2-9]{8}$/);
 assert.equal(host.run('friendRoom.hostBuild.name'),builds[1].name);
 assert.equal(host.run('friendRoom.hostBuild.inventoryV2.stash'),undefined);assert.equal(host.run('friendRoom.hostBuild.inventoryV2.silver'),undefined);
 assert.equal((await GET(request('third','get',{code}))).status,404);
 assert.equal((await POST(request('elsewhere','join',{code,pilot:0}))).status,409);
 host.run('startFriendMatch()');assert.equal(host.run('match.humanGuest'),false);
 host.run('update(.035)');await host.run('pollFriendRoom()');assert.equal(sql.prepare('SELECT status FROM friend_rooms WHERE code=?').get(code).status,'playing');
 guest.run('cloudReady=true;pilot=2');guest.elements.get('friendCode').value=code;await guest.run("enterRoom('join')");assert.equal(guest.run('friendRoom.guestBuild.name'),builds[2].name);
 assert.equal((await POST(request('third','join',{code,pilot:0}))).status,409);
 assert.equal((await POST(request('guest','state',{code,state:{}}))).status,403);
 assert.equal((await POST(request('guest','input',{code,input:{fire:'yes'}}))).status,400);
 // Human takes over the damaged AI seat without restoring its life.
 host.run('match.fighters[1].hp=match.fighters[1].s.hp*.5');await host.run('pollFriendRoom()');assert.equal(host.run('match.humanGuest'),true);assert.equal(host.run('match.fighters[1].hp/match.fighters[1].s.hp'),.5);
 await guest.run('pollFriendRoom()');assert.equal(guest.run('match.guest'),true);assert.equal(guest.run('match.fighters[1].b.name'),builds[2].name);
 assert.equal(host.run('match.fighters[1].s.damage'),guest.run('match.fighters[1].s.damage'));
 guest.run("keys.add('w');keys.add('f')");await guest.run('pollFriendRoom()');await host.run('pollFriendRoom()');const beforeY=host.run('match.fighters[1].y');host.run('update(.035)');assert.ok(host.run('match.fighters[1].y')<beforeY);assert.equal(host.run('match.aiTakeover'),false);
 const before=host.run('builds[pilot].combat?.consumables.repairKits??3');host.run("useConsumable(match.fighters[0],'repair',match.report[0]);useConsumable(match.fighters[1],'cell',match.report[1])");assert.equal(host.run('builds[pilot].combat?.consumables.repairKits??3'),before);assert.equal(host.run('combatFor(match.fighters[1].b).consumables.energyCells'),2);assert.equal(host.run('saveDirty'),false);
 // Guest never runs the simulation; stale controls invoke the original AI.
 const time=guest.run('match.timer');guest.run('update(.035)');assert.equal(guest.run('match.timer'),time);
 host.run('friendInputSeenAt=Date.now()-5000;update(.035)');assert.equal(host.run('match.aiTakeover'),true);
 await POST(request('guest','input',{code,input:{left:true}}));await host.run('pollFriendRoom()');host.run('update(.035)');assert.equal(host.run('match.aiTakeover'),false);
 // Server rejects unbounded snapshots, stale packets and server switching.
 const state=host.json('onlineSnapshot()');assert.equal((await POST(request('host','state',{code,state:{...state,timer:999}}))).status,400);
 assert.equal((await POST(request('host','state',{code,state}))).status,200);assert.equal((await POST(request('host','state',{code,state}))).status,409);
 sql.prepare('UPDATE player_accounts SET server_id=? WHERE user_id=?').run('forge','guest');assert.equal((await GET(request('guest','get',{code}))).status,409);sql.prepare('UPDATE player_accounts SET server_id=? WHERE user_id=?').run('vanguard','guest');
 host.run('endRound(1)');await host.run('pollFriendRoom()');await guest.run('pollFriendRoom()');assert.equal(guest.run('match.ended'),true);assert.equal(guest.elements.get('score').textContent,'VICTORY');assert.equal(sql.prepare('SELECT status FROM friend_rooms WHERE code=?').get(code).status,'finished');
 assert.equal((await POST(request('guest','input',{code,input:{fire:true}}))).status,409);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM match_history').get().n,0);
 await POST(request('host','leave',{code}));assert.equal((await (await GET(request('guest','get',{code}))).json()).status,'closed');
 host.run('leaveFriendRoom(false);start()');assert.equal(host.run('match.bot'),true);host.run('update(.035)');assert.ok(host.run('match.fighters[1].brain'));
 const expired=await (await POST(request('third','create',{pilot:0}))).json();sql.prepare('UPDATE friend_rooms SET expires_at=0 WHERE code=?').run(expired.code);assert.equal((await POST(request('guest','join',{code:expired.code,pilot:0}))).status,404);
 console.log('PASS: two authenticated clients, saved character selection, server isolation, private inventory redaction, live AI-to-player replacement, remote movement, consumables, AI takeover/reconnect, snapshots, end results, expiry and preserved solo AI.');
}finally{sql.close();delete globalThis.__ironcladTestEnv;await rm(temp,{recursive:true,force:true});}
