import assert from 'node:assert/strict';
import { createAiPilot, advanceAiPilot, agencyRivals } from '../lib/active-ai-engine.js';

let id = 0;
const newId = () => `agency-progression-${++id}`;

for (let slot = 10; slot < 16; slot++) {
  let seed = 31917 + slot;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000);
  let pilot = createAiPilot(slot, '2027-08-01T00:00:00.000Z', newId, { agencyStart: 'fresh' });
  const firstId = pilot.build.publicCharacterId;
  const initialLevel = pilot.build.progression.level;
  const initialGear = pilot.build.inventoryV2.items.map(item => item.id);
  const actions = new Set();

  for (let minute = 1; minute <= 2880; minute++) {
    const healthyDefenseTurn = slot === 14 && pilot.battle?.status === 'active'
      && pilot.battle.player.hp >= pilot.battle.player.maxHp * .45;
    const result = advanceAiPilot(pilot, {
      now: new Date(Date.parse('2027-08-01T00:00:00.000Z') + minute * 60_000).toISOString(),
      rateMultiplier: 1, random, newId,
    });
    pilot = structuredClone(result.pilot);
    actions.add(result.action);
    if (healthyDefenseTurn) assert.notEqual(result.battleAction ?? result.action, 'skill', 'FBI attacks while healthy instead of cycling its shield.');
  }

  const name = agencyRivals[slot - 10].name;
  assert.equal(pilot.build.name, name);
  assert.equal(pilot.build.publicCharacterId, firstId, `${name} keeps its identity.`);
  assert.ok(pilot.encounters > 0, `${name} starts real PvE encounters.`);
  assert.ok(pilot.wins > 0, `${name} completes victories through combat turns.`);
  assert.ok(pilot.build.progression.level > initialLevel, `${name} levels from earned XP.`);
  assert.ok(pilot.build.inventoryV2.items.some(item => !initialGear.includes(item.id)), `${name} obtains new equipment.`);
  assert.ok(actions.has('buy') || actions.has('enhance'), `${name} improves equipment through normal item rules.`);
  assert.ok(pilot.build.inventoryV2.silver >= 0, `${name} never overspends credits.`);
}

console.log('PASS: all six fresh agency rivals fight, win, level, obtain gear and improve equipment over repeated turns.');
