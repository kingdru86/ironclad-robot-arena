import assert from 'node:assert/strict';
import { createAiPilot, advanceAiPilot, aiPilotLimit } from '../lib/active-ai-engine.js';

assert.equal(aiPilotLimit, 10);
assert.throws(() => createAiPilot(10), /Invalid AI pilot slot/);
const ids = new Set();
for (let slot = 0; slot < aiPilotLimit; slot++) {
  const original = createAiPilot(slot);
  assert.equal(original.build.inventoryV2.items.length, 3);
  assert.equal(original.build.progression.level, 1);
  assert.equal(original.build.inventoryV2.silver, 0);
  assert.ok(!ids.has(original.build.publicCharacterId));
  ids.add(original.build.publicCharacterId);
  const started = advanceAiPilot(original);
  assert.equal(started.action, 'start');
  assert.equal(started.pilot.battle.status, 'active');
  assert.equal(original.battle, null, 'Advancing must not mutate the saved input.');
  assert.ok(started.pilot.battle.enemy.damage < 50, 'Ordinary enemy damage must match starter item scale.');
}

let pilot = createAiPilot(4);
for (let turn = 0; turn < 1200 && pilot.build.progression.level === 1; turn++) {
  pilot = advanceAiPilot(pilot, { random: () => .5 }).pilot;
}
assert.ok(pilot.wins > 0, 'The AI must earn at least one actual PvE victory.');
assert.ok(pilot.build.progression.level > 1, 'Real victories must advance character progression.');
assert.ok(pilot.build.inventoryV2.silver > 0, 'Victories must persist earned credits.');
assert.ok(pilot.build.inventoryV2.items.length <= 30);
const actions = new Set();
for (let turn = 0; turn < 8000 && (!actions.has('buy') || !actions.has('enhance')); turn++) {
  const result = advanceAiPilot(pilot, { random: () => .5 });
  pilot = result.pilot;
  actions.add(result.action);
}
assert.ok(actions.has('buy'), 'Earned credits should eventually buy better trader gear.');
assert.ok(actions.has('enhance'), 'Earned wins should eventually improve a weapon.');
assert.ok(pilot.build.inventoryV2.items.length <= 30);
console.log('PASS: ten distinct saved AI pilots use bounded inventory and ordinary turn combat.');
console.log('PASS: a pilot earns wins, credits and levels through real battle outcomes.');
console.log('PASS: a pilot buys trader equipment and enhances a weapon while staying within inventory capacity.');
