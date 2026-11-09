import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../../lib/admin';
import { getPlayContext } from '../../../../../lib/play-context';
import { adminAuditStatement } from '../../../../../lib/admin-audit';
import { recordActivity } from '../../../../../lib/newspaper';
import '../../../../../public/game/items-engine.js';

export const dynamic = 'force-dynamic';
const I = (globalThis as any).IroncladItems;
const grantId = 'admin-kingdru-mythic-15000-v1';
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: 'Sign in first.' }, 401);
  if (!hasAdminPermission(user.userId, 'grant_items')) return json({ error: 'Item-grant permission required.' }, 403);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'Origin mismatch.' }, 403);
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return json({ error: 'JSON required.' }, 415);
  if (!env.DB) return json({ error: 'Item storage is unavailable.' }, 503);
  let body: unknown;
  try { const raw = await request.text(); if (raw.length > 80) return json({ error: 'Invalid request.' }, 413); body = JSON.parse(raw); }
  catch { return json({ error: 'Invalid request.' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body) || (body as Record<string, unknown>).confirm !== true || Object.keys(body).length !== 1) return json({ error: 'Confirm the Mythic grant.' }, 400);
  try {
    const account = await env.DB.prepare('SELECT callsign,server_id FROM player_accounts WHERE user_id=?').bind(user.userId).first<{ callsign: string; server_id: string | null }>();
    if (account?.callsign.toUpperCase() !== 'KINGDRU') return json({ error: 'This grant is reserved for KINGDRU.' }, 403);
    if (!account.server_id) return json({ error: 'Select a server first.' }, 409);
    const context = await getPlayContext(user.userId, account.server_id);
    if (!context) return json({ error: 'Select a character first.' }, 409);
    const row = await env.DB.prepare('SELECT payload,revision FROM server_robot_saves WHERE user_id=? AND server_id=?')
      .bind(user.userId, account.server_id).first<{ payload: string; revision: number }>();
    if (!row) return json({ error: 'Character save not found.' }, 404);
    const builds = JSON.parse(row.payload);
    if (!Array.isArray(builds)) return json({ error: 'Character save is invalid.' }, 409);
    const build = builds[context.pilot], inventory = build?.inventoryV2;
    if (!Array.isArray(inventory?.items) || !inventory.equipped || !I.classIds.includes(build.archetype)) return json({ error: 'Load a valid character inventory first.' }, 409);
    const existing = builds.some((entry: any) => entry?.inventoryV2?.items?.some((item: any) => item.id === grantId))
      || builds.find(Boolean)?.inventoryV2?.stash?.some((item: any) => item.id === grantId);
    if (existing) return json({ alreadyPresent: true, itemName: 'Kingdru Mythic Armament', character: build.name });
    if (inventory.items.length >= I.backpackCapacity) return json({ error: `Backpack is full (${I.backpackCapacity} items).` }, 409);
    const starter = I.starterWeapons[build.archetype];
    const equipped = inventory.items.find((item: any) => item.id === inventory.equipped.weapon);
    const kind = I.weaponKinds[equipped?.weaponKind] ? equipped.weaponKind : starter.kind;
    const model = Number.isInteger(equipped?.model) && equipped.model >= 0 && equipped.model <= 2 ? equipped.model : starter.model;
    const item = I.makeItem({ id: grantId, slot: 'weapon', model, weaponKind: kind, rarity: 4, origin: 'found', itemLevel: 70 }, () => .5);
    item.name = 'Kingdru Mythic Armament';
    item.description = 'Owner-granted Mythic weapon. Normal attacks deal 15,000 damage before critical effects and enemy defenses.';
    item.baseValue = 15000;
    item.fixedHitDamage = 15000;
    item.requiredClass = build.archetype;
    item.acquired = { source: 'admin', at: new Date().toISOString() };
    delete item.hiddenTrait;
    inventory.items.push(item);
    const now = new Date().toISOString();
    const update = env.DB.prepare(`UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=?
      WHERE user_id=? AND server_id=? AND revision=?
      AND EXISTS (SELECT 1 FROM player_accounts WHERE user_id=? AND server_id=? AND callsign='KINGDRU')
      AND EXISTS (SELECT 1 FROM player_play_context WHERE user_id=? AND server_id=? AND pilot=?)`)
      .bind(JSON.stringify(builds), now, user.userId, account.server_id, row.revision,
        user.userId, account.server_id, user.userId, account.server_id, context.pilot);
    const [result] = await env.DB.batch([update, adminAuditStatement(env.DB, {
      actorUserId: user.userId, action: 'item.mythic_grant', targetType: 'character',
      targetId: build.publicCharacterId ?? `${account.server_id}:${context.pilot}`, worldId: account.server_id,
      summary: `Granted ${item.name} to ${build.name}: 15,000 normal attack damage.`, occurredAt: now, requirePreviousChange: true,
    })]);
    if (!result.meta.changes) return json({ error: 'Character or save changed. Reload and try again.' }, 409);
    await recordActivity(user.userId, 'item', 'Mythic weapon granted', `${item.name} · 15,000 damage`, null, account.server_id, context.pilot);
    return json({ itemName: item.name, itemId: item.id, character: build.name, serverId: account.server_id, damage: 15000 }, 201);
  } catch (error) {
    console.error('Mythic item grant failed', error instanceof Error ? error.message : 'unknown');
    return json({ error: 'Could not grant the Mythic weapon.' }, 503);
  }
}
