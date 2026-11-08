import { env } from 'cloudflare:workers';
import PublicPlayerNav from '../public-player-nav';
import { readPublicActives } from '../../lib/public-actives';
import '../portal.css';
import '../public-player-nav.css';
import './actives.css';

export const dynamic = 'force-dynamic';

export default async function ActivesPage() {
  let pilots: Awaited<ReturnType<typeof readPublicActives>> = [];
  let unavailable = false;
  try { pilots = await readPublicActives(env.DB); } catch { unavailable = true; }
  const groups = ['seasonal','blitz','eternal'].map(mode => ({ mode, pilots: pilots.filter(pilot => pilot.worldMode === mode) }));
  return <div className="portal-shell actives-shell">
    <header className="portal-header">
      <a className="portal-brand" href="/home"><span>I</span> IRONCLAD <i>™</i></a>
      <PublicPlayerNav className="actives-public-nav" current="actives" />
    </header>
    <main className="actives-main">
      <div className="portal-eyebrow">IRONCLAD / LIVE NETWORK</div>
      <h1>ACTIVE<br/><em>PILOTS.</em></h1>
      <p className="actives-intro">Pilots with an active game heartbeat during the last five minutes. Only public callsigns and current worlds are shown.</p>
      <div className="actives-summary"><span><b /> NETWORK ONLINE</span><strong>{pilots.length}</strong><small>{pilots.length === 1 ? 'ACTIVE PILOT' : 'ACTIVE PILOTS'}</small></div>
      {unavailable ? <div className="actives-empty">The live pilot network is temporarily unavailable.</div> : pilots.length === 0 ? <div className="actives-empty">No pilots are currently broadcasting an active signal.</div> : <div className="actives-worlds">
        {groups.map(group => <section key={group.mode} className="actives-world">
          <header><span>{group.mode.toUpperCase()}</span><strong>{group.pilots.length} ONLINE</strong></header>
          <div>{group.pilots.length ? group.pilots.map(pilot => <article key={`${pilot.worldId}:${pilot.callsign}`}><i /><span><strong>{pilot.callsign}</strong><small>{pilot.worldName}</small></span><b>ACTIVE</b></article>) : <p>NO ACTIVE SIGNALS</p>}</div>
        </section>)}
      </div>}
    </main>
    <footer className="portal-footer"><span>IRONCLAD / PUBLIC PRESENCE NETWORK</span><span>FIVE-MINUTE ACTIVE WINDOW · MAXIMUM 100</span></footer>
  </div>;
}
