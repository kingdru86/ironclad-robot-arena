import { env } from 'cloudflare:workers';
import { readHallOfFame, rankingCategories } from '../../../lib/hall-of-fame';
import { getServers, validServerId } from '../../../lib/servers';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=300', 'Content-Type': 'application/json' };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers });

export async function GET(request: Request) {
  if (!env.DB) return json({ error: 'Rankings are temporarily unavailable.' }, 503);
  const params = new URL(request.url).searchParams;
  const worldId = params.get('world');
  const category = params.get('category') ?? 'battle_power';
  const page = Number(params.get('page') ?? '1');
  const pageSize = Number(params.get('pageSize') ?? '25');
  const search = (params.get('search') ?? '').trim();
  if (worldId !== null && !validServerId(worldId)) return json({ error: 'Invalid world.' }, 400);
  if (!(category in rankingCategories) || category !== 'battle_power') return json({ error: 'Ranking category is unavailable.' }, 400);
  if (!Number.isSafeInteger(page) || page < 1 || page > 20) return json({ error: 'Page must be between 1 and 20.' }, 400);
  if (pageSize !== 25 && pageSize !== 50) return json({ error: 'Page size must be 25 or 50.' }, 400);
  if (search.length > 18 || /[\u0000-\u001f]/.test(search)) return json({ error: 'Search must be 18 characters or fewer.' }, 400);
  try {
    const worlds = await getServers();
    const selected = worldId ? worlds.find(world => world.id === worldId) : worlds.find(world => world.mode === 'seasonal');
    if (!selected) return json({ error: 'World not found.' }, 404);
    const result = await readHallOfFame(env.DB, selected.id, { page, pageSize: pageSize as 25 | 50, search });
    const totalPages = Math.max(1, Math.min(Math.ceil(result.total / pageSize), Math.floor(500 / pageSize)));
    return json({
      category: rankingCategories.battle_power,
      world: { id: selected.id, name: selected.name, type: selected.mode, round: selected.mode === 'eternal' ? null : selected.roundNumber },
      worlds: worlds.map(world => ({ id: world.id, name: world.name, type: world.mode, round: world.mode === 'eternal' ? null : world.roundNumber })),
      updatedAt: result.updatedAt,
      pagination: { page, pageSize, total: result.total, totalPages, maxEntries: 500 },
      entries: result.entries.map(entry => ({ ...entry, world: { id: selected.id, name: selected.name, type: selected.mode, round: selected.mode === 'eternal' ? null : selected.roundNumber } })),
    });
  } catch (error) {
    console.error('Public Hall of Fame read failed', error instanceof Error ? error.message : 'unknown');
    return json({ error: 'Rankings are temporarily unavailable. Please retry.' }, 503);
  }
}
