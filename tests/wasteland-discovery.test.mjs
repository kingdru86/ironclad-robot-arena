import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Test the exact shared probability/privacy functions without a Cloudflare DB.
// Keep the test independent of Node's optional TypeScript loader.
const source=readFileSync(new URL('../lib/wastelands.ts',import.meta.url),'utf8');
const extract=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,start)).replace(/^export /gm,'');
const scripts=[
 extract('export function canExploreLocation','export function rollDiscovery'),
 extract('export function rollDiscovery','export function publicLocationName'),
 extract('export function publicLocationName','export function discoveryNotice').replace('Pick<WastelandLocation,\'name\'|\'reveal_mode\'>','any'),
 source.slice(source.indexOf('export function discoveryNotice')).replace('location:WastelandLocation','location').replace('callsign:string','callsign').replace(/^export /gm,''),
].join('\n').replaceAll('location:WastelandLocation','location').replaceAll('location:any','location').replace('level:number','level').replace('chanceBasisPoints:number','chanceBasisPoints').replace('random:number','random');
const vmContext={};
runInNewContext(scripts+'\nthis.rules={canExploreLocation,rollDiscovery,publicLocationName,discoveryNotice};',vmContext);
const {canExploreLocation,rollDiscovery,publicLocationName,discoveryNotice}=vmContext.rules;
const base={name:'Abyssal Forge',kind:'dungeon',region:'forbidden-wastes',visibility:'published',minimum_level:30,reveal_mode:'rumor'};
test('only published eligible locations can be explored',()=>{
 assert.equal(canExploreLocation(base,30),true);
 assert.equal(canExploreLocation(base,29),false);
 assert.equal(canExploreLocation({...base,visibility:'draft'},70),false);
 assert.equal(canExploreLocation({...base,visibility:'disabled'},70),false);
});
test('basis point threshold is deterministic and bounded',()=>{
 assert.equal(rollDiscovery(100,0.0099),true);
 assert.equal(rollDiscovery(100,0.01),false);
 assert.equal(rollDiscovery(1,0),true);
 assert.equal(rollDiscovery(10000,0.9999),true);
 assert.equal(rollDiscovery(0,0),false);
 assert.equal(rollDiscovery(10001,0),false);
 assert.equal(rollDiscovery(100,1),false);
});
test('rumor notices never reveal hidden names',()=>{
 assert.equal(publicLocationName(base),'Uncharted anomaly');
 const notice=discoveryNotice(base,'Pilot-X');
 assert.equal(notice.title.includes('Abyssal Forge'),false);
 assert.equal(notice.body.includes('Abyssal Forge'),false);
 assert.match(notice.body,/Pilot-X/);
});
test('secret locations produce no global notification',()=>{
 assert.equal(discoveryNotice({...base,reveal_mode:'secret'},'Pilot-X'),null);
});
test('global reveal gives the exact location name',()=>{
 const full={...base,reveal_mode:'global'};
 assert.equal(publicLocationName(full),'Abyssal Forge');
 assert.match(discoveryNotice(full,'Pilot-X').title,/Abyssal Forge/);
});
test('database enforces one world first per location and one personal find per account',()=>{
 const sql=readFileSync(new URL('../drizzle/0029_wasteland_world_discoveries.sql',import.meta.url),'utf8');
 assert.match(sql,/`location_id` text PRIMARY KEY NOT NULL/);
 assert.match(sql,/PRIMARY KEY \(`user_id`,`server_id`,`location_id`\)/);
 assert.match(sql,/`event_key` text PRIMARY KEY NOT NULL/);
});

test('all four Wasteland regions have ascending server-side access levels',()=>{
 const source=readFileSync(new URL('../lib/wastelands.ts',import.meta.url),'utf8');
 assert.match(source,/id:'outskirts'.*level:1/);
 assert.match(source,/id:'scrapyard'.*level:10/);
 assert.match(source,/id:'dead-highway'.*level:20/);
 assert.match(source,/id:'forbidden-wastes'.*level:35/);
 const handler=readFileSync(new URL('../app/api/wastelands/route.ts',import.meta.url),'utf8');
 assert.match(handler,/wastelandRegions.includes\(body\?\.region\)/);
 assert.match(handler,/character.progression\?\.level\|\|1\)<region.level/);
 assert.match(handler,/l.server_id=\? AND l.region=\?/);
});
test('discovery server owns rolls, cooldown, player identity and events',()=>{
 const handler=readFileSync(new URL('../app/api/wastelands/route.ts',import.meta.url),'utf8');
 assert.match(handler,/crypto.getRandomValues/);
 assert.match(handler,/wasteland_exploration_cooldowns/);
 assert.match(handler,/ON CONFLICT\(user_id,server_id\) DO UPDATE/);
 assert.match(handler,/ON CONFLICT\(location_id\) DO NOTHING/);
 assert.match(handler,/INSERT INTO wasteland_world_events/);
 assert.match(handler,/character.publicCharacterId/);
});
