import { env } from 'cloudflare:workers';
import { getSelectedServerSave } from '../../../../lib/server-saves';
import { buildSchema } from '../../../../lib/build-schema';
import { creationClassById } from '../../../../lib/character-classes';
import '../../../../public/game/items-engine.js';
const Items=(globalThis as any).IroncladItems;
import { createInSlot, firstFreeSlot, rosterFromPayload, type Vault } from '../../../../lib/character-mutations';
import { ensurePublicCharacterIds, syncCurrentHallOfFame } from '../../../../lib/hall-of-fame';

export async function POST(request: Request) {
  const userId = request.headers.get('oai-authenticated-user-id');
  if (!userId) return new Response('Sign in to create a character.', { status: 401 });
  if (request.headers.get('Origin') !== new URL(request.url).origin) return new Response('Origin mismatch.', { status: 403 });
  let data:FormData;
  try {
    if(Number(request.headers.get('Content-Length'))>8192)return new Response('Character form is too large.',{status:413});
    const raw=await request.text();if(raw.length>8192)return new Response('Character form is too large.',{status:413});
    data=await new Response(raw,{headers:{'Content-Type':request.headers.get('Content-Type')||''}}).formData();
  } catch { return new Response('Invalid character form.',{status:400}); }
  const rawName=data.get('name');
  const name = typeof rawName==='string'?rawName.trim():'';
  if (!name || name.length > 18) return new Response('Use a robot name of 1–18 characters.', { status: 400 });
  const chassis=String(data.get('chassis')??'0'),legacyArchetype=data.get('archetype');
  const legacyClasses:Record<string,string>={strength:'juggernaut',intelligence:'arcanist',willpower:'warden',dexterity:'stalker'};
  const classId=String(data.get('classId')??(typeof legacyArchetype==='string'?legacyClasses[legacyArchetype]:null)??'juggernaut');
  const olderClasses:Record<string,{id:string;passive:'reactive-armor'|'assault-calibration'|'evasion-matrix';skill:'shock-burst'|'repair-pulse'|'phase-drive'}>={juggernaut:{id:'strength',passive:'reactive-armor',skill:'shock-burst'},ravager:{id:'strength',passive:'assault-calibration',skill:'phase-drive'},arcanist:{id:'intelligence',passive:'assault-calibration',skill:'shock-burst'},warden:{id:'willpower',passive:'reactive-armor',skill:'repair-pulse'},stalker:{id:'dexterity',passive:'evasion-matrix',skill:'phase-drive'}};
  const selectedClass=Object.hasOwn(creationClassById,classId)?creationClassById[classId]:Object.hasOwn(olderClasses,classId)?olderClasses[classId]:null;
  const color=String(data.get('color')??'#d8c7a0'),accent=String(data.get('accent')??'#ff6b2d');
  if(chassis!=='0'||!selectedClass||(data.has('archetype')&&!legacyClasses[String(legacyArchetype)])||!/^#[\da-f]{6}$/i.test(color)||!/^#[\da-f]{6}$/i.test(accent))return new Response('Choose a valid class and paint colors.',{status:400});
  const { serverId, save } = await getSelectedServerSave(userId);
  if (!serverId) return new Response('Select an available server first.', { status: 409 });
  if(data.has('serverId')&&data.get('serverId')!==serverId)return new Response('Your selected server changed. Return to server selection.',{status:409});
  const roster = rosterFromPayload(save?.payload ?? null);
  ensurePublicCharacterIds(roster);
  const requestedSlot = data.get('slot');
  const slot = requestedSlot === null ? firstFreeSlot(roster) : /^[0-2]$/.test(String(requestedSlot)) ? Number(requestedSlot) : -1;
  if (slot < 0 || roster[slot]) return new Response('Choose an empty character slot.', { status: 409 });
  const slots = ['head','chassis','shoulders','arms','hands','legs','drive','reactor','module','weapon'];
  const newCharacter = {
    publicCharacterId: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    name, chassis: 0, head: 0, weapon: 0, drive: 0, color, accent, classId,
    attributes: { strength: 10, intelligence: 10, willpower: 10, dexterity: 10 }, archetype:selectedClass.id,
    combat:{passive:selectedClass.passive,skill:selectedClass.skill,consumables:{repairKits:3,energyCells:3}},
    gear: { shoulders: -1, arms: -1, hands: -1, legs: -1, reactor: -1, module: -1 },
    progression: { level: 1, rebirth: 0, xp: 0, lifetimeXp: 0, cycle: 'initial', attributeBudget: 0 },
    forging: Object.fromEntries(slots.map(slot => [slot, Array.from({length:3}, () => ({quality:0,plus:0,sockets:0,gems:0}))])),
    inventoryV2: { version: 2, items: [], equipped: {}, prunedStatic: true },
  };
  // Give each new character three pre-equipped level-1 items, exactly once.
  // No random-drop-only hidden trait can appear on starter equipment.
  Items.starterKit(newCharacter,()=>crypto.randomUUID());
  const build = buildSchema.parse(newCharacter);
  const held = await env.DB!.prepare('SELECT stash,materials FROM empty_roster_vaults WHERE user_id=? AND server_id=?').bind(userId,serverId).first<{stash:string;materials:string}>();
  const heldMaterials=held?JSON.parse(held.materials):null;
  const heldVault: Vault | undefined = held ? { stash: JSON.parse(held.stash), materials: {scrap:heldMaterials.scrap||0}, materialItems:heldMaterials.materialItems||[] } : undefined;
  const next = createInSlot(roster,slot,build,heldVault);
  Items.ensureStackItems(next);
  const updatedAt = new Date().toISOString();
  const statement = save
    ? env.DB!.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND server_id=? AND revision=?').bind(JSON.stringify(next),updatedAt,userId,serverId,save.revision)
    : env.DB!.prepare('INSERT INTO server_robot_saves (user_id,server_id,payload,revision,updated_at) VALUES (?,?,?,1,?) ON CONFLICT(user_id,server_id) DO NOTHING').bind(userId,serverId,JSON.stringify(next),updatedAt);
  const result = await statement.run();
  if (!result.meta.changes) return new Response('Your roster changed. Reload character select and try again.', { status: 409 });
  await syncCurrentHallOfFame(env.DB, userId, serverId, next, updatedAt);
  if (held) await env.DB!.prepare('DELETE FROM empty_roster_vaults WHERE user_id=? AND server_id=?').bind(userId,serverId).run();
  return Response.redirect(new URL('/characters', request.url), 303);
}
