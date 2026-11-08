import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const context={structuredClone};
for(const path of ['items-engine.js','class-system.js','turn-combat.js'])
 runInNewContext(readFileSync(new URL('../public/game/'+path,import.meta.url),'utf8'),context);
const I=context.IroncladItems,C=context.IroncladTurnCombat;
function build(id='robot'){
 return{name:id,weapon:0,chassis:0,head:0,drive:0,archetype:'strength',
  attributes:{strength:30,intelligence:15,willpower:15,dexterity:15},
  progression:{level:70,rebirth:0,cycle:'first'},
  combat:{skill:'shock-burst',consumables:{repairKits:3,energyCells:3}},
  inventoryV2:{version:2,items:[],equipped:{}}};
}
function stateWithTrait(trait){
 const b=build();const item=I.makeItem({id:'weapon',slot:'weapon',model:0,weaponKind:'sword',rarity:4,origin:'found',itemLevel:70},()=>.5);
 item.hiddenTrait=trait;b.inventoryV2.items.push(item);b.inventoryV2.equipped.weapon='weapon';
 const state=C.create(b,{tier:'regular',pilot:0});state.player.damage=100;
 state.player.critical=0;state.enemy.dodge=0;state.enemy.block=0;state.enemy.damage=1;
 state.player.dodge=0;state.enemy.critical=0;
 return state;
}
const procRoll=(()=>{const values=[.9,.9,0];let i=0;return()=>values[i++%values.length]})();
test('each configured hidden trait is processed during on-hit turn combat',()=>{
 for(const [id,trait] of Object.entries(I.hiddenWeaponTraits)){
  const state=stateWithTrait(id);
  const roll=(()=>{const values=[.9,.9,0,.9,.9,.9,.9];let index=0;return()=>values[index++%values.length]})();
  C.act(state,{action:'attack'},roll);
  assert.ok(state.log.some(e=>e.type==='trait'&&e.text.includes(trait.name)),id);
 }
});
test('Toxic and Burn damage are fixed, not scaled by item level',()=>{
 for(const id of ['venomous_corruption','infernal_ignition','serrated_wound']){
  const state=stateWithTrait(id);
  const roll=(()=>{const values=[.9,.9,0,.9,.9];let i=0;return()=>values[i++%values.length]})();
  C.act(state,{action:'attack'},roll);
  assert.ok(state.log.some(e=>e.type==='status'&&e.text.includes(I.hiddenWeaponTraits[id].damage/I.hiddenWeaponTraits[id].ticks+' ')),id);
 }
});
test('Run ends PvE immediately without triggering the enemy',()=>{
 const state=C.create(build());C.act(state,{action:'run'});
 assert.equal(state.status,'finished');assert.equal(state.outcome,'escaped');
 assert.equal(state.turn,1);
});
test('An invalid skill or insufficient Energy does not advance the turn',()=>{
 const state=C.create(build());
 assert.throws(()=>C.act(state,{action:'skill',choice:'invalid'}),/Unknown combat skill/);
 assert.equal(state.turn,1);
 state.player.energy=0;
 assert.throws(()=>C.act(state,{action:'skill',choice:'shock-burst'}),/Not enough Energy/);
 assert.equal(state.turn,1);
});
test('Expired attacks cannot modify a finished battle',()=>{
 const state=C.create(build());C.act(state,{action:'run'});
 assert.throws(()=>C.act(state,{action:'attack'}),/already finished/);
});

test('Every playable class has an actionable signature technique',()=>{
 for(const id of Object.keys(I.classProfiles)){
  const robot=build();robot.archetype=id;
  const state=C.create(robot,{tier:'regular'});
  const technique=C.classTechniques[id];
  assert.ok(technique?.name&&technique.cost>0,id);
  state.player.energy=Math.max(state.player.energy,technique.cost);
  C.act(state,{action:'skill',choice:'class-technique'},()=>.99);
  assert.ok(state.log.some(event=>event.type==='skill'||event.text.includes(technique.name)),id);
  assert.ok(state.status==='finished'||state.turn===2,id);
 }
 for(const id of ['juggernaut','ravager','arcanist','warden','stalker']){
  const robot=build();robot.classId=id;
  const state=C.create(robot,{tier:'regular'}),technique=C.classTechniques[id];
  assert.equal(state.player.classId,id);assert.ok(technique?.name&&technique.cost>0,id);
  state.player.energy=Math.max(state.player.energy,technique.cost);
  C.act(state,{action:'skill',choice:'class-technique'},()=>.99);
  assert.ok(state.status==='finished'||state.turn===2,id);
 }
});
test('Battle UI exposes class abilities and turn actions',()=>{
 const source=readFileSync(new URL('../public/game/turn-battle-ui.js',import.meta.url),'utf8');
 assert.match(source,/data-tb-choice="class-technique"/);
 assert.match(source,/IroncladTurnCombat\?\.classTechniques/);
 assert.match(source,/data-tb-command="attack"/);
 assert.match(source,/data-tb-command="run"/);
});
