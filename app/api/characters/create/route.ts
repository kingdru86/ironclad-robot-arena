import { env } from 'cloudflare:workers';
import { getSelectedServerSave } from '../../../../lib/server-saves';
import { buildSchema } from '../../../../lib/build-schema';

export async function POST(request: Request) {
  const userId = request.headers.get('oai-authenticated-user-id');
  if (!userId) return new Response('Sign in to create a character.', { status: 401 });
  if (request.headers.get('Origin') !== new URL(request.url).origin) return new Response('Origin mismatch.', { status: 403 });
  const data = await request.formData();
  const name = String(data.get('name') || '').trim();
  if (!name || name.length > 18) return new Response('Use a robot name of 1–18 characters.', { status: 400 });
  const { serverId, save } = await getSelectedServerSave(userId);
  if (!serverId) return new Response('Select an available server first.', { status: 409 });
  if (save) return Response.redirect(new URL('/characters', request.url), 303);
  const slots = ['head','chassis','shoulders','arms','hands','legs','drive','reactor','module','weapon'];
  const build = buildSchema.parse({
    name, chassis: 0, head: 0, weapon: 0, drive: 0, color: '#d8c7a0', accent: '#ff6b2d',
    attributes: { strength: 10, intelligence: 10, willpower: 10, dexterity: 10 }, archetype: 'strength',
    gear: { shoulders: -1, arms: -1, hands: -1, legs: -1, reactor: -1, module: -1 },
    progression: { level: 1, rebirth: 0, xp: 0, lifetimeXp: 0, cycle: 'initial' },
    forging: Object.fromEntries(slots.map(slot => [slot, Array.from({length:3}, () => ({quality:0,plus:0,sockets:0,gems:0}))])),
    inventoryV2: { version: 2, items: [], equipped: {}, prunedStatic: true },
  });
  await env.DB!.prepare('INSERT INTO server_robot_saves (user_id,server_id,payload,revision,updated_at) VALUES (?,?,?,1,?) ON CONFLICT(user_id,server_id) DO NOTHING').bind(userId, serverId, JSON.stringify([build]), new Date().toISOString()).run();
  return Response.redirect(new URL('/characters', request.url), 303);
}
