import assert from 'node:assert/strict';
import '../public/game/items-engine.js';
import '../public/game/equipment-ui.js';
const I=globalThis.IroncladItems;
for(let rarity=0;rarity<5;rarity++)for(const origin of ['found','crafted']){
 const item=I.makeItem({id:`origin-${rarity}-${origin}`,slot:'head',model:0,rarity,origin},()=>.5);
 const card=globalThis.IroncladEquipmentUI.card(item,{inventoryV2:{items:[item],equipped:{}}});
 assert.ok(card.includes(`<span>${origin.toUpperCase()}</span>`),`${origin} origin missing from rarity ${rarity} card`);
}
for(const slot of Object.keys(I.slots))for(let model=0;model<3;model++)for(let rarity=0;rarity<5;rarity++){
 const make=r=>I.makeItem({id:slot+model+rarity,slot,model,rarity,origin:'found'},()=>r);
 const low=make(0),high=make(.999999);
 assert.equal(low.affixes.length,[0,1,2,3,5][rarity]);
 if(rarity<4){
  const higher=I.makeItem({id:'higher',slot,model,rarity:rarity+1,origin:'found'},()=>0);
  assert.ok(high.baseValue<higher.baseValue);
  for(const type of Object.keys(I.affixes))for(const upgraded of [false,true]){
   high.endowment=higher.endowment=upgraded?12:0;high.transmutations=higher.transmutations=upgraded?5:0;
   assert.ok(I.affixRange(high,{type,ga:true},true).max<I.affixRange(higher,{type,ga:false},true).min,type+' rarity '+rarity);
  }
 }
 const old=I.reference(low.id);old.slot=slot;old.model=model;old.rarity=rarity;
 const original=structuredClone(old);assert.equal(I.rebalanceItem(old),true);
 assert.deepEqual(old.balanceOriginal.affixes,original.affixes);
 for(const key of ['id','enhancement','endowment','sockets','origin','durability','locked'])assert.deepEqual(old[key],original[key]);
 assert.equal(old.affixes.length,[0,1,2,3,5][rarity]);
 const serialized=JSON.stringify(old);assert.equal(I.rebalanceItem(old),false);assert.equal(JSON.stringify(old),serialized);
 const again=structuredClone(original);I.rebalanceItem(again);assert.deepEqual(again,old);
}
const stash=I.reference('bank');const builds=[{inventoryV2:{items:[],stash:[stash]}}];assert.ok(I.rebalanceBuilds(builds));assert.equal(I.rebalanceBuilds(builds),false);
console.log('PASS: all slots/models, 0/1/2/3/5 affix counts, adjacent rarity base and GA boundaries, equal max upgrades, deterministic migration, original-stat backup and bank migration.');

for(let rarity=0;rarity<5;rarity++){
 const item=I.makeItem({id:'salvage-'+rarity,slot:'head',model:0,rarity,origin:'found'},()=>.5);
 const b={inventoryV2:{items:[item],equipped:{}}},bank={};
 assert.equal(I.salvageQuote(b,item).scrap,rarity+1);
 assert.equal(I.salvage(b,bank,item.id).scrap,rarity+1);
 assert.equal(bank.materials.scrap,rarity+1);assert.equal(b.inventoryV2.items.length,0);
 assert.throws(()=>I.salvage(b,bank,item.id),/Select an item/);
}
console.log('PASS: all five salvage tiers and repeat consumption prevention.');

for(const recipeId of Object.keys(I.recipes))for(const slot of Object.keys(I.slots)){
 const build={inventoryV2:{items:[],equipped:{}}},bank={materials:{scrap:100}};
 const result=I.craftEquipment(build,bank,{id:recipeId+slot,recipeId,slot,model:0,weaponKind:slot==='weapon'?'sword':undefined},()=>.5);
 assert.equal(result.item.origin,'crafted');assert.equal(result.item.rarity,I.recipes[recipeId].rarity);
 assert.equal(result.item.affixes.length,I.rarityBaseline[result.item.rarity].affixes);
 assert.equal(bank.materials.scrap,100-I.recipes[recipeId].scrap);
 assert.ok(I.salvageQuote(build,result.item).scrap<I.recipes[recipeId].scrap,'Craft/salvage cannot mint Scrap');
}
console.log('PASS: three recipes across all ten slots, correct rarity budgets and no craft/salvage profit loop.');
