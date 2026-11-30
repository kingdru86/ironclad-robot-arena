import '../public/game/items-engine.js';
import '../public/game/turn-combat.js';

const items = globalThis.IroncladItems;
const combat = globalThis.IroncladTurnCombat;

export const aiPilotLimit = 16;
export const agencyRivals = Object.freeze([
  {name:'NSA',agency:'NSA',targetBP:300,archetype:'ninja'},
  {name:'NSA Headquarters',agency:'NSA',targetBP:450,archetype:'intelligence'},
  {name:'CIA',agency:'CIA',targetBP:350,archetype:'assassin'},
  {name:'CIA Headquarters',agency:'CIA',targetBP:550,archetype:'dragon_warrior'},
  {name:'FBI',agency:'FBI',targetBP:425,archetype:'strength'},
  {name:'FBI Headquarters',agency:'FBI',targetBP:725,archetype:'trojan'},
]);
export const agencyRivalStartSlot = 10;

// Stable names make each saved AI robot recognizable across sessions and worlds.
export const standardAiNames = Object.freeze([
  'Vex Mercer', 'Nyla Forge', 'Kade Vector', 'Mara Wraith', 'Iris Cipher',
  'Ronan Rift', 'Sera Hex', 'Vale Drifter', 'Nova Reaver', 'Orion Axiom',
]);
export function robotPilotName(slot) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= agencyRivalStartSlot) throw Error('Invalid standard AI pilot slot.');
  return standardAiNames[slot];
}
export function migratePilotName(pilot,slot) {
  if (slot >= agencyRivalStartSlot || !pilot?.build) return false;
  const name=robotPilotName(slot);
  if (pilot.build.name===name) return false;
  pilot.build.name=name;
  return true;
}
const classes = [
  ['strength','reactive-armor','shock-burst'],
  ['trojan','assault-calibration','phase-drive'],
  ['dexterity','evasion-matrix','phase-drive'],
  ['assassin','evasion-matrix','phase-drive'],
  ['ninja','evasion-matrix','phase-drive'],
  ['monk','reactive-armor','repair-pulse'],
  ['pirate','assault-calibration','shock-burst'],
  ['dragon_warrior','assault-calibration','shock-burst'],
  ['willpower','reactive-armor','repair-pulse'],
  ['intelligence','assault-calibration','shock-burst'],
];
const slots = Object.keys(items.slots);

export function createAiPilot(index, now = new Date().toISOString(), newId = () => crypto.randomUUID(), options = {}) {
  if (!Number.isInteger(index) || index < 0 || index >= aiPilotLimit) throw Error('Invalid AI pilot slot.');
  const agency = index >= agencyRivalStartSlot ? agencyRivals[index - agencyRivalStartSlot] : null;
  const agencyStart = options.agencyStart === 'fresh' ? 'fresh' : 'legacy';
  const [defaultClass, passive, skill] = classes[index % classes.length];
  const archetype = agency?.archetype ?? defaultClass;
  const classBehavior = classes.find(entry => entry[0] === archetype);
  const selectedPassive = agencyStart === 'fresh' && agency ? classBehavior?.[1] ?? passive : passive;
  const selectedSkill = agencyStart === 'fresh' && agency ? classBehavior?.[2] ?? skill : skill;
  const build = {
    publicCharacterId: newId(), createdAt: now, name: agency?.name ?? robotPilotName(index),
    chassis: 0, head: 0, weapon: 0, drive: 0, color: '#8495a3', accent: '#65c6df',
    classId: archetype, archetype,
    attributes: { strength: 10, intelligence: 10, willpower: 10, dexterity: 10 },
    combat: { passive: options.behavior?.passive ?? selectedPassive, skill: options.behavior?.skill ?? selectedSkill, consumables: { repairKits: 3, energyCells: 3 } },
    gear: { shoulders: -1, arms: -1, hands: -1, legs: -1, reactor: -1, module: -1 },
    progression: { level: 1, rebirth: 0, xp: 0, lifetimeXp: 0, cycle: 'initial', attributeBudget: 0 },
    forging: Object.fromEntries(slots.map(slot => [slot, Array.from({ length: 3 }, () => ({ quality: 0, plus: 0, sockets: 0, gems: 0 }))])),
    inventoryV2: { version: 2, items: [], equipped: {}, prunedStatic: true, silver: 0 },
  };
  items.starterKit(build, newId);
  items.ensureStackItems([build]);
  if (agency) {
    build.agency = agency.agency;
    build.agencyRival = true;
    build.agencyStart = agencyStart;
    if (agencyStart === 'fresh') return { build, battle: null, wins: 0, losses: 0, draws: 0, encounters: 0, actions: 0, lastActionAt: now };
    // Agency adversaries carry persistent, non-tradable itemized power.
    // Their BP is derived from equipped items, never from a fake ranking override.
    build.progression.level = 70;
    build.attributes = {strength:70,intelligence:70,willpower:70,dexterity:70};
    for (const slot of slots) {
      if (items.itemForSlot(build,slot)) {
        const old = items.itemForSlot(build,slot);
        build.inventoryV2.items = build.inventoryV2.items.filter(item => item.id !== old.id);
        delete build.inventoryV2.equipped[slot];
      }
      const item = items.makeItem({id:newId(),slot,model:index % 3,rarity:4,origin:'found',itemLevel:70},()=>.5);
      delete item.requiredClass;
      item.enhancement = 12;
      item.name = agency.agency+' '+slot.toUpperCase()+' MK-V';
      item.description = 'Agency-exclusive equipment. Bound permanently to this AI rival.';
      item.npcBound = true;
      build.inventoryV2.items.push(item);
      items.equipItem(build,item.id);
    }
    calibrateAgencyEquipment(build,agency.targetBP);
  }
  return { build, battle: null, wins: 0, losses: 0, draws: 0, encounters: 0, actions: 0, lastActionAt: now };
}


