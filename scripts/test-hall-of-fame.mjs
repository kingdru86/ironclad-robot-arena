import assert from 'node:assert/strict';
import { readFile, readdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import ts from 'typescript';

const temp=await mkdtemp(path.join(os.tmpdir(),'ironclad-hof-test-'));
let db;
try{
  await import(pathToFileURL(path.resolve('public/game/items-engine.js')));
  const compile=(source)=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  const servers=(await readFile('lib/servers.ts','utf8')).replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;');
  await writeFile(path.join(temp,'servers.mjs'),compile(servers));
  const hall=(await readFile('lib/hall-of-fame.ts','utf8')).replace("import '../public/game/items-engine.js';",'').replaceAll("'./servers'","'./servers.mjs'");
  await writeFile(path.join(temp,'hall.mjs'),compile(hall));
  const adminUsers=(await readFile('lib/admin-users.ts','utf8')).replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;');
  await writeFile(path.join(temp,'admin-users.mjs'),compile(adminUsers));
  const adminActivity=(await readFile('lib/admin-activity.ts','utf8')).replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;');
  await writeFile(path.join(temp,'admin-activity.mjs'),compile(adminActivity));
  const route=(await readFile('app/api/hall-of-fame/route.ts','utf8')).replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;').replace("'../../../lib/hall-of-fame'","'./hall.mjs'").replace("'../../../lib/servers'","'./servers.mjs'").replace("import { ensureAgencyRivals, advanceAgencyAi } from '../../../lib/agency-ai';",'const ensureAgencyRivals=async()=>0,advanceAgencyAi=async()=>0;');
  await writeFile(path.join(temp,'route.mjs'),compile(route));
  const adminRoute=(await readFile('app/api/admin/hall-of-fame/backfill/route.ts','utf8'))
    .replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__ironcladTestEnv;')
    .replace("import { getChatGPTUser } from '../../../../chatgpt-auth';",'const getChatGPTUser=async()=>globalThis.__ironcladTestUser;')
    .replace("import { hasAdminPermission } from '../../../../../lib/admin';",`const hasAdminPermission=(userId)=>userId==='admin-a';`)
    .replace("import { buildSchema } from '../../../../../lib/build-schema';",'const buildSchema={safeParse:()=>({success:true})};')
    .replace("import { ensurePublicCharacterIds, syncHallOfFame } from '../../../../../lib/hall-of-fame';","import { ensurePublicCharacterIds, syncHallOfFame } from './hall.mjs';");
  await writeFile(path.join(temp,'admin-route.mjs'),compile(adminRoute));
  db=new DatabaseSync(path.join(temp,'hall.sqlite'));
  for(const file of (await readdir('drizzle')).filter(file=>file.endsWith('.sql')).sort())db.exec(await readFile(path.join('drizzle',file),'utf8'));
  const migrationDb=new DatabaseSync(':memory:');
  for(const file of (await readdir('drizzle')).filter(file=>file.endsWith('.sql')&&!file.startsWith('0028_')).sort())migrationDb.exec(await readFile(path.join('drizzle',file),'utf8'));
  migrationDb.prepare('INSERT INTO player_accounts(user_id,callsign,created_at) VALUES (?,?,?)').run('older','OLDER','2026-01-01');
  migrationDb.prepare('INSERT INTO player_accounts(user_id,callsign,created_at) VALUES (?,?,?)').run('newer','NEWER','2026-02-01');
  migrationDb.exec(await readFile('drizzle/0028_windy_the_watchers.sql','utf8'));
  assert.deepEqual(migrationDb.prepare('SELECT cell_number FROM player_accounts ORDER BY created_at').all().map(row=>row.cell_number),[1000000,1000001]);
  migrationDb.close();
  const D1={prepare(query){return{query,values:[],bind(...values){return statement(query,values);},async first(){return db.prepare(query).get()??null;},async all(){return{results:db.prepare(query).all()};}};},async batch(statements){db.exec('BEGIN');try{const results=statements.map(item=>({meta:{changes:Number(db.prepare(item.query).run(...item.values).changes)}}));db.exec('COMMIT');return results;}catch(error){db.exec('ROLLBACK');throw error;}}};
  function statement(query,values){return{query,values,async first(){return db.prepare(query).get(...values)??null;},async all(){return{results:db.prepare(query).all(...values)};},async run(){const result=db.prepare(query).run(...values);return{meta:{changes:Number(result.changes)}};}};}
  globalThis.__ironcladTestEnv={DB:D1};
  globalThis.__ironcladTestUser=null;
  const now=Date.now(),iso=new Date(now).toISOString();
  const insertWorld=db.prepare('INSERT INTO server_settings(server_id,number,name,motto,description,status,is_open,is_active,online_since,updated_at,updated_by,mode,rate_multiplier,duration_months,cycle_started_at,cycle_ends_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  insertWorld.run('vanguard','01','Emberforge','Season','Seasonal','online',1,1,iso,iso,'test','seasonal',1,6,now,now+1000000);
  insertWorld.run('forge','02','Blitz','Fast','Blitz','online',1,1,iso,iso,'test','blitz',4.5,3,now,now+1000000);
  insertWorld.run('horizon','03','Eternal','Forever','Eternal','online',1,1,iso,iso,'test','eternal',1,null,null,null);
  insertWorld.run('seasonal-old','01','Emberforge','Season','Completed Seasonal round','offline',0,0,null,iso,'test','seasonal',1,8,now-2000000,now-1000000);
  const {ensurePublicCharacterIds,syncHallOfFame,readHallOfFame,readPublicRobotProfile}=await import(pathToFileURL(path.join(temp,'hall.mjs')));
  const {searchAdminUsers}=await import(pathToFileURL(path.join(temp,'admin-users.mjs')));
  const {readAdminActivity}=await import(pathToFileURL(path.join(temp,'admin-activity.mjs')));
  const {GET}=await import(pathToFileURL(path.join(temp,'route.mjs')));
  const {GET:getProjectionStatus,POST:runBackfill}=await import(pathToFileURL(path.join(temp,'admin-route.mjs')));
  const worlds={seasonal:{id:'vanguard',mode:'seasonal',roundNumber:1},blitz:{id:'forge',mode:'blitz',roundNumber:1},eternal:{id:'horizon',mode:'eternal',roundNumber:1}};
  const makeBuild=(name,id,level=1,rebirth=0)=>({publicCharacterId:id,name,archetype:'strength',chassis:0,progression:{level,rebirth},inventoryV2:{version:2,items:[],equipped:{}}});
  const alpha=makeBuild('ATLAS-PRIME','00000000-0000-4000-8000-000000000010',70,3);
  const beta=makeBuild('IRON-WRAITH','00000000-0000-4000-8000-000000000020',70,2);
  await syncHallOfFame(D1,'account-a',worlds.seasonal,[alpha,beta],iso);
  await syncHallOfFame(D1,'account-b',worlds.blitz,[makeBuild('BLITZ-ONE','00000000-0000-4000-8000-000000000030',55,1)],iso);
  await syncHallOfFame(D1,'account-b',worlds.eternal,[makeBuild('FOREVER','00000000-0000-4000-8000-000000000040',60,2)],iso);
  await syncHallOfFame(D1,'archive-account',{id:'seasonal-old',mode:'seasonal',roundNumber:1},[makeBuild('PAST-LEGEND','00000000-0000-4000-8000-000000000041',70,3)],iso);
  db.prepare('INSERT INTO player_accounts(user_id,callsign,server_id,created_at) VALUES (?,?,?,?)').run('account-a','IRONWOLF','vanguard',iso);
  db.prepare('UPDATE player_accounts SET cell_number=? WHERE user_id=?').run(1000000,'account-a');
  db.prepare('INSERT INTO player_accounts(user_id,callsign,server_id,created_at,cell_number) VALUES (?,?,?,?,?)').run('archive-account','PASTPILOT','seasonal-old',iso,1000001);
  db.prepare('INSERT INTO player_credentials(user_id,username,email,password_salt,password_hash,password_iterations,created_at) VALUES (?,?,?,?,?,?,?)').run('account-a','ironwolf86','private@example.test','private-salt','private-hash',100000,iso);
  db.prepare('INSERT INTO player_presence(user_id,server_id,last_seen) VALUES (?,?,?)').run('account-a','vanguard',iso);
  let directory=await searchAdminUsers('atlas-prime');assert.equal(directory.users.length,1);assert.equal(directory.users[0].callsign,'IRONWOLF');assert.equal(directory.users[0].characters.length,2);
  assert.equal((await searchAdminUsers('1000000')).users[0].cellNumber,'1000000');
  assert.equal((await searchAdminUsers('ironwolf86')).users[0].userId,'account-a');assert.equal((await searchAdminUsers('account-a')).users[0].username,'ironwolf86');assert.equal((await searchAdminUsers('%')).users.length,0);
  const directoryJson=JSON.stringify(directory);assert.equal(directoryJson.includes('private@example.test'),false);assert.equal(directoryJson.includes('private-salt'),false);assert.equal(directoryJson.includes('private-hash'),false);
  await assert.rejects(()=>searchAdminUsers('bad\u0000query'),/invalid characters/);
  db.prepare('INSERT INTO player_activity(id,user_id,category,title,detail,amount,server_id,pilot,occurred_at) VALUES (?,?,?,?,?,?,?,?,?)').run('activity-1','account-a','income','Equipment sold','Iron Test Visor',125,'vanguard',0,iso);
  db.prepare('INSERT INTO player_activity(id,user_id,category,title,detail,amount,server_id,pilot,occurred_at) VALUES (?,?,?,?,?,?,?,?,?)').run('activity-2','account-a','account','Server selected','IRONWOLF joined Emberforge',null,'vanguard',null,new Date(now-1000).toISOString());
  let activity=await readAdminActivity({query:'visor',category:'income',worldId:'vanguard'});assert.equal(activity.entries.length,1);assert.equal(activity.entries[0].callsign,'IRONWOLF');assert.equal(activity.entries[0].amount,125);
  assert.equal((await readAdminActivity({query:'%'})).entries.length,0);assert.equal(JSON.stringify(activity).includes('private@example.test'),false);await assert.rejects(()=>readAdminActivity({category:'password'}),/category is invalid/);
  db.prepare('INSERT INTO hall_of_fame_archives(world_id,world_mode,round_number,finalized_at,entry_count) VALUES (?,?,?,?,?)').run('seasonal-old','seasonal',1,iso,1);
  let response=await GET(new Request('https://arena.example/api/hall-of-fame'));
  assert.equal(response.status,200,'guest access requires no identity header');
  let body=await response.json();
  assert.equal(body.world.type,'seasonal');assert.equal(body.entries.length,2);assert.equal(body.entries[0].name,'ATLAS-PRIME');
  assert.equal(JSON.stringify(body).includes('account-a'),false);assert.equal(JSON.stringify(body).includes('user_id'),false);assert.equal(JSON.stringify(body).includes('payload'),false);
  assert.deepEqual(Object.keys(body.entries[0]).sort(),['archetype','battlePower','frame','isAi','level','name','publicCharacterId','rank','rebirth','world'].sort());
  assert.equal(body.entries[0].isAi,false);
  assert.equal((await GET(new Request('https://arena.example/api/hall-of-fame?world=forge'))).status,200);
  body=await (await GET(new Request('https://arena.example/api/hall-of-fame?world=forge'))).json();assert.deepEqual(body.entries.map(entry=>entry.name),['BLITZ-ONE']);
  body=await (await GET(new Request('https://arena.example/api/hall-of-fame?world=horizon'))).json();assert.deepEqual(body.entries.map(entry=>entry.name),['FOREVER']);
  body=await (await GET(new Request('https://arena.example/api/hall-of-fame?world=seasonal-old'))).json();assert.equal(body.world.archived,true);assert.deepEqual(body.entries.map(entry=>entry.name),['PAST-LEGEND']);assert.equal(body.archives[0].id,'seasonal-old');
  const profile=await readPublicRobotProfile(D1,'00000000-0000-4000-8000-000000000041');assert.equal(profile.name,'PAST-LEGEND');assert.equal(profile.cellNumber,'1000001');assert.equal(profile.world.archived,true);assert.equal(JSON.stringify(profile).includes('archive-account'),false);assert.equal(await readPublicRobotProfile(D1,'not-a-public-id'),null);
  // Deterministic final tie breaker uses the opaque public ID.
  const tieA=makeBuild('TIE-A','00000000-0000-4000-8000-000000000050',20,1),tieB=makeBuild('TIE-B','00000000-0000-4000-8000-000000000049',20,1);
  await syncHallOfFame(D1,'account-c',worlds.seasonal,[tieA,tieB],iso);
  const tied=await readHallOfFame(D1,'vanguard',{page:1,pageSize:25,search:'TIE-'});assert.deepEqual(tied.entries.map(entry=>entry.name),['TIE-B','TIE-A']);
  // Pagination never downloads all Top 500 records.
  for(let index=0;index<28;index++)await syncHallOfFame(D1,`bulk-${index}`,worlds.seasonal,[makeBuild(`UNIT-${String(index).padStart(2,'0')}`,`10000000-0000-4000-8000-${String(index).padStart(12,'0')}`,2,0)],iso);
  body=await (await GET(new Request('https://arena.example/api/hall-of-fame?world=vanguard&page=2&pageSize=25'))).json();assert.equal(body.pagination.page,2);assert.equal(body.entries.length,7);
  body=await (await GET(new Request('https://arena.example/api/hall-of-fame?world=vanguard&search=atlas'))).json();assert.deepEqual(body.entries.map(entry=>entry.name),['ATLAS-PRIME']);assert.equal(body.entries[0].rank,1);
  body=await (await GET(new Request('https://arena.example/api/hall-of-fame?world=vanguard&search=no-such-robot'))).json();assert.equal(body.entries.length,0);assert.equal(body.pagination.total,0);
  assert.equal((await GET(new Request('https://arena.example/api/hall-of-fame?page=0'))).status,400);assert.equal((await GET(new Request('https://arena.example/api/hall-of-fame?pageSize=500'))).status,400);assert.equal((await GET(new Request('https://arena.example/api/hall-of-fame?world=invalid%20world'))).status,400);
  // Equipped official engine items change BP after the affected roster is resynchronized.
  const prior=(await readHallOfFame(D1,'vanguard',{page:1,pageSize:25,search:'ATLAS'})).entries[0].battlePower;
  const item=globalThis.IroncladItems.reference('rank-test-item');alpha.inventoryV2.items.push(item);alpha.inventoryV2.equipped[item.slot]=item.id;
  await syncHallOfFame(D1,'account-a',worlds.seasonal,[alpha,beta]);
  const after=(await readHallOfFame(D1,'vanguard',{page:1,pageSize:25,search:'ATLAS'})).entries[0].battlePower;assert.equal(after,prior+globalThis.IroncladItems.itemBP(item));
  alpha.progression.level=65;alpha.progression.rebirth=1;await syncHallOfFame(D1,'account-a',worlds.seasonal,[alpha,beta]);
  let changed=(await readHallOfFame(D1,'vanguard',{page:1,pageSize:25,search:'ATLAS'})).entries[0];assert.equal(changed.battlePower,65+5+globalThis.IroncladItems.itemBP(item));
  alpha.progression.level=70;alpha.progression.rebirth=3;await syncHallOfFame(D1,'account-a',worlds.seasonal,[alpha,beta]);changed=(await readHallOfFame(D1,'vanguard',{page:1,pageSize:25,search:'ATLAS'})).entries[0];assert.equal(changed.battlePower,70+15+globalThis.IroncladItems.itemBP(item));
  const legacy=makeBuild('LEGACY',undefined,4,0);delete legacy.publicCharacterId;assert.equal(ensurePublicCharacterIds([legacy]),true);const legacyId=legacy.publicCharacterId;assert.equal(ensurePublicCharacterIds([legacy]),false);assert.equal(legacy.publicCharacterId,legacyId);await syncHallOfFame(D1,'legacy-account',worlds.eternal,[legacy]);
  // Repeated sync is an upsert; deletion removes the slot; reuse gets a new identity.
  await syncHallOfFame(D1,'account-a',worlds.seasonal,[alpha,beta]);assert.equal(db.prepare("SELECT COUNT(*) AS n FROM hall_of_fame_entries WHERE world_id='vanguard' AND user_id='account-a'").get().n,2);
  const deletedId=beta.publicCharacterId;await syncHallOfFame(D1,'account-a',worlds.seasonal,[alpha,null]);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM hall_of_fame_entries WHERE public_character_id=?').get(deletedId).n,0);
  const replacement=makeBuild('NEW-SLOT','00000000-0000-4000-8000-000000000099',1,0);await syncHallOfFame(D1,'account-a',worlds.seasonal,[alpha,replacement]);assert.notEqual(replacement.publicCharacterId,deletedId);
  // Projection operations remain administrator-only and expose bounded coverage status.
  let adminResponse=await getProjectionStatus(new Request('https://arena.example/api/admin/hall-of-fame/backfill'));assert.equal(adminResponse.status,401);
  globalThis.__ironcladTestUser={userId:'pilot-a'};adminResponse=await getProjectionStatus(new Request('https://arena.example/api/admin/hall-of-fame/backfill'));assert.equal(adminResponse.status,403);
  globalThis.__ironcladTestUser={userId:'admin-a'};adminResponse=await getProjectionStatus(new Request('https://arena.example/api/admin/hall-of-fame/backfill'));assert.equal(adminResponse.status,200);
  let adminBody=await adminResponse.json();assert.equal(adminBody.projectedCharacters,36);assert.equal(adminBody.worlds.find(world=>world.server_id==='vanguard').entries,32);
  const backfillBuild=makeBuild('BACKFILL-ME','20000000-0000-4000-8000-000000000001',8,0);
  db.prepare('INSERT INTO server_robot_saves(user_id,server_id,payload,revision,updated_at) VALUES (?,?,?,?,?)').run('backfill-account','vanguard',JSON.stringify([backfillBuild,null,null]),1,iso);
  const backfillRequest=(origin='https://arena.example')=>new Request('https://arena.example/api/admin/hall-of-fame/backfill',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({limit:1})});
  assert.equal((await runBackfill(backfillRequest('https://evil.example'))).status,403);
  let cursor,found=false;
  for(let index=0;index<100&&!found;index++){
    const request=new Request('https://arena.example/api/admin/hall-of-fame/backfill',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://arena.example'},body:JSON.stringify({limit:1,...(cursor?{cursor}:{})})});
    const result=await runBackfill(request);assert.equal(result.status,200);const batch=await result.json();
    found=Boolean(db.prepare("SELECT COUNT(*) AS n FROM hall_of_fame_entries WHERE character_name='BACKFILL-ME'").get().n);cursor=batch.nextCursor;if(batch.done)break;
  }
  assert.equal(found,true);adminBody=await (await getProjectionStatus(new Request('https://arena.example/api/admin/hall-of-fame/backfill'))).json();assert.equal(adminBody.sourceSaves,1);assert.equal(adminBody.projectedCharacters,37);
  // Public profile details come only from the matched persisted character and
  // must not expose backpack, bank, currencies, user IDs or other account saves.
  const testGear=globalThis.IroncladItems.reference('public-profile-item');
  const profiled=makeBuild('PROFILE-TEST','30000000-0000-4000-8000-000000000001',20,0);
  profiled.attributes={strength:30,intelligence:10,willpower:10,dexterity:10};
  profiled.combat={passive:'reactive-armor',skill:'shock-burst',consumables:{repairKits:42,energyCells:20}};
  profiled.inventoryV2.items=[testGear,{...testGear,id:'hidden-backpack-item',name:'PRIVATE BACKPACK ITEM'}];
  profiled.inventoryV2.equipped={[testGear.slot]:testGear.id};
  profiled.inventoryV2.silver=998877;
  db.prepare('INSERT INTO server_robot_saves(user_id,server_id,payload,revision,updated_at) VALUES (?,?,?,?,?)')
    .run('profile-account','vanguard',JSON.stringify([profiled]),1,iso);
  db.prepare('INSERT INTO player_accounts(user_id,callsign,server_id,created_at,cell_number) VALUES (?,?,?,?,?)').run('profile-account','PROFILEPILOT','vanguard',iso,1000002);
  await syncHallOfFame(D1,'profile-account',worlds.seasonal,[profiled],iso);
  db.prepare('INSERT INTO character_combat_records(user_id,server_id,pilot,encounters,wins,losses,draws,regular_kills,elite_kills,enhanced_kills,boss_kills,uber_kills,world_kills,total_damage,fastest_victory,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run('profile-account','vanguard',0,12,9,2,1,3,2,1,1,1,1,45678,18.5,iso);
  const publicProfile=await readPublicRobotProfile(D1,profiled.publicCharacterId);
  const expectedRank=db.prepare(`SELECT 1+COUNT(*) AS rank FROM hall_of_fame_entries ranked WHERE ranked.world_id=? AND ranked.category='battle_power' AND ranked.eligible=1 AND (ranked.battle_power>? OR (ranked.battle_power=? AND ranked.level>?) OR (ranked.battle_power=? AND ranked.level=? AND ranked.rebirth>?) OR (ranked.battle_power=? AND ranked.level=? AND ranked.rebirth=? AND ranked.public_character_id<?))`)
    .get(worlds.seasonal.id,publicProfile.battlePower,publicProfile.battlePower,publicProfile.level,publicProfile.battlePower,publicProfile.level,publicProfile.rebirth,publicProfile.battlePower,publicProfile.level,publicProfile.rebirth,profiled.publicCharacterId).rank;
  assert.equal(publicProfile.worldRank,expectedRank);
  assert.equal(publicProfile.cellNumber,'1000002');
  assert.equal(publicProfile.details.attributes.strength,30);
  assert.equal(publicProfile.details.combat.skill,'Shock Burst');
  assert.equal(publicProfile.details.combat.passive,'Reactive Armor');
  assert.equal(publicProfile.combatRecord.encounters,12);assert.equal(publicProfile.combatRecord.wins,9);assert.equal(publicProfile.combatRecord.tierKills.world,1);assert.equal(publicProfile.combatRecord.totalDamage,45678);assert.equal(publicProfile.combatRecord.fastestVictory,18.5);
  const publicItem=publicProfile.details.equipment.find(entry=>entry.slot===testGear.slot).item;
  assert.equal(publicItem.name,testGear.name);
  assert.equal(publicItem.base.type,'ARMOR');
  assert.equal(publicItem.base.value,globalThis.IroncladItems.baseValue(testGear));
  assert.equal(publicItem.affixes[0].name,'Maximum Life');
  assert.equal(publicItem.affixes[0].value,globalThis.IroncladItems.affixValue(testGear,testGear.affixes[0]));
  assert.equal(publicItem.gems[0].name,'Offense Pearl Core');
  const canonicalStats=globalThis.IroncladItems.combatStats(profiled);
  const canonicalPower=globalThis.IroncladItems.power(profiled);
  assert.deepEqual(publicProfile.details.powerBreakdown,{level:canonicalPower.level,rebirth:canonicalPower.rebirth,rarity:canonicalPower.quality,enhancement:canonicalPower.plus,sockets:canonicalPower.sockets,greaterAffixes:canonicalPower.ga,gems:canonicalPower.gems,sets:canonicalPower.set,total:canonicalPower.total});
  assert.equal(publicProfile.details.stats.core.maximumLife,canonicalStats.hp);
  assert.equal(publicProfile.details.stats.core.toughness,canonicalStats.toughness);
  assert.equal(publicProfile.details.stats.offense.attackDamage,canonicalStats.damage);
  assert.equal(publicProfile.details.stats.defense.physicalReduction,canonicalStats.mitigation);
  assert.equal(publicProfile.details.stats.recovery.energyRegeneration,canonicalStats.regen);
  const safe=JSON.stringify(publicProfile);
  assert.equal(safe.includes('PRIVATE BACKPACK ITEM'),false);
  assert.equal(safe.includes('profile-account'),false);
  assert.equal(safe.includes('hidden-backpack-item'),false);
  assert.equal(safe.includes('998877'),false);
  assert.equal(safe.includes('repairKits'),false);
  assert.equal(safe.includes('public-profile-item'),false);
  // Database failures are safe public errors, not leaked SQL messages.
  globalThis.__ironcladTestEnv.DB={prepare(){throw Error('private SQL failure');}};
  response=await GET(new Request('https://arena.example/api/hall-of-fame'));assert.equal(response.status,503);assert.equal((await response.json()).error.includes('private SQL'),false);
  console.log('PASS: public guest access, canonical BP, ordering, ties, multi-character rankings, world isolation, pagination, search, deletion, slot reuse, idempotency, privacy and safe failures.');
}finally{try{db?.close();}catch{}delete globalThis.__ironcladTestUser;await rm(temp,{recursive:true,force:true});}
