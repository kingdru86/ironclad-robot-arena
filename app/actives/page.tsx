import { env } from 'cloudflare:workers';
import PublicSiteHeader from '../public-site-header';
import { readPublicActives } from '../../lib/public-actives';
import { readActiveAi } from '../../lib/active-ai';
import '../portal.css';
import '../public-player-nav.css';
import '../welcome.css';
import './actives.css';

export const dynamic = 'force-dynamic';

export default async function ActivesPage() {
  let pilots: Awaited<ReturnType<typeof readPublicActives>> = [];
  let aiPilots: Awaited<ReturnType<typeof readActiveAi>> = [];
  let unavailable = false;
  try { [pilots, aiPilots] = await Promise.all([readPublicActives(env.DB), readActiveAi(env.DB)]); } catch { unavailable = true; }
  const groups = ['seasonal','blitz','eternal'].map(mode => ({ mode, pilots: pilots.filter(pilot => pilot.worldMode === mode),
    aiPilots: aiPilots.filter(ai => ai.worldMode === mode) }));
  return <div className="portal-shell actives-shell">
    <PublicSiteHeader current="actives" />
    <main className="actives-main">
      <div className="portal-eyebrow">IRONCLAD / LIVE NETWORK</div>
      <h1>ACTIVE<br/><em>PILOTS.</em></h1>
      <p className="actives-intro">Human pilots appear after a recent game heartbeat. Agency AI rivals play on a server schedule in every open world; ordinary AI pilots act while a human is present.</p>
      <div className="actives-summary"><span><b /> NETWORK ONLINE</span><strong>{pilots.length + aiPilots.length}</strong><small>{pilots.length} HUMAN · {aiPilots.length} AI</small></div>
      {unavailable ? <div className="actives-empty">The live pilot network is temporarily unavailable.</div> : pilots.length + aiPilots.length === 0 ? <div className="actives-empty">No pilots are currently broadcasting an active signal.</div> : <div className="actives-worlds">
        {groups.map(group => <section key={group.mode} className="actives-world">
          <header><span>{group.mode.toUpperCase()}</span><strong>{group.pilots.length} HUMAN · {group.aiPilots.length} AI</strong></header>
          <div>{group.pilots.length + group.aiPilots.length ? <>{group.pilots.map(pilot => <article key={`${pilot.worldId}:${pilot.callsign}`}><i /><span><strong>{pilot.callsign}</strong><small>{pilot.worldName}</small></span><b>ACTIVE</b></article>)}
            {group.aiPilots.map(ai => <article key={`${ai.worldId}:${ai.callsign}`} className="actives-ai"><i /><span><a href={`/robots/${ai.publicCharacterId}`}>{ai.callsign}</a><small>Level {ai.level} · {ai.battlePower} BP · {ai.wins} wins</small></span><b>AI</b></article>)}</> : <p>NO ACTIVE SIGNALS</p>}</div>
        </section>)}
      </div>}
    </main>
    <footer className="portal-footer"><span>IRONCLAD / PUBLIC PRESENCE NETWORK</span><span>FIVE-MINUTE ACTIVE WINDOW · MAXIMUM 100</span></footer>
  </div>;
}
