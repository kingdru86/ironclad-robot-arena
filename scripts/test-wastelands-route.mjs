import assert from 'node:assert/strict';
import {readFile,readdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';

const temp=await mkdtemp(path.join(os.tmpdir(),'ironclad-wastelands-route-'));
let sql;
try{
 const compile=async(name,source)=>writeFile(path.join(temp,name),ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
 await compile('wastelands.mjs',await readFile('lib/wastelands.ts','utf8'));
 await writeFile(path.join(temp,'server-saves.mjs'),`export async function getSelectedServerSave(userId){const db=globalThis.__ironcladTestEnv.DB;const account=await db.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').bind(userId).first();const serverId=account?.server_id??null;return{serverId,save:serverId?await db.prepare('SELECT payload,revision FROM server_robot_saves WHERE user_id=? AND server_id=?').bind(userId,serverId).first():null};}`);
 await writeFile(path.join(temp,'play-context.mjs'),`export async function getPlayContext(userId,serverId){return globalThis.__ironcladTestEnv.DB.prepare('SELECT pilot FROM player_play_context WHERE user_id=? AND server_id=?').bind(userId,serverId).first();}`);
 await writeFile(path.join(temp,'servers.mjs'),`export async function getPlayableServer(id){return id==='vanguard'?{id}:null;}`);
 const source=(await readFile('app/api/wastelands/route.ts','utf8'))
  .replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;')
  .replace("'../../../lib/server-saves'","'./server-saves.mjs'")
  .replace("'../../../lib/play-context'","'./play-context.mjs'")
  .replace("'../../../lib/servers'","'./servers.mjs'")
  .replace("'../../../lib/wastelands'","'./wastelands.mjs'");
 await compile('route.mjs',source);
 sql=new DatabaseSync(path.join(temp,'wastelands.sqlite'));
 for(const file of (await readdir('drizzle')).filter(file=>/^\d{4}_.*\.sql$/.test(file)).sort())sql.exec(await readFile(path.join('drizzle',file),'utf8'));
 const db={
  prepare(query){return{query,values:[],bind(...values){return{query,values,
   async first(){return sql.prepare(query).get(...values)??null;},
   async all(){return{results:sql.prepare(query).all(...values)};},
   async run(){return{meta:{changes:Number(sql.prepare(query).run(...values).changes)}};}};}};},
  async batch(statements){sql.exec('BEGIN');try{const results=statements.map(s=>({meta:{changes:Number(sql.prepare(s.query).run(...s.values).changes)}}));sql.exec('COMMIT');return results;}catch(error){sql.exec('ROLLBACK');throw error;}}
 };
 globalThis.__ironcladTestEnv={DB:db};
 const {GET,POST}=await import(pathToFileURL(path.join(temp,'route.mjs')));
 const now=new Date().toISOString();
 for(const user of ['scout-a','scout-b']){
  sql.prepare('INSERT INTO player_accounts(user_id,callsign,server_id,created_at) VALUES(?,?,?,?)').run(user,user.toUpperCase(),'vanguard',now);
  sql.prepare('INSERT INTO server_robot_saves(user_id,server_id,payload,revision,updated_at) VALUES(?,?,?,?,?)').run(user,'vanguard',JSON.stringify([{publicCharacterId:crypto.randomUUID(),name:user,progression:{level:1}}]),1,now);
  sql.prepare('INSERT INTO player_play_context(user_id,server_id,pilot,destination,updated_at) VALUES(?,?,?,?,?)').run(user,'vanguard',0,'wastelands',now);
 }
 sql.prepare('INSERT INTO wasteland_locations(id,server_id,name,region,kind,description,minimum_level,discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run('site-one','vanguard','Old Relay','outskirts','hidden-facility','A derelict relay.',1,10000,'published','global','never',now,now,'owner');
 const request=(user,method,body,serverId='vanguard')=>new Request('https://arena.example/api/wastelands?serverId='+serverId,{method,headers:{'oai-authenticated-user-id':user,...(method==='POST'?{Origin:'https://arena.example','Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify({...body,serverId})}:{})});
 const post=async(user,body,serverId)=>{const response=await POST(request(user,'POST',body,serverId));return{status:response.status,data:await response.json()};};
 const get=async(user,serverId)=>{const response=await GET(request(user,'GET',null,serverId));return{status:response.status,data:await response.json()};};
 assert.equal((await get('')).status,401,'Guests cannot read private expedition records.');
 assert.equal((await post('',{action:'explore',region:'outskirts'})).status,401,'Guests cannot record discoveries.');
 assert.equal((await get('scout-a')).data.discoveries.length,0);
 assert.equal((await post('scout-a',{action:'explore',region:'scrapyard'})).status,403,'Region gate must use saved level.');
 assert.equal((await post('scout-a',{action:'explore',region:'outskirts'},'forge')).status,409,'Stale server tab cannot explore another world.');
 const first=await post('scout-a',{action:'explore',region:'outskirts'});
 assert.equal(first.status,200,JSON.stringify(first.data));
 assert.equal(first.data.first,true);
 assert.equal(first.data.location.name,'Old Relay');
 assert.equal((await post('scout-a',{action:'explore',region:'outskirts'})).status,429,'Cooldown prevents immediate reroll.');
 sql.prepare('UPDATE wasteland_exploration_cooldowns SET explored_at_ms=0 WHERE user_id=? AND server_id=?').run('scout-a','vanguard');
 const quiet=await post('scout-a',{action:'explore',region:'outskirts'});
 assert.equal(quiet.status,200);
 assert.equal(quiet.data.outcome,'quiet');
 assert.ok(quiet.data.report?.title&&quiet.data.report?.message,'A non-discovery scan returns a regional field report.');
 assert.equal(quiet.data.location,undefined,'A field report cannot reveal an unpublished location.');
 assert.equal(quiet.data.reward,undefined,'A field report cannot invent loot.');
 assert.equal((await get('scout-a')).data.discoveries.length,1);
 assert.equal((await get('scout-a')).data.discoveries[0].visibility,'published');
 assert.equal((await get('scout-a')).data.discoveries[0].minimumLevel,1);
 assert.equal((await get('scout-b')).data.discoveries.length,0,'Another player cannot see private discoveries.');
 assert.equal((await get('scout-a','forge')).status,409);
 const second=await post('scout-b',{action:'explore',region:'outskirts'});
 assert.equal(second.status,200);
 assert.equal(second.data.first,false);
 assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM wasteland_discoveries').get().count,1);
 assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM wasteland_world_events').get().count,1);
 console.log('PASS: migrated Wastelands route, level/server gates, discovery, cooldown, regional non-reward field reports, private records, immutable world first and one public transmission.');
}finally{sql?.close();await rm(temp,{recursive:true,force:true});}
