import assert from 'node:assert/strict';
import '../public/game/items-engine.js';

const I = globalThis.IroncladItems;
const build = {
  archetype: 'strength', head: 0, chassis: 0, drive: 0, weapon: 0, gear: {},
  attributes: { strength: 10, intelligence: 10, willpower: 10, dexterity: 10 },
  progression: { level: 70, rebirth: 3 },
  inventoryV2: { version: 2, items: [], equipped: {} },
};
const item = I.makeItem({ id: 'admin-kingdru-mythic-15000-v1', slot: 'weapon', model: 2, weaponKind: 'hammer', rarity: 4, origin: 'found', itemLevel: 70 }, () => .5);
item.baseValue = 15000;
item.fixedHitDamage = 15000;
item.requiredClass = 'strength';
delete item.hiddenTrait;
const ordinaryDamage = I.combatStats(build).damage;
build.inventoryV2.items.push(item);
I.equipItem(build, item.id);
assert.equal(I.combatStats(build).damage, 15000);
assert.equal(I.weaponDamage(build), 15000);
assert.equal(I.canEquipClass(build, item), true);
assert.equal(I.canEquipClass({ archetype: 'dexterity' }, item), false);
I.removeItem(build, item.id);
assert.notEqual(I.combatStats(build).damage, 15000);
assert.ok(ordinaryDamage > 0);
console.log('KINGDRU Mythic weapon damage and class restriction passed.');
