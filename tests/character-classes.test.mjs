import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { creationClasses } from '../lib/character-classes.ts';
import { buildSchema } from '../lib/build-schema.ts';

const context = { structuredClone };
for (const name of ['items-engine.js', 'class-system.js', 'turn-combat.js']) {
  runInNewContext(readFileSync(new URL('../public/game/' + name, import.meta.url), 'utf8'), context);
}

test('all twelve selectable classes use their original equipment and combat identities', () => {
  assert.equal(creationClasses.length, 12);
  assert.equal(new Set(creationClasses.map(entry => entry.id)).size, 12);
  for (const entry of creationClasses) {
    assert.ok(context.IroncladItems.classIds.includes(entry.id), entry.name);
    assert.ok(context.IroncladItems.starterWeapons[entry.id], entry.name);
    assert.ok(context.IroncladItems.classProfiles[entry.id], entry.name);
    assert.ok(context.IroncladTurnCombat.classTechniques[entry.id], entry.name);
    const build = { archetype: entry.id, classId: entry.id };
    const resolved = context.IroncladClasses.normalize(build);
    assert.equal(resolved.name, entry.name);
    assert.equal(build.archetype, entry.id);
    assert.equal(resolved.primary, entry.primary.toLowerCase());
    assert.equal(resolved.passive, entry.passive);
    assert.equal(resolved.skill, entry.skill);
  }
});

test('the five previously created class IDs keep their original archetype', () => {
  for (const [classId, archetype] of Object.entries({ juggernaut: 'strength', ravager: 'strength', arcanist: 'intelligence', warden: 'willpower', stalker: 'dexterity' })) {
    const build = { classId, archetype };
    context.IroncladClasses.normalize(build);
    assert.equal(build.archetype, archetype);
  }
});

test('all twelve selectable classes produce valid level-one saved builds', () => {
  const slots = ['head', 'chassis', 'shoulders', 'arms', 'hands', 'legs', 'drive', 'reactor', 'module', 'weapon'];
  for (const entry of creationClasses) {
    const build = {
      name: entry.name, classId: entry.id, archetype: entry.id,
      chassis: 0, head: 0, weapon: 0, drive: 0, color: '#d8c7a0', accent: '#ff6b2d',
      attributes: { strength: 10, intelligence: 10, willpower: 10, dexterity: 10 },
      combat: { passive: entry.passive, skill: entry.skill, consumables: { repairKits: 3, energyCells: 3 } },
      gear: { shoulders: -1, arms: -1, hands: -1, legs: -1, reactor: -1, module: -1 },
      progression: { level: 1, rebirth: 0, xp: 0, lifetimeXp: 0, cycle: 'initial', attributeBudget: 0 },
      forging: Object.fromEntries(slots.map(slot => [slot, Array.from({ length: 3 }, () => ({ quality: 0, plus: 0, sockets: 0, gems: 0 }))])),
      inventoryV2: { version: 2, items: [], equipped: {}, prunedStatic: true },
    };
    context.IroncladItems.starterKit(build, () => crypto.randomUUID());
    assert.equal(buildSchema.parse(build).inventoryV2.items.length, 3, entry.name);
  }
});
