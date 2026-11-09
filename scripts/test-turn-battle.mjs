import assert from 'node:assert/strict';
import { readFile, readdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import ts from 'typescript';

const temp = await mkdtemp(path.join(os.tmpdir(), 'ironclad-turn-battle-'));
let sql;
try {
  const compile = async (name, source) => writeFile(path.join(temp, name), ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
  const routeSource = (await readFile('app/api/turn-battle/route.ts', 'utf8'))
    .replace("import {env} from 'cloudflare:workers';", 'const env=globalThis.__ironcladTestEnv;')
    .replace("from 'zod'", `from '${import.meta.resolve('zod')}'`)
    .replace("'../../../lib/server-saves'", "'./server-saves.mjs'")
    .replace("'../../../lib/servers'", "'./servers.mjs'")
    .replace("'../../../lib/server-rates'", "'./server-rates.mjs'")
    .replace("'../../../lib/wastelands'", "'./wastelands.mjs'")
    .replace("'../../../lib/wasteland-encounters'", "'./wasteland-encounters.mjs'")
    .replace("import '../../../public/game/items-engine.js';", '')
    .replace("import '../../../public/game/turn-combat.js';", '');
  await compile('route.mjs', routeSource);
  await writeFile(path.join(temp, 'server-saves.mjs'), `export async function getSelectedServerSave(userId){const db=globalThis.__ironcladTestEnv.DB;const account=await db.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').bind(userId).first();const serverId=account?.server_id??null;return{serverId,save:serverId?await db.prepare('SELECT payload,revision FROM server_robot_saves WHERE user_id=? AND server_id=?').bind(userId,serverId).first():null};}`);
  await writeFile(path.join(temp, 'servers.mjs'), `export async function getPlayableServer(id){return ['vanguard','forge'].includes(id)?{id,rateMultiplier:id==='forge'?4.5:1}:null;}`);
  await compile('server-rates.mjs', await readFile('lib/server-rates.ts', 'utf8'));
  await compile('wastelands.mjs', await readFile('lib/wastelands.ts', 'utf8'));
  await compile('wasteland-encounters.mjs', (await readFile('lib/wasteland-encounters.ts', 'utf8')).replace("'./wastelands'", "'./wastelands.mjs'"));
  await import(pathToFileURL(path.resolve('public/game/items-engine.js')));
  await import(pathToFileURL(path.resolve('public/game/turn-combat.js')));
  const I = globalThis.IroncladItems;
  sql = new DatabaseSync(path.join(temp, 'battle.sqlite'));
  for (const file of (await readdir('drizzle')).filter(file => /^\d{4}_.*\.sql$/.test(file)).sort()) sql.exec(await readFile(path.join('drizzle', file), 'utf8'));
  const db = {
    prepare(query) { return { query, values: [], bind(...values) { return { query, values, async first() { return sql.prepare(query).get(...values) ?? null; }, async run() { return { meta: { changes: Number(sql.prepare(query).run(...values).changes) } }; } }; } }; },
    async batch(statements) { sql.exec('BEGIN'); try { const results = statements.map(statement => ({ meta: { changes: Number(sql.prepare(statement.query).run(...statement.values).changes) } })); sql.exec('COMMIT'); return results; } catch (error) { sql.exec('ROLLBACK'); throw error; } },
  };
  globalThis.__ironcladTestEnv = { DB: db };
  const { GET, POST } = await import(pathToFileURL(path.join(temp, 'route.mjs')));
  const user = 'combat-fixture', serverId = 'vanguard', now = new Date().toISOString();
  sql.prepare('INSERT INTO player_accounts(user_id,callsign,server_id,created_at) VALUES(?,?,?,?)').run(user, 'COMBAT FIXTURE', serverId, now);
  function character(name, archetype, classId) {
    const build = { publicCharacterId: crypto.randomUUID(), name, classId, archetype, chassis: 0, head: 0, weapon: 0, drive: 0, color: '#d8c7a0', accent: '#ff6b2d', attributes: { strength: 10, intelligence: 10, willpower: 10, dexterity: 10 }, gear: { shoulders: -1, arms: -1, hands: -1, legs: -1, reactor: -1, module: -1 }, progression: { level: 1, rebirth: 0, xp: 0, lifetimeXp: 0, cycle: 'initial', attributeBudget: 0 }, combat: { passive: 'evasion-matrix', skill: 'phase-drive', consumables: { repairKits: 3, energyCells: 3 } }, inventoryV2: { version: 2, items: [], equipped: {}, prunedStatic: true } };
    I.starterKit(build, () => crypto.randomUUID());
    return build;
  }
  const builds = [character('RAIL TEST', 'dexterity', 'dexterity'), character('PHANTOM TEST', 'assassin', 'assassin')];
  sql.prepare('INSERT INTO server_robot_saves(user_id,server_id,payload,revision,updated_at) VALUES(?,?,?,?,?)').run(user, serverId, JSON.stringify(builds), 1, now);
  sql.prepare('INSERT INTO player_play_context(user_id,server_id,pilot,destination,updated_at) VALUES(?,?,?,?,?)').run(user, serverId, 0, 'arena', now);
  const request = (method, body, selectedServer = serverId) => new Request('https://arena.example/api/turn-battle' + (method === 'GET' ? `?serverId=${selectedServer}` : ''), { method, headers: { 'oai-authenticated-user-id': user, ...(method === 'POST' ? { Origin: 'https://arena.example', 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify({ ...body, serverId: selectedServer }) } : {}) });
  const post = async body => { const response = await POST(request('POST', body)); return { status: response.status, data: await response.json() }; };
  const get = async () => { const response = await GET(request('GET')); return { status: response.status, data: await response.json() }; };
  const save = () => JSON.parse(sql.prepare('SELECT payload FROM server_robot_saves WHERE user_id=? AND server_id=?').get(user, serverId).payload);
  assert.equal((await get()).data.battle, null);
  const [firstStart, concurrentStart] = await Promise.all([post({ action: 'start', pilot: 0, tier: 'regular', difficulty: 'rookie' }), post({ action: 'start', pilot: 0, tier: 'regular', difficulty: 'rookie' })]);
  let result = firstStart;
  assert.equal(result.status, 200);
  const battle = result.data.battle;
  assert.equal(concurrentStart.status, 200);
  assert.equal(concurrentStart.data.battle.id, battle.id);
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM turn_battles WHERE user_id=? AND server_id=? AND status='active'").get(user, serverId).count, 1);
  assert.equal(battle.characterId, builds[0].publicCharacterId);
  assert.equal(battle.player.classId, 'dexterity');
  assert.deepEqual(battle.player.classTechnique, { name: 'Precision Volley', cost: 25 }, 'Battle state exposes the canonical class skill for the combat UI.');
  assert.equal(battle.player.weapon, I.itemForSlot(builds[0], 'weapon').name);
  assert.equal(battle.player.bp, I.power(builds[0]).total);
  assert.equal(battle.player.maxHp, I.combatStats(builds[0]).hp);
  assert.equal((await get()).data.battle.id, battle.id, 'Refresh resumes the same battle.');
  result = await post({ action: 'start', pilot: 0 });
  assert.equal(result.data.resumed, true);
  assert.equal(result.data.battle.id, battle.id);
  const bad = await post({ action: 'turn', battleId: battle.id, version: 1, command: 'skill', choice: 'not-a-skill' });
  assert.equal(bad.status, 400);
  assert.equal((await get()).data.battle.version, 1, 'Failed action cannot advance the battle.');
  sql.prepare('UPDATE player_play_context SET pilot=1 WHERE user_id=? AND server_id=?').run(user, serverId);
  assert.equal((await get()).data.battle, null, 'Another character cannot see this battle.');
  assert.equal((await post({ action: 'start', pilot: 0 })).status, 409);
  assert.equal((await post({ action: 'turn', battleId: battle.id, version: 1, command: 'attack' })).status, 409);
  sql.prepare('UPDATE player_play_context SET pilot=0 WHERE user_id=? AND server_id=?').run(user, serverId);
  const weakened = JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(battle.id).state);
  weakened.enemy.hp = 1; weakened.enemy.dodge = 0; weakened.enemy.block = 0;
  sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(weakened), battle.id);
  result = await post({ action: 'turn', battleId: battle.id, version: 1, command: 'skill', choice: 'class-technique' });
  assert.equal(result.status, 200);
  assert.equal(result.data.battle.outcome, 'victory');
  assert.ok(result.data.battle.log.some(entry => entry.text.includes('Precision Volley')));
  assert.equal((await get()).data.battle.outcome, 'victory', 'Victory survives refresh.');
  const before = save()[0];
  result = await post({ action: 'claim', battleId: battle.id, version: 2 });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(result.data.reward.xp, 60);
  assert.ok(result.data.reward.credits > 0);
  const after = save()[0];
  assert.equal(after.progression.lifetimeXp - before.progression.lifetimeXp, result.data.reward.xp);
  assert.equal(after.inventoryV2.items.length, before.inventoryV2.items.length + 1);
  assert.equal(after.inventoryV2.silver - (before.inventoryV2.silver ?? 0), result.data.reward.credits);
  assert.equal((await get()).data.battle.claimed, true, 'Claimed state survives refresh and Garage reload.');
  assert.equal((await post({ action: 'claim', battleId: battle.id, version: 2 })).status, 409);
  assert.equal(save()[0].inventoryV2.items.length, after.inventoryV2.items.length, 'Duplicate claim cannot grant another item.');
  assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM reward_claims WHERE match_id=?').get(battle.id).count, 1);
  const armed = save();
  const damageBeforeGear = I.combatStats(armed[0]).damage;
  const equippedDrop = I.makeItem({ id: crypto.randomUUID(), slot: 'weapon', model: 1, rarity: 2, origin: 'found', itemLevel: 1 }, () => .5);
  equippedDrop.requiredClass = 'dexterity'; equippedDrop.hiddenTrait = 'static_disruption'; equippedDrop.affixes[0].ga = true;
  armed[0].inventoryV2.items.push(equippedDrop); I.equipItem(armed[0], equippedDrop.id);
  assert.notEqual(I.combatStats(armed[0]).damage, damageBeforeGear);
  const bpBeforeUpgrade = I.power(armed[0]).total;
  I.modify(equippedDrop, 'enhance');
  assert.equal(I.power(armed[0]).total, bpBeforeUpgrade + 1, 'Enhancement changes canonical Battle Power.');
  sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(armed), user, serverId);
  result = await post({ action: 'start', pilot: 0 });
  assert.equal(result.status, 200);
  const second = result.data.battle;
  assert.equal(second.player.weapon, equippedDrop.name);
  assert.equal(second.player.hiddenTrait, equippedDrop.hiddenTrait);
  assert.equal(second.player.bp, I.power(armed[0]).total);
  assert.equal(second.player.damage, I.combatStats(armed[0]).damage);
  const suppliesBefore = save()[0].combat.consumables.repairKits;
  result = await post({ action: 'turn', battleId: second.id, version: 1, command: 'item', choice: 'repair' });
  assert.equal(result.status, 200);
  assert.equal(save()[0].combat.consumables.repairKits, suppliesBefore - 1);
  assert.equal((await post({ action: 'turn', battleId: second.id, version: 1, command: 'item', choice: 'repair' })).status, 409);
  assert.equal(save()[0].combat.consumables.repairKits, suppliesBefore - 1, 'Stale action cannot consume a second supply.');
  const secondState = JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(second.id).state);
  secondState.enemy.hp = 1; secondState.enemy.dodge = 0; secondState.enemy.block = 0;
  sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(secondState), second.id);
  result = await post({ action: 'turn', battleId: second.id, version: 2, command: 'skill', choice: 'class-technique' });
  assert.equal(result.data.battle.outcome, 'victory');
  const packed = save();
  while (packed[0].inventoryV2.items.length < I.backpackCapacity) packed[0].inventoryV2.items.push(I.makeItem({ id: crypto.randomUUID(), slot: 'head', model: 0, rarity: 0, origin: 'found', itemLevel: 1 }, () => .5));
  sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(packed), user, serverId);
  const xpBeforeFullBag = save()[0].progression.lifetimeXp;
  assert.equal((await post({ action: 'claim', battleId: second.id, version: 3 })).status, 409);
  assert.equal(save()[0].progression.lifetimeXp, xpBeforeFullBag);
  const freed = save(); freed[0].inventoryV2.items.pop();
  sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(freed), user, serverId);
  const concurrentClaims = await Promise.all([post({ action: 'claim', battleId: second.id, version: 3 }), post({ action: 'claim', battleId: second.id, version: 3 })]);
  assert.deepEqual(concurrentClaims.map(entry => entry.status).sort(), [200, 409]);
  assert.equal(save()[0].inventoryV2.items.length, I.backpackCapacity);
  result = await post({ action: 'start', pilot: 0 });
  const cycleBattle = result.data.battle;
  const rebirthed = save(); rebirthed[0].progression.cycle = 'new-cycle';
  sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(rebirthed), user, serverId);
  assert.equal((await post({ action: 'turn', battleId: cycleBattle.id, version: 1, command: 'attack' })).status, 409);
  sql.prepare('UPDATE player_play_context SET pilot=1 WHERE user_id=? AND server_id=?').run(user, serverId);
  result = await post({ action: 'start', pilot: 1 });
  assert.equal(result.status, 200);
  const previousId = result.data.battle.id;
  const replaced = save(); replaced[1] = character('NEW PHANTOM', 'assassin', 'assassin');
  sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(replaced), user, serverId);
  assert.equal((await get()).data.battle, null, 'Slot reuse cannot inherit the deleted character’s battle.');
  assert.equal((await post({ action: 'claim', battleId: previousId, version: 1 })).status, 409);
  assert.equal((await post({ action: 'turn', battleId: previousId, version: 1, command: 'attack' })).status, 409);
  result = await post({ action: 'start', pilot: 1 });
  assert.equal(result.status, 200);
  const freshBattle = result.data.battle;
  const concurrentTurns = await Promise.all([
    post({ action: 'turn', battleId: freshBattle.id, version: 1, command: 'attack' }),
    post({ action: 'turn', battleId: freshBattle.id, version: 1, command: 'attack' }),
  ]);
  assert.deepEqual(concurrentTurns.map(entry => entry.status).sort(), [200, 409], 'Two tabs cannot submit the same turn twice.');
  result = concurrentTurns.find(entry => entry.status === 200);
  assert.equal(result.data.battle.version, 2);
  assert.equal((await get()).data.battle.version, 2, 'Only one turn survives a concurrent request.');
  assert.ok(result.data.battle.log.some(entry => entry.type === 'attack' || entry.type === 'critical'));
  result = await post({ action: 'turn', battleId: freshBattle.id, version: 2, command: 'run' });
  assert.equal(result.data.battle.outcome, 'escaped');
  assert.equal((await post({ action: 'claim', battleId: freshBattle.id, version: 3 })).status, 409);
  result = await post({ action: 'start', pilot: 1 });
  const doomed = result.data.battle;
  const doomedState = JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(doomed.id).state);
  doomedState.player.hp = 1; doomedState.player.dodge = 0; doomedState.enemy.damage = 99999;
  sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(doomedState), doomed.id);
  result = await post({ action: 'turn', battleId: doomed.id, version: 1, command: 'attack' });
  assert.equal(result.data.battle.outcome, 'defeat');
  assert.equal((await post({ action: 'claim', battleId: doomed.id, version: 2 })).status, 409);
  assert.equal((await post({ action: 'start', pilot: 1, source: 'wastelands', region: 'scrapyard' })).status, 403, 'Level gate is server enforced.');
  result = await post({ action: 'start', pilot: 1, source: 'wastelands', region: 'outskirts', tier: 'world', difficulty: 'elite' });
  assert.equal(result.status, 200);
  const hunt = result.data.battle;
  assert.equal(hunt.mode, 'wastelands');
  assert.equal(hunt.region, 'outskirts');
  assert.equal(hunt.tier, 'regular', 'Client cannot select a world boss.');
  assert.equal(hunt.difficulty, 'rookie', 'Client cannot increase or forge regional difficulty.');
  const huntState = JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(hunt.id).state);
  huntState.enemy.hp = 1; huntState.enemy.dodge = 0; huntState.enemy.block = 0;
  sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(huntState), hunt.id);
  result = await post({ action: 'turn', battleId: hunt.id, version: 1, command: 'skill', choice: 'class-technique' });
  assert.equal(result.data.battle.outcome, 'victory');
  assert.equal(typeof result.data.battle.equipmentDrop, 'boolean', 'Equipment eligibility is saved with victory.');
  const noDropState = JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(hunt.id).state);
  noDropState.equipmentDrop = false;
  sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(noDropState), hunt.id);
  const fullHuntBag = save();
  while (fullHuntBag[1].inventoryV2.items.length < I.backpackCapacity) fullHuntBag[1].inventoryV2.items.push(I.makeItem({ id: crypto.randomUUID(), slot: 'head', model: 0, rarity: 0, origin: 'found', itemLevel: 1 }, () => .5));
  sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(fullHuntBag), user, serverId);
  const huntXpBefore = save()[1].progression.lifetimeXp;
  result = await post({ action: 'claim', battleId: hunt.id, version: 2 });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(result.data.reward.item, null, 'No-drop hunt does not require backpack space.');
  assert.equal(save()[1].inventoryV2.items.length, I.backpackCapacity);
  assert.ok(save()[1].progression.lifetimeXp > huntXpBefore);
  assert.equal((await post({ action: 'claim', battleId: hunt.id, version: 2 })).status, 409);
  const addLocation = (id, world, kind = 'raider-camp', visibility = 'published', minimumLevel = 1) => sql.prepare(
    'INSERT INTO wasteland_locations(id,server_id,name,region,kind,description,minimum_level,discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
  ).run(id, world, id.toUpperCase(), 'outskirts', kind, 'A test field location.', minimumLevel, 10000, visibility, 'global', 'never', now, now, user);
  const discover = id => sql.prepare(
    'INSERT INTO wasteland_player_discoveries(user_id,server_id,location_id,character_id,discovered_at) VALUES(?,?,?,?,?)'
  ).run(user, serverId, id, save()[1].publicCharacterId, now);
  addLocation('camp-undiscovered', serverId);
  addLocation('camp-disabled', serverId, 'raider-camp', 'disabled'); discover('camp-disabled');
  addLocation('camp-locked', serverId, 'raider-camp', 'published', 10); discover('camp-locked');
  addLocation('facility', serverId, 'hidden-facility'); discover('facility');
  addLocation('other-world-camp', 'forge'); discover('other-world-camp');
  assert.equal((await post({ action: 'start', pilot: 1, locationId: 'camp-undiscovered' })).status, 400, 'Camp IDs require a Wastelands source.');
  for (const locationId of ['camp-undiscovered', 'camp-disabled', 'camp-locked', 'facility', 'other-world-camp'])
    assert.equal((await post({ action: 'start', pilot: 1, source: 'wastelands', region: 'outskirts', locationId })).status, 403, `Reject inaccessible camp ${locationId}.`);
  addLocation('camp-open', serverId); discover('camp-open');
  const campBag = save(); campBag[1].inventoryV2.items.pop();
  sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(campBag), user, serverId);
  const beforeCamp = save()[1];
  result = await post({ action: 'start', pilot: 1, source: 'wastelands', region: 'outskirts', locationId: 'camp-open', tier: 'world', difficulty: 'elite' });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  const campBattle = result.data.battle;
  assert.equal(campBattle.locationId, 'camp-open');
  assert.equal(campBattle.locationName, 'CAMP-OPEN');
  assert.equal(campBattle.campStage, 1);
  assert.equal(campBattle.enemy.name, 'Raider Patrol');
  assert.equal(campBattle.tier, 'regular', 'Camp entry cannot forge a stronger reward tier.');
  assert.equal((await get()).data.battle.locationId, 'camp-open', 'Camp identity survives refresh.');
  const campState = JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(campBattle.id).state);
  campState.enemy.hp = 1; campState.enemy.dodge = 0; campState.enemy.block = 0;
  sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(campState), campBattle.id);
  result = await post({ action: 'turn', battleId: campBattle.id, version: 1, command: 'skill', choice: 'class-technique' });
  assert.equal(result.data.battle.outcome, 'victory');
  result = await post({ action: 'claim', battleId: campBattle.id, version: 2 });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(save()[1].progression.lifetimeXp - beforeCamp.progression.lifetimeXp, result.data.reward.xp);
  assert.equal((await post({ action: 'claim', battleId: campBattle.id, version: 2 })).status, 409);
  const commanderBag = save(); commanderBag[1].inventoryV2.items.pop();
  sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(commanderBag), user, serverId);
  result = await post({ action: 'start', pilot: 1, source: 'wastelands', region: 'outskirts', locationId: 'camp-open', tier: 'regular' });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  const commander = result.data.battle;
  assert.equal(commander.campStage, 2);
  assert.equal(commander.tier, 'boss', 'The final stage uses the existing boss reward tier.');
  assert.equal(commander.enemy.name, 'Raider Commander');
  const commanderState = JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(commander.id).state);
  commanderState.enemy.hp = 1; commanderState.enemy.dodge = 0; commanderState.enemy.block = 0;
  sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(commanderState), commander.id);
  result = await post({ action: 'turn', battleId: commander.id, version: 1, command: 'skill', choice: 'class-technique' });
  assert.equal(result.data.battle.outcome, 'victory');
  assert.equal(result.data.battle.equipmentDrop, true, 'Existing boss drops remain guaranteed.');
  result = await post({ action: 'claim', battleId: commander.id, version: 2 });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.ok(result.data.reward.item, 'Commander rewards use the existing boss loot rule.');
  assert.equal((await post({ action: 'claim', battleId: commander.id, version: 2 })).status, 409);
  assert.equal((await post({ action: 'start', pilot: 1, source: 'wastelands', region: 'outskirts', locationId: 'camp-open' })).status, 409, 'A secured camp cannot be restarted.');
  assert.equal((await POST(request('POST', { action: 'start', pilot: 1 }, 'forge'))).status, 409);
  console.log('PASS: selected-character Arena and Wastelands battles, two-stage discovered Raider Camps and access gates, trusted enemy rolls, Attack/Skills/Items/Run, victory/defeat, refresh, failed and concurrent turns, rewards/no-drop rewards, duplicate claim, full backpack, stale supply, rebirth cycle, slot reuse, and server switching.');
} finally {
  sql?.close();
  await rm(temp, { recursive: true, force: true });
}
