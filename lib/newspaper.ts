import { env } from 'cloudflare:workers';
import { getServer } from './servers';

export type NewsEvent = { id: string; category: string; title: string; detail: string; amount: number | null; occurredAt: string };
type ActivityRow = { id: string; category: string; title: string; detail: string; amount: number | null; occurred_at: string };
type MatchRow = { id: string; server_id: string | null; summary: string; created_at: string; loot_claimed_at: string | null };
type MatchSummary = { mode?: string; enemyTier?: string; robots?: [{ name?: string }, { name?: string }]; winner?: number; score?: [number, number] };

export async function recordActivity(userId: string, category: string, title: string, detail: string, amount: number | null = null, serverId: string | null = null) {
  if (!env.DB) return;
  try {
    await env.DB.prepare('INSERT INTO player_activity (id,user_id,category,title,detail,amount,server_id,occurred_at) VALUES (?,?,?,?,?,?,?,?)')
      .bind(crypto.randomUUID(), userId, category, title, detail, amount, serverId, new Date().toISOString()).run();
    await env.DB.prepare('DELETE FROM player_activity WHERE user_id=? AND id NOT IN (SELECT id FROM player_activity WHERE user_id=? ORDER BY occurred_at DESC LIMIT 100)')
      .bind(userId, userId).run();
  } catch (error) { console.error('Activity recording failed', error instanceof Error ? error.message : 'unknown'); }
}

function matchEvent(row: MatchRow, serverName: string | null): NewsEvent | null {
  let summary: MatchSummary;
  try { summary = JSON.parse(row.summary); } catch { return null; }
  const first = summary.robots?.[0]?.name || 'Player 01';
  const second = summary.robots?.[1]?.name || 'Player 02';
  const title = summary.winner === -1 ? `${first} and ${second} drew` : summary.winner === 0 ? `${first} defeated ${second}` : summary.winner === 1 ? `${second} defeated ${first}` : `${first} fought ${second}`;
  const tier = summary.enemyTier ? ` · ${summary.enemyTier.toUpperCase()}` : '';
  const score = summary.score ? ` · ${summary.score[0]}–${summary.score[1]}` : '';
  return { id: `match-${row.id}`, category: 'fight', title, detail: `${serverName ? `${serverName.toUpperCase()} · ` : ''}${(summary.mode || 'match').toUpperCase()}${tier}${score}${row.loot_claimed_at ? ' · Loot claimed' : ''}`, amount: null, occurredAt: row.created_at };
}

export async function getNewspaperActivity(userId: string, serverId: string): Promise<{ events: NewsEvent[]; fightCount: number; income: number }> {
  if (!env.DB) throw new Error('Newspaper unavailable.');
  const [activity, matches, server] = await Promise.all([
    env.DB.prepare('SELECT id,category,title,detail,amount,occurred_at FROM player_activity WHERE user_id=? AND (server_id IS NULL OR server_id=?) ORDER BY occurred_at DESC LIMIT 30').bind(userId, serverId).all<ActivityRow>(),
    env.DB.prepare('SELECT id,server_id,summary,created_at,loot_claimed_at FROM match_history WHERE user_id=? AND server_id=? ORDER BY created_at DESC LIMIT 20').bind(userId, serverId).all<MatchRow>(),
    getServer(serverId),
  ]);
  const written = (activity.results || []).map(row => ({ id: row.id, category: row.category, title: row.title, detail: row.detail, amount: row.amount, occurredAt: row.occurred_at }));
  const fights = (matches.results || []).map(row => matchEvent(row, server?.name ?? null)).filter((event): event is NewsEvent => event !== null);
  const events = [...written, ...fights].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, 20);
  return { events, fightCount: fights.length, income: written.filter(event => event.category === 'income').reduce((sum, event) => sum + (event.amount || 0), 0) };
}
