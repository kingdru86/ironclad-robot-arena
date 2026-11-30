import assert from 'node:assert/strict';
import { createAiPilot, advanceAiPilot, advanceAiPilotSession, advanceStandardAiVisit, aiPilotLimit, agencyRivalStartSlot, agencyRivals, standardAiNames } from '../lib/active-ai-engine.js';

assert.equal(aiPilotLimit, 16);
assert.equal(agencyRivalStartSlot, 10);
assert.throws(() => createAiPilot(16), /Invalid AI pilot slot/);
const ids = new Set();
for (let slot = 0; slot < agencyRivalStartSlot; slot++) {
  const original = createAiPilot(slot);
  assert.equal(original.build.name,standardAiNames[slot]);
  assert.equal(original.build.inventoryV2.items.length, 3);
  assert.equal(original.build.progression.level, 1);
  assert.equal(original.build.inventoryV2.silver, 0);
  assert.ok(!ids.has(original.build.publicCharacterId));
  ids.add(original.build.publicCharacterId);
  const started = advanceAiPilot(original);
  assert.equal(started.action, 'start');
  assert.equal(started.pilot.battle.status, 'active');
  assert.equal(original.battle, null, 'Advancing must not mutate the saved input.');
  assert.ok(started.pilot.battle.enemy.damage >= 30 && started.pilot.battle.enemy.damage <= started.pilot.battle.player.damage,
    'Ordinary rookie enemy damage must use the corrected item scale without exceeding the starter pilot.');
}
for (let slot = agencyRivalStartSlot; slot < aiPilotLimit; slot++) {
  const old = createAiPilot(slot);
  const fresh = createAiPilot(slot, new Date().toISOString(), () => crypto.randomUUID(), {agencyStart:'fresh'});
  const identity = agencyRivals[slot - agencyRivalStartSlot];
  assert.equal(old.build.name,identity.name);
  assert.equal(fresh.build.name,identity.name);
  assert.equal(fresh.build.agency,identity.agency);
  assert.equal(fresh.build.archetype,identity.archetype);
  assert.equal(fresh.build.progression.level,1);
  assert.equal(fresh.build.progression.rebirth,0);
  assert.equal(fresh.build.progression.xp,0);
  assert.equal(fresh.build.inventoryV2.silver,0);
  assert.equal(fresh.build.inventoryV2.items.length,3);
  assert.ok(fresh.build.inventoryV2.items.every(item=>!item.npcBound && !item.agencyPower));
  assert.ok(globalThis.IroncladItems.power(fresh.build).total < 300);
  assert.equal(fresh.battle,null);
  const reborn=advanceAiPilot(old);
  assert.equal(reborn.action,'rebirth','Existing capped rivals must follow the normal rebirth rule.');
  assert.equal(reborn.pilot.build.progression.rebirth,1);
}

let pilot = createAiPilot(4);
for (let turn = 0; turn < 1200 && pilot.build.progression.level === 1; turn++) {
  pilot = advanceAiPilot(pilot, { random: () => .5 }).pilot;
}
assert.ok(pilot.wins > 0, 'The AI must earn at least one actual PvE victory.');
assert.ok(pilot.build.progression.level > 1, 'Real victories must advance character progression.');
assert.ok(pilot.build.inventoryV2.silver > 0, 'Victories must persist earned credits.');
assert.ok(pilot.build.inventoryV2.items.length <= 30);
let sessionPilot = createAiPilot(0);
let resolvedSessions = 0;
for (let visit = 0; visit < 40 && sessionPilot.wins === 0; visit++) {
  const before = sessionPilot.actions;
  const result = advanceAiPilotSession(sessionPilot, { random: () => .5 });
  sessionPilot = result.pilot;
  assert.ok(sessionPilot.actions - before <= 20, 'A visit must stay bounded.');
  if (result.action === 'victory') resolvedSessions++;
}
assert.equal(resolvedSessions, 1, 'An AI visit must surface a genuine completed encounter.');
assert.equal(sessionPilot.wins, 1, 'The resolved encounter grants one victory.');
assert.ok(sessionPilot.build.progression.lifetimeXp > 0, 'The victory earns ordinary XP.');
const earnedLevels = new Set(), earnedPower = new Set();
const activity = [];
for (let slot = 0; slot < agencyRivalStartSlot; slot++) {
  let individual = createAiPilot(slot);
  let seed = 12345 + slot * 1009;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000);
  for (let visit = 0; visit < 12; visit++) {
    const before = individual.actions;
    individual = advanceStandardAiVisit(individual, slot, { random }).pilot;
    assert.ok(individual.actions - before <= 20 * (1 + Math.floor(slot / 3)), 'Each pilot has a bounded ordinary-action budget.');
  }
  activity.push({slot,level:individual.build.progression.level,wins:individual.wins,actions:individual.actions});
  earnedLevels.add(individual.build.progression.level);
  earnedPower.add(globalThis.IroncladItems.power(individual.build).total);
}
assert.ok(earnedLevels.size >= 4, 'Regular pilots should reach varied levels through real encounters.');
assert.ok(earnedPower.size >= 5, 'Their earned gear and levels should yield varied Battle Power.');
assert.ok(activity.every(pilot=>pilot.wins>0&&pilot.actions>0), 'Every visible level must be backed by actual play.');
assert.throws(()=>advanceStandardAiVisit(createAiPilot(0),10),/Invalid standard AI pilot slot/);
let freshAgency=createAiPilot(10,new Date().toISOString(),()=>crypto.randomUUID(),{agencyStart:'fresh'});
for(let turn=0;turn<1500&&freshAgency.build.progression.level===1;turn++)
  freshAgency=advanceAiPilot(freshAgency,{random:()=>.5}).pilot;
assert.ok(freshAgency.wins>0,'A reset agency NPC must win real encounters.');
assert.ok(freshAgency.build.progression.level>1,'A reset agency NPC must level through earned XP.');
assert.ok(freshAgency.build.inventoryV2.silver>0,'A reset agency NPC must earn credits through combat.');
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
