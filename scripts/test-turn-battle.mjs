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
    .replace("import {agencyRivalStartSlot,aiPilotLimit} from '../../../lib/active-ai-engine.js';", 'const agencyRivalStartSlot=10,aiPilotLimit=16;')
    .replace("'../../../lib/agency-ai'", "'./agency-ai.mjs'")
    .replace("import '../../../public/game/items-engine.js';", '')
    .replace("import '../../../public/game/turn-combat.js';", '');
  await compile('route.mjs', routeSource);
  await writeFile(path.join(temp, 'server-saves.mjs'), `export async function getSelectedServerSave(userId){const db=globalThis.__ironcladTestEnv.DB;const account=await db.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').bind(userId).first();const serverId=account?.server_id??null;return{serverId,save:serverId?await db.prepare('SELECT payload,revision FROM server_robot_saves WHERE user_id=? AND server_id=?').bind(userId,serverId).first():null};}`);
  await writeFile(path.join(temp, 'servers.mjs'), `export async function getPlayableServer(id){return ['vanguard','forge'].includes(id)?{id,mode:id==='forge'?'blitz':'seasonal',roundNumber:1,isOpen:true,status:'online',rateMultiplier:id==='forge'?4.5:1}:null;} export async function getServers(){return [];} export async function getServer(id){return getPlayableServer(id);}`);
  await compile('hall.mjs',(await readFile('lib/hall-of-fame.ts','utf8')).replace("import '../public/game/items-engine.js';",'').replaceAll("'./servers'","'./servers.mjs'"));
  await compile('agency-ai.mjs',(await readFile('lib/agency-ai.ts','utf8')).replace("'./servers'","'./servers.mjs'")
    .replace("'./active-ai-engine.js'",`'${pathToFileURL(path.resolve('lib/active-ai-engine.js')).href}'`)
    .replace("'./hall-of-fame'","'./hall.mjs'")
    .replace("'./ai-play-window.js'","'./window.mjs'"));
  await writeFile(path.join(temp,'window.mjs'),'export function aiPlayWindow(){return {active:true}}');
  await compile('server-rates.mjs', await readFile('lib/server-rates.ts', 'utf8'));
  await compile('wastelands.mjs', await readFile('lib/wastelands.ts', 'utf8'));
  await compile('wasteland-encounters.mjs', (await readFile('lib/wasteland-encounters.ts', 'utf8')).replace("'./wastelands'", "'./wastelands.mjs'"));
  await import(pathToFileURL(path.resolve('public/game/items-engine.js')));
  await import(pathToFileURL(path.resolve('public/game/turn-combat.js')));
  const I = globalThis.IroncladItems;
  sql = new DatabaseSync(path.join(temp, 'battle.sqlite'));
  for (const file of (await readdir('drizzle')).filter(file => /^\d{4}_.*\.sql$/.test(file)).sort()) sql.exec(await readFile(path.join('drizzle', file), 'utf8'));
  const db = {
    prepare(query) { return { query, values: [], bind(...values) { return { query, values, async first() { return sql.prepare(query).get(...values) ?? null; }, async all() { return {results:sql.prepare(query).all(...values)}; }, async run() { return { meta: { changes: Number(sql.prepare(query).run(...values).changes) } }; } }; } }; },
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
  const legacyBattle = globalThis.IroncladTurnCombat.create(builds[0], { difficulty: 'rookie' }, () => .5);
  assert.ok(legacyBattle.player.damage >= 50, 'An equipped starter weapon must use combat damage units.');
  assert.equal(legacyBattle.damageScaleVersion, 2);
  delete legacyBattle.damageScaleVersion;
  legacyBattle.player.damage = 6; legacyBattle.enemy.damage = 5;
  globalThis.IroncladTurnCombat.act(legacyBattle, { action: 'attack' }, () => .5);
  assert.equal(legacyBattle.player.damage, 60, 'An old saved battle receives the corrected player damage once.');
  assert.equal(legacyBattle.enemy.damage, 50, 'The enemy receives the same scale correction.');
  globalThis.IroncladTurnCombat.act(legacyBattle, { action: 'attack' }, () => .5);
  assert.equal(legacyBattle.player.damage, 60, 'A continued battle must not rescale again.');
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
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM player_activity WHERE id=? AND category='loot'").get('loot:'+battle.id+':'+builds[0].publicCharacterId).count,1,'A claimed item creates one durable character receipt.');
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
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_world_events WHERE event_key='first-clear:camp-open' AND event_type='first_clear'").get().count,1,'Only a claimed commander victory creates the public first-clear record.');
  assert.equal((await post({ action: 'start', pilot: 1, source: 'wastelands', region: 'outskirts', locationId: 'camp-open' })).status, 409, 'A secured camp cannot be restarted.');
  sql.prepare("UPDATE wasteland_locations SET reset_mode='daily' WHERE id='camp-open'").run();
  result = await post({ action: 'start', pilot: 1, source: 'wastelands', region: 'outskirts', locationId: 'camp-open' });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(result.data.battle.campStage, 1, 'A daily camp starts a new clear window without deleting its old victories.');
  assert.match(result.data.battle.campCycle, /^\d{4}-\d\d-\d\dT00:00:00.000Z$/);
  assert.equal((await post({ action: 'turn', battleId: result.data.battle.id, version: 1, command: 'run' })).data.battle.outcome, 'escaped');
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM turn_battles WHERE json_extract(state,'$.locationId')='camp-open' AND claimed_at IS NOT NULL").get().count, 2, 'Replay leaves historical rewards and clears untouched.');
  sql.prepare("UPDATE wasteland_locations SET reset_mode='manual' WHERE id='camp-open'").run();
  assert.equal((await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'camp-open'})).status,409,'A manual camp remains cleared until staff opens a new cycle.');
  const manualCycle='manual-reset:camp-open:'+crypto.randomUUID();
  sql.prepare("INSERT INTO wasteland_world_events(event_key,server_id,location_id,event_type,title,body,occurred_at) VALUES(?,?,?,'manual_reset','Manual replay reset','A new cycle opened.',?)").run(manualCycle,serverId,'camp-open',new Date(Date.now()+1000).toISOString());
  result=await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'camp-open'});
  assert.equal(result.status,200,JSON.stringify(result.data));
  assert.equal(result.data.battle.campStage,1,'Manual reset reopens the first camp stage.');
  assert.equal(result.data.battle.campCycle,manualCycle,'Battle snapshots use the staff reset cycle.');
  assert.equal((await post({action:'turn',battleId:result.data.battle.id,version:1,command:'run'})).data.battle.outcome,'escaped');
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM turn_battles WHERE json_extract(state,'$.locationId')='camp-open' AND claimed_at IS NOT NULL").get().count,2,'Manual reset preserves previous rewards and history.');
  addLocation('dungeon-hidden',serverId,'dungeon');
  assert.equal((await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-hidden'})).status,403,'Undiscovered dungeons are private.');
  addLocation('dungeon-open',serverId,'dungeon');discover('dungeon-open');
  for(const room of [1,2]){
    const roomBag=save();if(roomBag[1].inventoryV2.items.length>=I.backpackCapacity)roomBag[1].inventoryV2.items.pop();
    sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(roomBag),user,serverId);
    result=await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-open',tier:'world'});
    assert.equal(result.status,200,JSON.stringify(result.data));
    const dungeon=result.data.battle;
    assert.equal(dungeon.dungeonStage,room);
    assert.equal(dungeon.enemy.name,room===1?'Perimeter Sentinel':'Dungeon Guardian');
    assert.equal(dungeon.dungeonPath,'perimeter','Legacy/default rooms keep the regular perimeter route.');
    assert.equal(dungeon.tier,room===1?'regular':'boss','Dungeon tier is server controlled.');
    assert.equal(dungeon.dungeonHazard?.kind,room===1?'collapsing-entry':'energy-surge','Each dungeon room applies its own saved entry hazard.');
    assert.equal(dungeon.dungeonHazard?.amount,room===1?Math.min(dungeon.player.maxHp-1,Math.max(1,Math.round(dungeon.player.maxHp*.05))):Math.min(dungeon.player.maxEnergy,Math.max(1,Math.round(dungeon.player.maxEnergy*.10))));
    assert.equal(room===1?dungeon.player.hp:dungeon.player.energy,(room===1?dungeon.player.maxHp:dungeon.player.maxEnergy)-dungeon.dungeonHazard.amount,'Entry hazard changes the current battle meter.');
    assert.equal((await get()).data.battle.dungeonHazard.kind,dungeon.dungeonHazard.kind,'Hazards survive battle refresh.');
    const dungeonState=JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(dungeon.id).state);
    dungeonState.enemy.hp=1;dungeonState.enemy.dodge=0;dungeonState.enemy.block=0;
    sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(dungeonState),dungeon.id);
    result=await post({action:'turn',battleId:dungeon.id,version:1,command:'skill',choice:'class-technique'});
    assert.equal(result.data.battle.outcome,'victory');
    result=await post({action:'claim',battleId:dungeon.id,version:2});
    assert.equal(result.status,200,JSON.stringify(result.data));
    assert.equal(result.data.objectiveEarned,room===2?'guardian_key':null,'A perimeter clear earns the guardian key but not a Conduit clue.');
    assert.equal((await post({action:'claim',battleId:dungeon.id,version:2})).status,409);
  }
  assert.equal((await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-open'})).status,409,'Cleared dungeon cannot be farmed before reset.');
  addLocation('dungeon-conduit',serverId,'dungeon');discover('dungeon-conduit');
  addLocation('dungeon-linked',serverId,'dungeon');
  const linkId=crypto.randomUUID();
  sql.prepare('INSERT INTO wasteland_dungeon_links(id,server_id,source_location_id,target_location_id,chance_basis_points,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(linkId,serverId,'dungeon-conduit','dungeon-linked',9999,1,user,now,now);
  const cacheId=crypto.randomUUID();
  sql.prepare('INSERT INTO wasteland_secret_caches(id,server_id,location_id,chance_basis_points,scrap_amount,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(cacheId,serverId,'dungeon-conduit',9999,2,1,user,now,now);
  assert.equal((await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-linked'})).status,403,'The linked destination is locked before a guardian claim.');
  const secretId=crypto.randomUUID();
  sql.prepare('INSERT INTO wasteland_secret_branches(id,server_id,parent_location_id,name,chance_basis_points,access_requirement,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run(secretId,serverId,'dungeon-conduit','Buried Guardian',9999,'conduit_clue',1,user,now,now);
  assert.equal((await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-conduit',secretBranchId:secretId})).status,403,'A hidden boss cannot be entered before the room-one discovery roll.');
  for(const room of [1,2]){
    const conduitBag=save();if(conduitBag[1].inventoryV2.items.length>=I.backpackCapacity)conduitBag[1].inventoryV2.items.pop();
    sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(conduitBag),user,serverId);
    if(room===2)assert.equal((await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-conduit',dungeonPath:'perimeter'})).status,400,'The guardian route cannot be overwritten by the browser.');
    result=await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-conduit',...(room===1?{dungeonPath:'conduit'}:{})});
    assert.equal(result.status,200,JSON.stringify(result.data));
    const conduit=result.data.battle;
    assert.equal(conduit.dungeonPath,'conduit','Claimed room-one route carries into the guardian room.');
    assert.equal(conduit.tier,room===1?'enhanced':'boss','The harder route uses existing enhanced rewards; guardian remains boss tier.');
    assert.equal(conduit.enemy.name,room===1?'Conduit Enforcer':'Dungeon Guardian');
    const conduitState=JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(conduit.id).state);
    conduitState.enemy.hp=1;conduitState.enemy.dodge=0;conduitState.enemy.block=0;
    sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(conduitState),conduit.id);
    assert.equal((await post({action:'turn',battleId:conduit.id,version:1,command:'skill',choice:'class-technique'})).data.battle.outcome,'victory');
    const scrapBefore=save().find(Boolean).inventoryV2.materials?.scrap||0;
    const conduitClaim=await post({action:'claim',battleId:conduit.id,version:2});
    assert.equal(conduitClaim.status,200,'Each room still uses the existing single reward claim.');
    assert.equal(conduitClaim.data.objectiveEarned,room===1?'conduit_clue':'guardian_key','Dungeon objectives are saved only by their matching claimed room.');
    if(room===1){
      assert.equal(conduitClaim.data.secretCache?.scrap,2,'The configured cache awards Scrap only after a claimed room-one victory.');
      assert.equal(save().find(Boolean).inventoryV2.materials.scrap,scrapBefore+2,'Cache Scrap is saved in the shared bank.');
      assert.equal((await post({action:'claim',battleId:conduit.id,version:2})).status,409,'Retrying a claim cannot duplicate cache Scrap.');
      assert.equal(save().find(Boolean).inventoryV2.materials.scrap,scrapBefore+2);
    }
    if(room===2)assert.equal(conduitClaim.data.linkedDungeon?.name,'DUNGEON-LINKED','A guardian claim may reveal the configured destination.');
    if(room===1){
      const outcome=sql.prepare('SELECT revealed,cycle FROM wasteland_secret_outcomes WHERE branch_id=? AND character_id=?').get(secretId,save()[1].publicCharacterId);
      assert.equal(outcome?.revealed,1,'A configured guaranteed test roll persists a private branch outcome.');
      const bossBag=save();if(bossBag[1].inventoryV2.items.length>=I.backpackCapacity)bossBag[1].inventoryV2.items.pop();
      sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(bossBag),user,serverId);
      const secretStart=await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-conduit',secretBranchId:secretId});
      assert.equal(secretStart.status,200,JSON.stringify(secretStart.data));
      const secret=secretStart.data.battle;
      assert.equal(secret.secretBoss,true);
      assert.equal(secret.enemy.name,'Buried Guardian');
      assert.equal(secret.tier,'boss','Secret boss uses the existing boss reward tier.');
      const secretState=JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(secret.id).state);
      secretState.enemy.hp=1;secretState.enemy.dodge=0;secretState.enemy.block=0;
      sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(secretState),secret.id);
      assert.equal((await post({action:'turn',battleId:secret.id,version:1,command:'skill',choice:'class-technique'})).data.battle.outcome,'victory');
      assert.equal((await post({action:'claim',battleId:secret.id,version:2})).status,200);
      assert.equal((await post({action:'claim',battleId:secret.id,version:2})).status,409,'Secret boss rewards cannot be claimed twice.');
      assert.equal((await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-conduit',secretBranchId:secretId})).status,403,'Cleared hidden boss cannot be replayed in the same cycle.');
    }
  }
  assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM wasteland_dungeon_link_outcomes WHERE link_id=?').get(linkId).count,1,'The guardian rolls the linked entrance once.');
  const cacheOutcome=sql.prepare('SELECT revealed,scrap_awarded AS scrapAwarded FROM wasteland_secret_cache_outcomes WHERE cache_id=?').get(cacheId);
  assert.equal(cacheOutcome.revealed,1);
  assert.equal(cacheOutcome.scrapAwarded,2,'Cache outcome records its actual award once.');
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_dungeon_objectives WHERE location_id='dungeon-conduit' AND objective='conduit_clue'").get().count,1,'The Conduit clue is persisted once for this character and cycle.');
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_dungeon_objectives WHERE location_id='dungeon-open' AND objective='conduit_clue'").get().count,0,'A perimeter clear cannot forge a Conduit clue.');
  const linkedStart=await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-linked'});
  assert.equal(linkedStart.status,200,JSON.stringify(linkedStart.data));
  assert.equal(linkedStart.data.battle.dungeonStage,1,'A linked destination starts its own ordinary dungeon progression.');
  assert.equal(linkedStart.data.battle.tier,'regular','The linked destination uses canonical room combat.');
  assert.equal((await post({action:'turn',battleId:linkedStart.data.battle.id,version:1,command:'run'})).status,200,'Retreating from a linked room cannot claim a reward.');
  const capped=save();I.setStackCount(capped.find(Boolean).inventoryV2,'scrap',1000000000);
  if(capped[1].inventoryV2.items.length>=I.backpackCapacity)capped[1].inventoryV2.items.pop();
  sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(capped),user,serverId);
  const cappedCacheId=crypto.randomUUID();
  sql.prepare('INSERT INTO wasteland_secret_caches(id,server_id,location_id,chance_basis_points,scrap_amount,grant_equipment,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run(cappedCacheId,serverId,'dungeon-linked',9999,2,1,1,user,now,now);
  const cappedStart=await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-linked'});
  assert.equal(cappedStart.status,200);
  const cappedState=JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(cappedStart.data.battle.id).state);
  cappedState.enemy.hp=1;cappedState.enemy.dodge=0;cappedState.enemy.block=0;
  sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(cappedState),cappedStart.data.battle.id);
  assert.equal((await post({action:'turn',battleId:cappedStart.data.battle.id,version:1,command:'skill',choice:'class-technique'})).data.battle.outcome,'victory');
  const cappedClaim=await post({action:'claim',battleId:cappedStart.data.battle.id,version:2});
  assert.equal(cappedClaim.status,200,'Ordinary dungeon rewards still save when the material bank is full.');
  assert.equal(cappedClaim.data.secretCache?.scrap,0,'A cache cannot overflow the material cap.');
  assert.ok(cappedClaim.data.secretCache?.equipment?.name,'An enabled equipment reward still saves when the Scrap bank is full.');
  const cappedOutcome=sql.prepare('SELECT equipment_item_id AS itemId,equipment_name AS name FROM wasteland_secret_cache_outcomes WHERE cache_id=?').get(cappedCacheId);
  assert.equal(cappedOutcome.name,cappedClaim.data.secretCache.equipment.name);
  assert.ok(save()[1].inventoryV2.items.some(found=>found.id===cappedOutcome.itemId),'The unique cache item is saved in the selected character’s backpack.');
  assert.equal((await post({action:'claim',battleId:cappedStart.data.battle.id,version:2})).status,409,'Retrying a claim cannot grant a second cache item.');
  assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM wasteland_secret_cache_outcomes WHERE cache_id=?').get(cappedCacheId).count,1);
  assert.equal(save().find(Boolean).inventoryV2.materials.scrap,1000000000);
  addLocation('dungeon-chain-third',serverId,'dungeon');
  const chainId=crypto.randomUUID();
  sql.prepare('INSERT INTO wasteland_dungeon_links(id,server_id,source_location_id,target_location_id,chance_basis_points,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(chainId,serverId,'dungeon-linked','dungeon-chain-third',9999,1,user,now,now);
  assert.equal((await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-chain-third'})).status,403,'A chained destination is locked before its guardian reveals the entrance.');
  sql.prepare('INSERT INTO wasteland_dungeon_link_outcomes(link_id,server_id,user_id,character_id,cycle,revealed,rolled_at) VALUES(?,?,?,?,?,?,?)')
    .run(chainId,serverId,user,save()[1].publicCharacterId,'initial',1,now);
  const chainedStart=await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-chain-third'});
  assert.equal(chainedStart.status,200,'A character can enter a dungeon linked from another linked dungeon.');
  assert.equal(chainedStart.data.battle.dungeonStage,1);
  assert.equal((await post({action:'turn',battleId:chainedStart.data.battle.id,version:1,command:'run'})).status,200);
  sql.prepare('UPDATE wasteland_dungeon_link_outcomes SET cycle=? WHERE link_id=?').run('expired',linkId);
  assert.equal((await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-chain-third'})).status,403,'An expired upstream entrance blocks chained entry.');
  sql.prepare('UPDATE wasteland_dungeon_link_outcomes SET cycle=? WHERE link_id=?').run('initial',linkId);
  sql.prepare('UPDATE wasteland_dungeon_links SET enabled=0 WHERE id=?').run(linkId);
  assert.equal((await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-chain-third'})).status,403,'Disabling an upstream entrance blocks chained entry.');
  addLocation('dungeon-full-cache',serverId,'dungeon');discover('dungeon-full-cache');
  const fullCacheId=crypto.randomUUID();
  sql.prepare('INSERT INTO wasteland_secret_caches(id,server_id,location_id,chance_basis_points,scrap_amount,grant_equipment,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run(fullCacheId,serverId,'dungeon-full-cache',9999,2,1,1,user,now,now);
  const fullBag=save();
  while(fullBag[1].inventoryV2.items.length<I.backpackCapacity)
    fullBag[1].inventoryV2.items.push(I.makeItem({id:crypto.randomUUID(),slot:'head',model:0,rarity:0,origin:'found',itemLevel:1},()=>.5));
  sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(fullBag),user,serverId);
  const fullStart=await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-full-cache'});
  assert.equal(fullStart.status,200);
  const fullState=JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(fullStart.data.battle.id).state);
  fullState.enemy.hp=1;fullState.enemy.dodge=0;fullState.enemy.block=0;
  sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(fullState),fullStart.data.battle.id);
  assert.equal((await post({action:'turn',battleId:fullStart.data.battle.id,version:1,command:'skill',choice:'class-technique'})).data.battle.outcome,'victory');
  const fullVictory=JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(fullStart.data.battle.id).state);
  fullVictory.equipmentDrop=false;
  sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(fullVictory),fullStart.data.battle.id);
  const fullClaim=await post({action:'claim',battleId:fullStart.data.battle.id,version:2});
  assert.equal(fullClaim.status,200,'A full backpack does not block XP and credits when the ordinary fight has no item drop.');
  assert.equal(fullClaim.data.secretCache,null,'A full backpack and full Scrap bank skip both cache rewards.');
  assert.equal(save()[1].inventoryV2.items.length,I.backpackCapacity);
  assert.equal(sql.prepare('SELECT revealed,equipment_item_id AS itemId FROM wasteland_secret_cache_outcomes WHERE cache_id=?').get(fullCacheId).revealed,0,'A skipped cache item cannot be rerolled after refresh.');
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_world_events WHERE event_key='first-clear:dungeon-open' AND event_type='first_clear'").get().count,1,'Only a claimed guardian victory creates the dungeon first-clear record.');
  sql.prepare("DELETE FROM wasteland_world_events WHERE event_type='first_clear'").run();
  const backfill=await readFile('scripts/backfill-wasteland-first-clears.sql','utf8');
  sql.exec(backfill);sql.exec(backfill);
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_world_events WHERE event_type='first_clear'").get().count,3,'First-clear reconciliation is repeatable without duplicate records.');
  addLocation('dungeon-key-test',serverId,'dungeon');discover('dungeon-key-test');
  const gatedBranchId=crypto.randomUUID();
  sql.prepare('INSERT INTO wasteland_secret_branches(id,server_id,parent_location_id,name,chance_basis_points,access_requirement,enabled,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run(gatedBranchId,serverId,'dungeon-key-test','Sealed Warden',9999,'guardian_key',1,user,now,now);
  for(const room of [1,2]){
    const bag=save();if(bag[1].inventoryV2.items.length>=I.backpackCapacity)bag[1].inventoryV2.items.pop();
    sql.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1 WHERE user_id=? AND server_id=?').run(JSON.stringify(bag),user,serverId);
    const started=await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-key-test'});
    assert.equal(started.status,200,JSON.stringify(started.data));
    const sealedState=JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(started.data.battle.id).state);
    sealedState.enemy.hp=1;sealedState.enemy.dodge=0;sealedState.enemy.block=0;
    sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(sealedState),started.data.battle.id);
    assert.equal((await post({action:'turn',battleId:started.data.battle.id,version:1,command:'skill',choice:'class-technique'})).data.battle.outcome,'victory');
    assert.equal((await post({action:'claim',battleId:started.data.battle.id,version:2})).status,200);
    if(room===1)assert.equal((await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-key-test',secretBranchId:gatedBranchId})).status,403,'A revealed branch stays sealed until the guardian key is claimed.');
  }
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM wasteland_dungeon_objectives WHERE location_id='dungeon-key-test' AND objective='guardian_key'").get().count,1);
  const unlocked=await post({action:'start',pilot:1,source:'wastelands',region:'outskirts',locationId:'dungeon-key-test',secretBranchId:gatedBranchId});
  assert.equal(unlocked.status,200,'The earned guardian key opens only this character’s revealed branch.');
  assert.equal((await post({action:'turn',battleId:unlocked.data.battle.id,version:1,command:'run'})).status,200);
  // A direct player challenge creates the fixed world roster once; the client cannot choose rival stats or BP.
  assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM active_ai_pilots WHERE server_id=? AND slot BETWEEN 10 AND 15').get(serverId).count,0);
  const challenged=await post({action:'start',pilot:1,source:'agency-rival',aiSlot:10});
  assert.equal(challenged.status,200,JSON.stringify(challenged.data));
  assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM active_ai_pilots WHERE server_id=? AND slot BETWEEN 10 AND 15').get(serverId).count,6);
  const agency=JSON.parse(sql.prepare('SELECT state FROM active_ai_pilots WHERE server_id=? AND slot=10').get(serverId).state);
  assert.equal(I.power(agency.build).total,300);
  assert.equal(challenged.data.battle.enemy.name,'NSA');
  assert.equal(challenged.data.battle.enemy.bp,300,'Enemy BP is computed from the saved rival gear.');
  assert.equal(challenged.data.battle.mode,'agency-rival');
  const challengeState=JSON.parse(sql.prepare('SELECT state FROM turn_battles WHERE id=?').get(challenged.data.battle.id).state);
  challengeState.enemy.hp=1;challengeState.enemy.dodge=0;challengeState.enemy.block=0;
  sql.prepare('UPDATE turn_battles SET state=? WHERE id=?').run(JSON.stringify(challengeState),challenged.data.battle.id);
  const rivalWin=await post({action:'turn',battleId:challenged.data.battle.id,version:1,command:'attack'});
  assert.equal(rivalWin.data.battle.outcome,'victory');
  const rivalResult=sql.prepare('SELECT agency_outcome,ai_slot FROM agency_challenge_results WHERE battle_id=?').get(challenged.data.battle.id);
  assert.equal(rivalResult.agency_outcome,'loss','The agency rival receives one recorded challenge loss.');
  assert.equal(rivalResult.ai_slot,10);
  const inventoryBefore=save()[1].inventoryV2.items.length;
  const rivalClaim=await post({action:'claim',battleId:challenged.data.battle.id,version:2});
  assert.equal(rivalClaim.status,200,'Rival victories award XP and credits.');
  assert.equal(rivalClaim.data.reward.item,null,'Agency-exclusive equipment does not drop.');
  assert.equal(save()[1].inventoryV2.items.length,inventoryBefore);
  assert.equal((await post({action:'claim',battleId:challenged.data.battle.id,version:2})).status,409,
    'Agency rewards remain single-claim.');
  assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM agency_challenge_results WHERE battle_id=?').get(challenged.data.battle.id).count,1,
    'A duplicate claim cannot add another result.');
  const secondChallenge=await post({action:'start',pilot:1,source:'agency-rival',aiSlot:10});
  assert.equal(secondChallenge.status,200);
  assert.equal((await post({action:'turn',battleId:secondChallenge.data.battle.id,version:1,command:'run'})).data.battle.outcome,'escaped');
  assert.equal(sql.prepare('SELECT agency_outcome FROM agency_challenge_results WHERE battle_id=?').get(secondChallenge.data.battle.id).agency_outcome,'escape',
    'A retreat is recorded separately from a win.');
  assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM active_ai_pilots WHERE server_id=? AND slot BETWEEN 10 AND 15').get(serverId).count,6,
    'Repeat challenges do not duplicate the agency roster.');
  assert.equal((await POST(request('POST', { action: 'start', pilot: 1 }, 'forge'))).status, 409);
  console.log('PASS: selected-character Arena and Wastelands battles, two-stage camps and dungeons, secret bosses and linked entrances, access gates, trusted enemy rolls, Attack/Skills/Items/Run, victory/defeat, refresh, failed and concurrent turns, rewards, duplicate claims, full backpack, stale supply, rebirth cycle, slot reuse, and server switching.');
} finally {
  sql?.close();
  await rm(temp, { recursive: true, force: true });
}
