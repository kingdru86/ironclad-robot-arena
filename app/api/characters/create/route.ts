import { env } from 'cloudflare:workers';
import { getSelectedServerSave } from '../../../../lib/server-saves';
import { buildSchema } from '../../../../lib/build-schema';
import { createInSlot, firstFreeSlot, rosterFromPayload, type Vault } from '../../../../lib/character-mutations';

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
  const chassis=String(data.get('chassis')??'0'),archetype=String(data.get('archetype')??'strength');
  const color=String(data.get('color')??'#d8c7a0'),accent=String(data.get('accent')??'#ff6b2d');
  if(!/^[0-2]$/.test(chassis)||!['strength','intelligence','willpower','dexterity'].includes(archetype)||!/^#[\da-f]{6}$/i.test(color)||!/^#[\da-f]{6}$/i.test(accent))return new Response('Choose a valid frame, archetype and paint colors.',{status:400});
  const { serverId, save } = await getSelectedServerSave(userId);
  if (!serverId) return new Response('Select an available server first.', { status: 409 });
  if(data.has('serverId')&&data.get('serverId')!==serverId)return new Response('Your selected server changed. Return to server selection.',{status:409});
  const roster = rosterFromPayload(save?.payload ?? null);
  const requestedSlot = data.get('slot');
  const slot = requestedSlot === null ? firstFreeSlot(roster) : /^[0-2]$/.test(String(requestedSlot)) ? Number(requestedSlot) : -1;
  if (slot < 0 || roster[slot]) return new Response('Choose an empty character slot.', { status: 409 });
  const keys=['strength','intelligence','willpower','dexterity'] as const;
  const allocation=Object.fromEntries(keys.map(key=>[key, Number(data.get('attribute_'+key))]));
  if(keys.some(key=>{
    const raw=data.get('attribute_'+key);
    return typeof raw!=='string'||!/^(?:0|[1-9]|10)$/.test(raw);
  })||keys.reduce((sum,key)=>sum+allocation[key],0)!==30)
    return new Response('Allocate exactly 30 attribute points, with each starting attribute at most 20.',{status:400});
  const slots = ['head','chassis','shoulders','arms','hands','legs','drive','reactor','module','weapon'];
  const build = buildSchema.parse({
    name, chassis: Number(chassis), head: 0, weapon: 0, drive: 0, color, accent,
    attributes: Object.fromEntries(keys.map(key=>[key,10+allocation[key]])), archetype,
    gear: { shoulders: -1, arms: -1, hands: -1, legs: -1, reactor: -1, module: -1 },
    progression: { level: 1, rebirth: 0, xp: 0, lifetimeXp: 0, cycle: 'initial', attributeBudget: 30 },
    forging: Object.fromEntries(slots.map(slot => [slot, Array.from({length:3}, () => ({quality:0,plus:0,sockets:0,gems:0}))])),
    inventoryV2: { version: 2, items: [], equipped: {}, prunedStatic: true },
  });
  const held = await env.DB!.prepare('SELECT stash,materials FROM empty_roster_vaults WHERE user_id=? AND server_id=?').bind(userId,serverId).first<{stash:string;materials:string}>();
  const heldVault: Vault | undefined = held ? { stash: JSON.parse(held.stash), materials: JSON.parse(held.materials) } : undefined;
  const next = createInSlot(roster,slot,build,heldVault);
  const updatedAt = new Date().toISOString();
  const statement = save
    ? env.DB!.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND server_id=? AND revision=?').bind(JSON.stringify(next),updatedAt,userId,serverId,save.revision)
    : env.DB!.prepare('INSERT INTO server_robot_saves (user_id,server_id,payload,revision,updated_at) VALUES (?,?,?,1,?) ON CONFLICT(user_id,server_id) DO NOTHING').bind(userId,serverId,JSON.stringify(next),updatedAt);
  const result = await statement.run();
  if (!result.meta.changes) return new Response('Your roster changed. Reload character select and try again.', { status: 409 });
  if (held) await env.DB!.prepare('DELETE FROM empty_roster_vaults WHERE user_id=? AND server_id=?').bind(userId,serverId).run();
  return Response.redirect(new URL('/characters', request.url), 303);
}
