import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const context={};
runInNewContext(readFileSync(new URL('../public/game/items-engine.js',import.meta.url),'utf8'),context);
const I=context.IroncladItems;
const create=(level,random=()=>.5,origin='found',id='item')=>I.makeItem({id,slot:'weapon',model:0,weaponKind:'sword',rarity:4,origin,itemLevel:level},random);
test('identical level and model keep the same base while affixes remain randomized',()=>{
 const a=create(70,()=>.2,'found','first'),b=create(70,()=>.8,'found','second');
 assert.equal(a.baseValue,b.baseValue);
 assert.notDeepEqual(Array.from(a.affixes,a=>a.type),Array.from(b.affixes,a=>a.type));
 for(const item of [a,b])for(const affix of item.affixes){const range=I.affixRange(item,affix);assert.ok(affix.value>=range.min&&affix.value<=range.max);}
});
test('item level scales base damage and ordinary affixes up to 70',()=>{
 const a=create(1),b=create(35),c=create(70);
 assert.ok(a.baseValue<b.baseValue&&b.baseValue<c.baseValue);
 assert.ok(a.affixes[0].value<b.affixes[0].value&&b.affixes[0].value<c.affixes[0].value);
 assert.throws(()=>create(71),/Invalid Item Level/);
});
test('greater affixes exceed standard values without random base stat variance',()=>{
 const a=create(70),b=create(70);
 b.affixes[0]=I.baselineAffix(b,b.affixes[0].type,.5,true);
 assert.ok(b.affixes[0].value>a.affixes[0].value);
 assert.equal(a.baseValue,b.baseValue);
});
test('hidden weapon traits can occur only on natural weapon drops',()=>{
 const always=()=>0,found=create(70,always,'found','found'),crafted=create(70,always,'crafted','crafted');
 assert.equal(found.hiddenTrait,'venomous_corruption');
 assert.equal(crafted.hiddenTrait,undefined);
 const armor=I.makeItem({id:'armor',slot:'head',model:0,rarity:4,origin:'found',itemLevel:70},always);
 assert.equal(armor.hiddenTrait,undefined);
 const expected=I.hiddenWeaponTraits[found.hiddenTrait];
 assert.equal(expected.damage,180);
 assert.equal(expected.chance,.2);
});
