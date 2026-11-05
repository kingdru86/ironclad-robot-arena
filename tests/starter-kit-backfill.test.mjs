import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const context={structuredClone};
runInNewContext(readFileSync(new URL('../public/game/items-engine.js',import.meta.url),'utf8'),context);
const I=context.IroncladItems;
function build(archetype='trojan',level=1){
 return {archetype,chassis:1,head:0,weapon:0,drive:0,
  gear:{shoulders:-1,arms:-1,hands:-1,legs:-1,reactor:-1,module:-1},
  progression:{level,rebirth:0},
  inventoryV2:{version:2,items:[],equipped:{}}};
}
for(const archetype of I.classIds){
 test(archetype+' receives only missing Level 1 starter gear',()=>{
  const b=build(archetype);let n=0;
  const result=I.backfillStarterKit(b,()=>archetype+'-'+(++n));
  assert.deepEqual(Array.from(result.added,item=>item.slot),['chassis','legs','weapon']);
  assert.equal(b.inventoryV2.starterBackfillComplete,true);
  assert.equal(result.added[2].requiredClass,archetype);
  for(const item of result.added){
   assert.equal(item.itemLevel,1);
   assert.equal(item.rarity,0);
   assert.equal(item.hiddenTrait,undefined);
   assert.equal(I.itemForSlot(b,item.slot)?.id,item.id);
  }
  const repeat=I.backfillStarterKit(b,()=>archetype+'-'+(++n));
  assert.equal(repeat.changed,false);
  assert.equal(repeat.added.length,0);
  assert.equal(n,3);
 });
}
test('preserves equipped higher-rarity chest and fills only missing slots',()=>{
 const b=build();const chest=I.makeItem({id:'original',slot:'chassis',model:1,rarity:4,origin:'found',itemLevel:1},()=>.5);
 b.inventoryV2.items.push(chest);b.inventoryV2.equipped.chassis=chest.id;
 const result=I.backfillStarterKit(b,(()=>{let n=0;return()=>String(++n)})());
 assert.deepEqual(Array.from(result.added,item=>item.slot),['legs','weapon']);
 assert.equal(b.inventoryV2.items[0],chest);
 assert.equal(b.inventoryV2.equipped.chassis,chest.id);
});
test('does not affect Level 2 or higher characters',()=>{
 const b=build('trojan',2);
 assert.equal(I.backfillStarterKit(b,()=> 'never').changed,false);
 assert.equal(b.inventoryV2.items.length,0);
});
test('preserves full inventory instead of dropping or overwriting items',()=>{
 const b=build();
 b.inventoryV2.items=Array.from({length:30},(_,i)=>({id:String(i),slot:'module'}));
 const result=I.backfillStarterKit(b,()=> 'never');
 assert.equal(result.reason,'backpack-full');
 assert.equal(b.inventoryV2.items.length,30);
 assert.equal(b.inventoryV2.starterBackfillComplete,undefined);
});
test('missing slots do not return after the one-time repair when gear is sold',()=>{
 const b=build();let n=0;
 I.backfillStarterKit(b,()=>String(++n));
 b.inventoryV2.items=[];b.inventoryV2.equipped={};
 const result=I.backfillStarterKit(b,()=>String(++n));
 assert.equal(result.added.length,0);
 assert.equal(n,3);
});
