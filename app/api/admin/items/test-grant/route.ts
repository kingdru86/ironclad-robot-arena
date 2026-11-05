import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../../lib/admin';
import { getPlayerAccount } from '../../../../../lib/player-account';
import { getPlayContext } from '../../../../../lib/play-context';
import { recordActivity } from '../../../../../lib/newspaper';
import { adminAuditStatement } from '../../../../../lib/admin-audit';
import '../../../../../public/game/items-engine.js';

export const dynamic = 'force-dynamic';
const Items = (globalThis as any).IroncladItems;
const itemId = 'admin-test-common-visor-v1';
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: 'Sign in first.' }, 401);
  if (!hasAdminPermission(user.userId,'grant_items')) return json({ error: 'Item-grant permission required.' }, 403);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'Origin mismatch.' }, 403);
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return json({ error: 'JSON required.' }, 415);
  if (!env.DB) return json({ error: 'Item storage is unavailable.' }, 503);
  let body: unknown;
  try { const raw = await request.text(); if (raw.length > 80) return json({ error: 'Invalid request.' }, 413); body = JSON.parse(raw); }
  catch { return json({ error: 'Invalid request.' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body) || (body as Record<string, unknown>).confirm !== true || Object.keys(body).length !== 1) return json({ error: 'Confirm the test item grant.' }, 400);
  try {
    const account = await getPlayerAccount(user.userId);
    if (!account?.serverId) return json({ error: 'Select a server first.' }, 409);
    const context = await getPlayContext(user.userId, account.serverId);
    if (!context) return json({ error: 'Select a character first.' }, 409);
    const row = await env.DB.prepare('SELECT payload,revision FROM server_robot_saves WHERE user_id=? AND server_id=?')
      .bind(user.userId, account.serverId).first<{ payload: string; revision: number }>();
    if (!row) return json({ error: 'Character save not found.' }, 404);
    const builds = JSON.parse(row.payload);
    const build = builds[context.pilot], inventory = build?.inventoryV2;
    if (!inventory?.items) return json({ error: 'Load the character inventory first.' }, 409);
    const existing = builds.some((entry: any) => entry?.inventoryV2?.items?.some((item: any) => item.id === itemId))
      || builds.find(Boolean)?.inventoryV2?.stash?.some((item: any) => item.id === itemId);
    if (existing) return json({ alreadyPresent: true, itemName: 'Iron Test Visor', character: build.name, serverId: account.serverId });
    if (inventory.items.length >= Items.backpackCapacity) return json({ error: `Backpack is full (${Items.backpackCapacity} items).` }, 409);
    const item = Items.makeItem({ id: itemId, slot: 'head', model: 0, rarity: 0, origin: 'found' }, () => 0.5);
    item.name = 'Iron Test Visor';
    item.description = 'Level 1 Common test equipment for checking inventory and item details.';
    inventory.items.push(item);
    const updatedAt = new Date().toISOString();
    const update = env.DB.prepare(`UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=?
      WHERE user_id=? AND server_id=? AND revision=?
      AND EXISTS (SELECT 1 FROM player_accounts WHERE user_id=? AND server_id=?)
      AND EXISTS (SELECT 1 FROM player_play_context WHERE user_id=? AND server_id=? AND pilot=?)`)
      .bind(JSON.stringify(builds), updatedAt, user.userId, account.serverId, row.revision,
        user.userId, account.serverId, user.userId, account.serverId, context.pilot);
    const [result] = await env.DB.batch([update,adminAuditStatement(env.DB,{actorUserId:user.userId,action:'item.test_grant',targetType:'character',targetId:build.publicCharacterId??`${account.serverId}:${context.pilot}`,worldId:account.serverId,summary:`Granted ${item.name} to ${build.name}.`,occurredAt:updatedAt,requirePreviousChange:true})]);
    if (!result.meta.changes) return json({ error: 'Character or save changed. Reload and try again.' }, 409);
    await recordActivity(user.userId, 'item', 'Test item granted', `${item.name} · Level 1 Common`, null, account.serverId, context.pilot);
    return json({ itemName: item.name, itemId: item.id, character: build.name, serverId: account.serverId, rank: item.rank, rarity: 'Common' }, 201);
  } catch (error) {
    console.error('Test item grant failed', error instanceof Error ? error.message : 'unknown');
    return json({ error: 'Could not grant the test item.' }, 503);
  }
}