/**
 * Adjust only NPC-owned equipment calibration, preserving identity, drops,
 * upgrades, and progression. Rebalances already-saved agency rivals as well
 * as new pilots. A live battle snapshot is discarded only if its rival BP
 * was calibrated under an old balance version.
 */
export function calibrateAgencyEquipment(build,targetBP) {
  if (!build?.agencyRival || !Number.isSafeInteger(targetBP) || targetBP < 0) return false;
  const equipped=slots.map(slot=>items.itemForSlot(build,slot)).filter(Boolean);
  if (!equipped.length) throw Error('Agency rival has no equipment.');
  let changed=false;
  for (const item of equipped) {
    if (item.npcBound!==true) throw Error('Agency rival has unbound equipment.');
    if (item.agencyPower!==0) changed=true;
    item.agencyPower=0;
  }
  const base=items.power(build).total;
  if (base>targetBP) throw Error('Agency target BP is below equipped item BP.');
  const deficit=targetBP-base,quotient=Math.floor(deficit/equipped.length),remainder=deficit%equipped.length;
  equipped.forEach((item,i)=>{item.agencyPower=quotient+(i<remainder?1:0)});
  if (items.power(build).total!==targetBP) throw Error('Agency BP calibration mismatch.');
  return changed;
}

function chooseAction(state) {
  const player = state.player;
  if (player.hp < player.maxHp * .35 && player.supplies.repair > 0) return { action: 'item', choice: 'repair' };
  const defensive = ['strength', 'juggernaut', 'willpower', 'warden'].includes(player.classId);
  const useTechnique = !defensive || player.hp < player.maxHp * .45;
  const techniqueCost = player.classTechnique?.cost ?? 25;
  if (useTechnique && player.energy < techniqueCost && player.supplies.energy > 0) return { action: 'item', choice: 'energy' };
  if (useTechnique && state.turn % 3 === 0 && player.energy >= techniqueCost) return { action: 'skill', choice: 'class-technique' };
  return { action: 'attack' };
}

function equipUpgrade(build, item) {
  if (!items.canEquipClass(build, item)) return false;
  const current = items.itemForSlot(build, item.slot);
  if (current && (items.itemBP(current) > items.itemBP(item) ||
      (items.itemBP(current) === items.itemBP(item) && current.itemLevel >= item.itemLevel))) return false;
  items.equipItem(build, item.id);
  return true;
}

function freeBackpackSlot(build) {
  const inv = build.inventoryV2;
  if (inv.items.length < items.backpackCapacity) return;
  const equipped = new Set(Object.values(inv.equipped));
  const spare = inv.items.filter(item => !equipped.has(item.id) && item.id !== inv.offhandWeaponId)
    .sort((a,b) => items.itemBP(a)-items.itemBP(b))[0];
  if (spare) items.salvage(build, build, spare.id);
}

function claimVictory(pilot, state, rateMultiplier, random, newId) {
  const build = pilot.build;
  if (![1, 4.5].includes(rateMultiplier)) throw Error('Invalid world reward rate.');
  const base = items.progression.matchRewards({ winner: 0, mode: 'hunt', enemyTier: 'regular', pilot: 0,
    difficulty: state.difficulty || 'rookie', progressionSnapshot: { level: state.aiStartLevel, rebirth: build.progression.rebirth, cycle: build.progression.cycle } });
  const xp = Math.round(base.xp * rateMultiplier), credits = Math.round(base.credits * rateMultiplier);
  items.progression.addExperience(build, xp);
  build.inventoryV2.silver = (build.inventoryV2.silver || 0) + credits;
  freeBackpackSlot(build);
  if (random() < .35 && build.inventoryV2.items.length < items.backpackCapacity) {
    const slot = slots[Math.floor(random() * slots.length)];
    const itemLevel = Math.max(1, Math.min(items.progression.rules.levelCap, state.aiStartLevel + Math.floor(random() * 15) - 7));
    const item = items.makeItem({ id: newId(), slot, model: Math.floor(random() * 3),
      rarity: items.progression.rollRarity('regular', random), origin: 'found', itemLevel }, random);
    item.acquired = { source: 'ai-pve', at: pilot.lastActionAt };
    build.inventoryV2.items.push(item);
    equipUpgrade(build, item);
  }
  pilot.wins++;
  return { xp, credits };
}

