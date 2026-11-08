import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const context={structuredClone};
runInNewContext(readFileSync(new URL('../public/game/items-engine.js',import.meta.url),'utf8'),context);
const Items=context.IroncladItems;
function freshBuild(archetype){
 return {archetype,chassis:1,head:0,weapon:0,drive:0,
  gear:{shoulders:-1,arms:-1,hands:-1,legs:-1,reactor:-1,module:-1},
  progression:{level:1,rebirth:0},
  inventoryV2:{version:2,items:[],equipped:{},prunedStatic:true}};
}
for(const archetype of Items.classIds){
 test(archetype+' begins with exactly three equipped level-1 starter items',()=>{
  const build=freshBuild(archetype);let counter=0;
  const kit=Items.starterKit(build,()=>archetype+'-'+(++counter));
  assert.deepEqual(Array.from(kit,item=>item.slot),['chassis','legs','weapon']);
  assert.equal(build.inventoryV2.items.length,3);
  for(const item of kit){
   assert.equal(item.itemLevel,1);
   assert.equal(item.rarity,0);
   assert.equal(item.hiddenTrait,undefined);
   assert.equal(item.enhancement,0);
   assert.equal(item.endowment,0);
   assert.equal(item.sockets.length,0);
   assert.equal(Items.itemForSlot(build,item.slot).id,item.id);
  }
  assert.equal(kit[0].requiredClass,undefined);
  assert.equal(kit[1].requiredClass,undefined);
  assert.equal(kit[2].requiredClass,archetype);
  assert.equal(kit[2].weaponKind,Items.starterWeapons[archetype].kind);
  assert.throws(()=>Items.starterKit(build,()=>archetype+'-duplicate'),/new character/);
 });
}
test('starter weapons cannot be equipped by a different class',()=>{
 const warrior=freshBuild('strength');Items.starterKit(warrior,(()=>{let id=0;return()=>String(++id)})());
 const weapon=warrior.inventoryV2.items.find(item=>item.slot==='weapon');
 const ranger=freshBuild('dexterity');
 ranger.inventoryV2.items.push(weapon);
 assert.throws(()=>Items.equipItem(ranger,weapon.id),/requires.*Juggernaut/i);
});
