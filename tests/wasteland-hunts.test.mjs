import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const read=(path)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('hunting region and enemy tier are chosen by trusted server',()=>{
 const route=read('app/api/turn-battle/route.ts');
 const policy=read('lib/wasteland-encounters.ts');
 assert.match(route,/source:z\.enum\(\['wastelands','agency-rival'\]\)/);
 assert.match(route,/rollWastelandEncounter\(body.region,build.progression\?\.level\|\|1,makeRandom\)/);
 assert.match(route,/encounter\?\.tier\|\|body.tier/);
 assert.match(route,/encounter\?\.difficulty\|\|body.difficulty/);
 assert.match(route,/region\.level/);
 assert.match(policy,/rate<\.025/);
 assert.match(policy,/rate<\.12/);
 assert.match(policy,/rate<\.35/);
});
test('battle reuses the Arena persistence and reward claim safety',()=>{
 const route=read('app/api/turn-battle/route.ts');
 assert.match(route,/state.mode='wastelands'/);
 assert.match(route,/INSERT INTO turn_battles/);
 assert.match(route,/INSERT INTO reward_claims/);
 assert.match(route,/ON CONFLICT\(match_id\) DO NOTHING/);
 assert.match(route,/UPDATE server_robot_saves SET payload/);
 assert.match(route,/Character progression changed/);
});
test('Wastelands UI uses actual battle state, controlled actions and rewards',()=>{
 const ui=read('app/wastelands/wasteland-battle.tsx');
 assert.match(ui,/\/api\/turn-battle/);
 assert.match(ui,/source:'wastelands'/);
 assert.match(ui,/act\('attack'\)/);
 assert.match(ui,/act\('skill','class-technique'\)/);
 assert.match(ui,/act\('item','repair'\)/);
 assert.match(ui,/action:'claim'/);
 assert.match(ui,/window.confirm/);
 assert.match(ui,/battle\.mode!=='wastelands'/);
 const wrapper=read('app/wastelands/wastelands-client.tsx');
 assert.match(wrapper,/tab==='hunt'/);
 assert.match(wrapper,/regionId=\{regionId\}/);
 assert.match(read('app/api/wastelands/route.ts'),/return json\(\{serverId,pilot,/);
});

test('Wastelands ordinary loot chance is committed on victory, bosses always drop',()=>{
 const route=read('app/api/turn-battle/route.ts');
 assert.match(route,/state\.equipmentDrop=\['boss','uber','world'\]\.includes\(state\.tier\)\|\|makeRandom\(\)<\.35/);
 assert.match(route,/state\.equipmentDrop===true/);
 assert.match(route,/if\(item\)build\.inventoryV2\.items\.push\(item\)/);
 assert.match(route,/item:item\?/);
 const panel=read('app/wastelands/wasteland-battle.tsx');
 assert.match(panel,/No equipment dropped this encounter/);
});