function buyUpgrade(build, newId) {
  const stock = items.vendorStock(build);
  for (const slot of ['head','chassis','weapon']) {
    const current = items.itemForSlot(build, slot), offer = stock.find(entry => entry.id === slot);
    if (!offer || (current && current.itemLevel >= offer.level) || (build.inventoryV2.silver || 0) < offer.price) continue;
    freeBackpackSlot(build);
    if (build.inventoryV2.items.length >= items.backpackCapacity) continue;
    const result = items.vendorPurchase(build, slot, newId);
    if (result.item) items.equipItem(build, result.item.id);
    return slot;
  }
  return null;
}

function buySupplies(build, newId) {
  const credits = build.inventoryV2.silver || 0;
  for (const type of ['repair', 'energy']) {
    const stock = items.vendorStock(build).find(entry => entry.id === type);
    if (stock && items.stackCount(build, type) < 1 && credits >= stock.price) {
      items.vendorPurchase(build, type, newId);
      return type;
    }
  }
  return null;
}

export function advanceAiPilot(pilot, { now = new Date().toISOString(), rateMultiplier = 1, random = Math.random, newId = () => crypto.randomUUID() } = {}) {
  const next = structuredClone(pilot);
  next.lastActionAt = now;
  next.actions++;
  if (next.battle?.status === 'active') {
    const action = chooseAction(next.battle);
    next.battle = combat.act(next.battle, action, random);
    for (const type of ['repair','energy']) items.setStackCount(next.build, type, next.battle.player.supplies[type]);
    next.build.combat.consumables.repairKits = next.battle.player.supplies.repair;
    next.build.combat.consumables.energyCells = next.battle.player.supplies.energy;
    if (next.battle.status === 'finished') {
      const outcome = next.battle.outcome;
      if (outcome === 'victory') claimVictory(next, next.battle, rateMultiplier, random, newId);
      else if (outcome === 'defeat') next.losses = (next.losses || 0) + 1;
      else if (outcome === 'draw') next.draws = (next.draws || 0) + 1;
      next.battle = null;
      return { pilot: next, action: outcome, battleAction: action.action };
    }
    return { pilot: next, action: action.action };
  }
  const supplied = buySupplies(next.build, newId);
  if (supplied) return { pilot: next, action: 'buy-supply', item: supplied };
  const purchased = buyUpgrade(next.build, newId);
  if (purchased) return { pilot: next, action: 'buy', item: purchased };
  const weapon = items.itemForSlot(next.build, 'weapon');
  if (weapon && !weapon.locked && weapon.enhancement < Math.min(12, Math.floor(next.wins / 5))) {
    items.modify(weapon, 'enhance');
    return { pilot: next, action: 'enhance', item: weapon.name };
  }
  if (next.build.progression.level === items.progression.rules.levelCap && next.build.progression.rebirth < items.progression.rules.rebirthCap) {
    items.progression.rebirth(next.build, newId());
    return { pilot: next, action: 'rebirth' };
  }
  next.build.combat.consumables.repairKits = items.stackCount(next.build, 'repair');
  next.build.combat.consumables.energyCells = items.stackCount(next.build, 'energy');
  next.battle = combat.create(next.build, { tier: 'regular', difficulty: 'rookie', pilot: 0 }, random);
  next.battle.aiStartLevel = next.build.progression.level;
  next.encounters = (next.encounters || 0) + 1;
  return { pilot: next, action: 'start' };
}

// A human can submit many turns during a short visit. Give a scheduled pilot
// the same opportunity, while ending its visit after one resolved encounter.
export function advanceAiPilotSession(pilot, options = {}, maxDecisions = 20) {
  if (!Number.isInteger(maxDecisions) || maxDecisions < 1 || maxDecisions > 20) throw Error('Invalid AI session length.');
  let result = advanceAiPilot(pilot, options);
  for (let decision = 1; decision < maxDecisions; decision++) {
    if (['victory', 'defeat', 'draw', 'rebirth'].includes(result.action)) break;
    result = advanceAiPilot(result.pilot, options);
  }
  return result;
}

// Ordinary pilots have different play habits, as human players do. Each visit
// still uses normal combat, costs, loot rolls, and rewards; no level or BP is
// assigned directly. Keep the per-heartbeat workload bounded for all ten.
export function advanceStandardAiVisit(pilot, slot, options = {}) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= agencyRivalStartSlot) throw Error('Invalid standard AI pilot slot.');
  const sessions = 1 + Math.floor(slot / 3);
  let result = advanceAiPilotSession(pilot, options);
  for (let visit = 1; visit < sessions; visit++) {
    if (result.action === 'rebirth') break;
    result = advanceAiPilotSession(result.pilot, options);
  }
  return result;
}
