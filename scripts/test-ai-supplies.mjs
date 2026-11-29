import assert from 'node:assert/strict';
import { createAiPilot, advanceAiPilot } from '../lib/active-ai-engine.js';

const items = globalThis.IroncladItems;
const random = () => .5;
const newId = () => crypto.randomUUID();
let buyer = createAiPilot(10, '2027-08-01T00:00:00.000Z', newId, { agencyStart: 'fresh' });
items.setStackCount(buyer.build, 'repair', 0);
items.setStackCount(buyer.build, 'energy', 0);
const stock = items.vendorStock(buyer.build);
const repairPrice = stock.find(item => item.id === 'repair').price;
const energyPrice = stock.find(item => item.id === 'energy').price;
buyer.build.inventoryV2.silver = repairPrice + energyPrice;

const repair = advanceAiPilot(buyer, { random, newId });
assert.equal(repair.action, 'buy-supply');
assert.equal(repair.item, 'repair');
assert.equal(items.stackCount(repair.pilot.build, 'repair'), 1);
assert.equal(repair.pilot.build.inventoryV2.silver, energyPrice);
assert.equal(items.stackCount(buyer.build, 'repair'), 0, 'The saved input is unchanged until written.');

const energy = advanceAiPilot(repair.pilot, { random, newId });
assert.equal(energy.action, 'buy-supply');
assert.equal(energy.item, 'energy');
assert.equal(items.stackCount(energy.pilot.build, 'energy'), 1);
assert.equal(energy.pilot.build.inventoryV2.silver, 0);

let fighter = createAiPilot(10, '2027-08-01T00:00:00.000Z', newId, { agencyStart: 'fresh' });
items.setStackCount(fighter.build, 'repair', 0);
items.setStackCount(fighter.build, 'energy', 0);
let victory = false;
for (let turn = 0; turn < 1000 && !victory; turn++) {
  const result = advanceAiPilot(fighter, { random, newId });
  fighter = result.pilot;
  victory = result.action === 'victory';
}
assert.ok(victory, 'The pilot can win without consumables.');
assert.equal(items.stackCount(fighter.build, 'repair'), 0, 'Victory does not create a free Repair Kit.');
assert.equal(items.stackCount(fighter.build, 'energy'), 0, 'Victory does not create a free Energy Cell.');
assert.ok(fighter.build.inventoryV2.silver > 0, 'Victory still awards normal credits.');
console.log('PASS: AI buys supplies at trader prices and victories do not grant free consumables.');
