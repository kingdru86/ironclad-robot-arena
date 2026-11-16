import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../../chatgpt-auth';
import { deleteFromSlot, rosterFromPayload } from '../../../../lib/character-mutations';
import { getSelectedServerSave } from '../../../../lib/server-saves';
import { ensurePublicCharacterIds, syncCurrentHallOfFame } from '../../../../lib/hall-of-fame';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: 'Sign in to manage characters.' }, 401);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'Origin mismatch.' }, 403);
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return json({ error: 'JSON required.' }, 415);
  if (!env.DB) return json({ error: 'Character storage is unavailable.' }, 503);
  try {
    const raw = await request.text();
    if (raw.length > 512) return json({ error: 'Request too large.' }, 413);
    const body = JSON.parse(raw) as { serverId?: unknown; pilot?: unknown; revision?: unknown; name?: unknown };
    if (!body || !Number.isInteger(body.pilot) || Number(body.pilot) < 0 || Number(body.pilot) > 2 || !Number.isSafeInteger(body.revision) || Number(body.revision) < 1 || typeof body.name !== 'string' || body.name.length > 18) return json({ error: 'Choose a character and confirm its name.' }, 400);
    const { serverId, save } = await getSelectedServerSave(user.userId);
    if (!serverId || body.serverId !== serverId) return json({ error: 'Server selection changed. Return to server select.' }, 409);
    if (!save || save.revision !== body.revision) return json({ error: 'Roster changed. Reload character select.' }, 409);
    const roster = rosterFromPayload(save.payload);
    ensurePublicCharacterIds(roster);
    const pilot = Number(body.pilot);
    if (!roster[pilot]) return json({ error: 'Character not found.' }, 404);
    if (roster[pilot].name !== body.name) return json({ error: 'Type the character name exactly to confirm deletion.' }, 400);
    const { roster: next, heldVault } = deleteFromSlot(roster, pilot);
    const at = new Date().toISOString();
    const nextRevision = save.revision + 1;
    const guards = [user.userId, serverId, nextRevision];
    const statements = [
      env.DB.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND server_id=? AND revision=?').bind(JSON.stringify(next),at,user.userId,serverId,save.revision),
      env.DB.prepare('DELETE FROM player_play_context WHERE user_id=? AND server_id=? AND EXISTS (SELECT 1 FROM server_robot_saves WHERE user_id=? AND server_id=? AND revision=?)').bind(user.userId,serverId,...guards),
      env.DB.prepare("UPDATE match_history SET loot_claimed_at=? WHERE user_id=? AND server_id=? AND loot_claimed_at IS NULL AND json_extract(summary,'$.pilot')=? AND EXISTS (SELECT 1 FROM server_robot_saves WHERE user_id=? AND server_id=? AND revision=?)").bind(at,user.userId,serverId,pilot,...guards),
    ];
    if (heldVault) statements.push(env.DB.prepare(`INSERT INTO empty_roster_vaults(user_id,server_id,stash,materials,updated_at)
      SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM server_robot_saves WHERE user_id=? AND server_id=? AND revision=?)
      ON CONFLICT(user_id,server_id) DO UPDATE SET stash=excluded.stash,materials=excluded.materials,updated_at=excluded.updated_at`).bind(user.userId,serverId,JSON.stringify(heldVault.stash),JSON.stringify({...heldVault.materials,materialItems:heldVault.materialItems}),at,...guards));
    const results = await env.DB.batch(statements);
    if (!results[0]?.meta.changes) return json({ error: 'Roster changed. Reload character select.' }, 409);
    await syncCurrentHallOfFame(env.DB, user.userId, serverId, next, at);
    return json({ deletedSlot: pilot, remaining: next.filter(Boolean).length });
  } catch (error) {
    console.error('Character deletion failed', error instanceof Error ? error.message : 'unknown');
    return json({ error: 'Could not delete this character. Try again.' }, 503);
  }
}
