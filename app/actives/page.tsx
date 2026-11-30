import { env } from 'cloudflare:workers';
import PublicSiteHeader from '../public-site-header';
import { readPublicActives } from '../../lib/public-actives';
import { readActiveAi } from '../../lib/active-ai';
import { advanceAgencyAi } from '../../lib/agency-ai';
import '../portal.css';
import '../public-player-nav.css';
import '../welcome.css';
import './actives.css';

export const dynamic = 'force-dynamic';

export default async function ActivesPage() {
  let pilots: Awaited<ReturnType<typeof readPublicActives>> = [];
  let aiPilots: Awaited<ReturnType<typeof readActiveAi>> = [];
  let humanUnavailable = false;
  let aiUnavailable = false;
  // A bounded lease keeps rivals moving when the external scheduler is late.
  if (env.DB) try { await advanceAgencyAi(env.DB); } catch (error) { console.error('Actives agency tick failed', error); }
  // A failed AI lookup must never blank the human presence list (and vice versa).
  const [humanResult, aiResult] = await Promise.allSettled([readPublicActives(env.DB), readActiveAi(env.DB)]);
  if (humanResult.status === 'fulfilled') pilots = humanResult.value;
  else { humanUnavailable = true; console.error('Actives: human presence lookup failed', humanResult.reason); }
  if (aiResult.status === 'fulfilled') aiPilots = aiResult.value;
  else { aiUnavailable = true; console.error('Actives: AI lookup failed', aiResult.reason); }
  const actionLabels: Record<string,string> = {
    start: 'Started a hunt', attack: 'Attacked in combat', skill: 'Used a combat skill',
    item: 'Used a combat item', victory: 'Won a battle', defeat: 'Lost a battle',
    draw: 'Finished a drawn battle', buy: 'Bought equipment', 'buy-supply': 'Bought combat supplies', enhance: 'Enhanced a weapon',
    rebirth: 'Rebirthed',
  };
  const groups = ['seasonal','blitz','eternal'].map(mode => ({ mode, pilots: pilots.filter(pilot => pilot.worldMode === mode),
    aiPilots: aiPilots.filter(ai => ai.worldMode === mode) }));
  return <div className="portal-shell actives-shell">
    <PublicSiteHeader current="actives" />
    <main className="actives-main">
      <div className="portal-eyebrow">IRONCLAD / LIVE NETWORK</div>
      <h1>ACTIVE<br/><em>PILOTS.</em></h1>
      <p className="actives-intro">Human pilots appear after a recent game heartbeat. Named AI pilots act while a human is present in their world. Agency rivals train and compete on each world independently.</p>
      <div className="actives-summary"><span><b /> NETWORK ONLINE</span><strong>{pilots.length + aiPilots.length}</strong><small>{pilots.length} HUMAN · {aiPilots.length} AI</small></div>
      {(humanUnavailable !== aiUnavailable) && <div className="actives-empty">{humanUnavailable ? 'Human presence data is temporarily unavailable; AI activity is shown where available.' : 'AI activity data is temporarily unavailable; human pilots are shown where available.'}</div>}
      {humanUnavailable && aiUnavailable ? <div className="actives-empty">The live pilot network is temporarily unavailable.</div> : pilots.length + aiPilots.length === 0 ? <div className="actives-empty">No pilots are currently broadcasting an active signal.</div> : <div className="actives-worlds">
        {groups.map(group => <section key={group.mode} className="actives-world">
          <header><span>{group.mode.toUpperCase()}</span><strong>{group.pilots.length} HUMAN · {group.aiPilots.length} AI</strong></header>
          <div>{group.pilots.length + group.aiPilots.length ? <>{group.pilots.map(pilot => <article key={`${pilot.worldId}:${pilot.callsign}`}><i /><span>{pilot.publicCharacterId?<a href={`/robots/${pilot.publicCharacterId}`} aria-label={`View ${pilot.callsign}'s robot stats`}>{pilot.callsign}</a>:<strong>{pilot.callsign}</strong>}<small>{pilot.worldName}</small></span><b>ACTIVE</b></article>)}
            {group.aiPilots.map(ai => <article key={`${ai.worldId}:${ai.callsign}`} className="actives-ai"><i /><span><a href={`/robots/${ai.publicCharacterId}`}>{ai.callsign}</a><small>Level {ai.level} · {ai.battlePower} BP · {ai.wins} wins</small><small>{ai.lastAction ? (actionLabels[ai.lastAction] ?? 'Combat activity') : 'No action details recorded yet'} · <time dateTime={ai.lastActionAt}>{ai.lastActionAt ? new Date(ai.lastActionAt).toLocaleString('en-US', { timeZone: 'UTC', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit', timeZoneName:'short' }) : 'Time unknown'}</time></small></span><b>AI</b></article>)}</> : <p>NO ACTIVE SIGNALS</p>}</div>
        </section>)}
      </div>}
    </main>
    <footer className="portal-footer"><span>IRONCLAD / PUBLIC PRESENCE NETWORK</span><span>RECENT ACTIVITY · MAXIMUM 100</span></footer>
  </div>;
}
