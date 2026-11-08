import { env } from 'cloudflare:workers';
import { getServers, type ServerId } from './servers';
import { getServerSave } from './server-saves';

export type CharacterSummary = {
  slot: number;
  name: string;
  level: number;
  frame: string;
  archetype: string;
  battlePower: number;
};

const frames = ['Vanguard', 'Wraith', 'Bastion'];
const archetypes: Record<string, string> = {
  strength: 'Juggernaut', trojan: 'Ravager',
  dexterity: 'Railgunner', assassin: 'Phantom',
  intelligence: 'Pyrocore', thunderstriker: 'Voltstriker',
  willpower: 'Aegis', monk: 'Lifeforge',
  ninja: 'Specter', pirate: 'Bombardier',
  dragon_warrior: 'Drakon', windwalker: 'Zephyr',
};
const classes: Record<string,string> = {juggernaut:'Juggernaut',ravager:'Ravager',arcanist:'Arcanist',warden:'Warden',stalker:'Stalker'};
const slots = ['head', 'chassis', 'shoulders', 'arms', 'hands', 'legs', 'drive', 'reactor', 'module', 'weapon'];

const object = (value: unknown): Record<string, any> | null => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : null;
const integer = (value: unknown, fallback: number, min: number, max: number) => Number.isInteger(value) ? Math.min(max, Math.max(min, value as number)) : fallback;

function inventoryPower(build: Record<string, any>, level: number) {
  const inventory = object(build.inventoryV2);
  if (!inventory || !Array.isArray(inventory.items) || !object(inventory.equipped)) return null;
  const equippedIds = new Set(Object.values(inventory.equipped).filter(id => typeof id === 'string'));
  const equipped = inventory.items.filter(item => object(item) && equippedIds.has(item.id));
  let total = level + integer(object(build.progression)?.rebirth, 0, 0, 5) * 5;
  let setPieces = 0;
  for (const raw of equipped) {
    const item = object(raw)!;
    total += integer(item.rarity, 0, 0, 4) + 1;
    total += integer(item.enhancement, 0, 0, 12);
    const sockets = Array.isArray(item.sockets) ? item.sockets.slice(0, 2) : [];
    total += sockets.length * 3;
    total += Array.isArray(item.affixes) ? item.affixes.filter(affix => object(affix)?.ga === true).length * 2 : 0;
    total += sockets.reduce((sum: number, rawGem: unknown) => {
      const gem = object(rawGem);
      if (!gem) return sum;
      if (gem.type === 'legacy') return sum + 1;
      return sum + (integer(gem.rank, 0, 0, 10) === 10 ? 15 : 0);
    }, 0);
    if (item.set === 'voidreign') { total += 2; setPieces++; }
  }
  if (setPieces >= 5) total += 10;
  return total;
}

function legacyPower(build: Record<string, any>, level: number) {
  let total = level + integer(object(build.progression)?.rebirth, 0, 0, 5) * 5;
  const gear = object(build.gear) ?? {};
  const forging = object(build.forging) ?? {};
  for (const slot of slots) {
    const selected = ['head', 'chassis', 'drive', 'weapon'].includes(slot) ? build[slot] : gear[slot];
    const index = integer(selected, -1, -1, 2);
    const rows = Array.isArray(forging[slot]) ? forging[slot] : [];
    const item = object(rows[index]);
    if (!item) continue;
    const multiplier = slot === 'weapon' && index === 1 ? 2 : 1;
    total += multiplier * (integer(item.quality, 0, 0, 4) + integer(item.plus, 0, 0, 12) + integer(item.sockets, 0, 0, 2) + integer(item.gems, 0, 0, 2));
  }
  return total;
}

export function summarizeCharacters(payload: unknown): CharacterSummary[] {
  if (!Array.isArray(payload)) return [];
  return payload.slice(0, 3).flatMap((raw, index) => {
    const build = object(raw);
    if (!build) return [];
    const progression = object(build.progression);
    const level = integer(progression?.level, 1, 1, 140);
    const chassis = integer(build.chassis, 0, 0, 2);
    const archetype = typeof build.classId === 'string' && classes[build.classId] ? classes[build.classId] : typeof build.archetype === 'string' ? archetypes[build.archetype] ?? 'Unassigned' : 'Unassigned';
    const name = typeof build.name === 'string' && build.name.trim() ? build.name.trim().slice(0, 18) : `CHARACTER ${String(index + 1).padStart(2, '0')}`;
    return [{ slot: index + 1, name, level, frame: frames[chassis], archetype, battlePower: inventoryPower(build, level) ?? legacyPower(build, level) }];
  });
}

export async function getCharacterRosters(userId: string, currentServerId: ServerId) {
  if (!env.DB) throw new Error('Roster service is unavailable.');
  await getServerSave(userId, currentServerId);
  const rows = await env.DB.prepare('SELECT server_id,payload FROM server_robot_saves WHERE user_id=?').bind(userId).all<{ server_id: string; payload: string }>();
  const rosters: Record<ServerId, CharacterSummary[]> = Object.fromEntries((await getServers()).map(server => [server.id, []]));
  for (const row of rows.results || []) {
    if (!(row.server_id in rosters)) continue;
    try { rosters[row.server_id as ServerId] = summarizeCharacters(JSON.parse(row.payload)); }
    catch { rosters[row.server_id as ServerId] = []; }
  }
  return rosters;
}
