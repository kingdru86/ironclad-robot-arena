import { getChatGPTUser } from './chatgpt-auth';
import { getPlayerAccount } from '../lib/player-account';
import AccountActions from './account-actions';
import { defaultServers, getServers } from '../lib/servers';
import './portal.css';
import './welcome.css';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await getChatGPTUser();
  let callsign: string | null = null;
  let accountError = false;
  let worlds = defaultServers;
  try { const current = await getServers(); if (current.length === 3) worlds = current; } catch { /* Keep the public entry page available during storage maintenance. */ }
  if (user) {
    try { callsign = (await getPlayerAccount(user.userId))?.callsign ?? null; }
    catch { accountError = true; }
  }

  return <div className="portal-shell welcome-shell">
    <header className="portal-header">
      <a className="portal-brand" href="/"><span>I</span> IRONCLAD <i>™</i></a>
      <div className="portal-header-right">
        <span className="portal-status"><b /> THREE WORLD MODES</span>
        {user && <AccountActions userId={user.userId} className="portal-text-link" />}
      </div>
    </header>

    <main className="welcome-main">
      <section className="welcome-copy">
        <div className="portal-eyebrow">WELCOME TO / IRONCLAD</div>
        <h1>BUILD.<br /><em>EXPLORE.</em><br />SURVIVE.</h1>
        <p className="welcome-description">Create a combat robot, collect equipment, develop three linked characters, and fight through a world of enemy machines, elite threats, and bosses.</p>

        {accountError && <p className="portal-error">Account service is unavailable. Reload to try again.</p>}

        {!accountError && user ? <div className="welcome-account">
          <span>{callsign ? `WELCOME BACK, ${callsign.toUpperCase()}` : 'ACCOUNT AUTHENTICATED'}</span>
          <a className="portal-primary" href={callsign ? '/play' : '/register'}>{callsign ? 'CONTINUE PLAYING →' : 'FINISH REGISTRATION →'}</a>
          {callsign && <a className="portal-secondary" href="/signup">ADD PASSWORD SIGN-IN</a>}
        </div> : !accountError && <div className="welcome-auth" aria-label="Account access">
          <a className="portal-primary" href="/login">LOGIN →</a>
          <a className="portal-secondary" href="/signup">REGISTER</a>
          <a className="welcome-recovery" href="/forgot-password">FORGOT PASSWORD?</a>
        </div>}

        <section className="world-preview" aria-label="Available game servers">
          <div className="world-preview-heading"><span>CHOOSE YOUR FRONT</span><a href="/servers">VIEW SERVERS →</a></div>
          {worlds.map(world => <div className="world-preview-row" key={world.mode}>
            <span className="world-preview-name"><strong>{world.mode === 'eternal' ? 'ETERNAL' : `${world.mode === 'seasonal' ? 'SEASON' : 'BLITZ'} (ROUND ${world.roundNumber})`}</strong><small>{world.mode === 'eternal' ? 'PERMANENT · NO RESET' : `${world.durationMonths} MONTHS · ${world.rateMultiplier}× XP & CREDITS`}</small></span>
            <span className="world-preview-end">{world.cycleEndsAt ? `ENDS ${new Date(world.cycleEndsAt).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()}` : world.mode === 'eternal' ? 'FOREVER' : 'OPEN'}</span>
          </div>)}
        </section>
      </section>

      <section className="welcome-visual" aria-label="Ironclad combat unit">
        <div className="welcome-grid" aria-hidden="true" />
        <div className="portal-orbit orbit-one" aria-hidden="true" />
        <div className="portal-orbit orbit-two" aria-hidden="true" />
        <div className="portal-bot" aria-hidden="true"><div className="portal-head"><span/><span/></div><div className="portal-shoulders"><i/><i/></div><div className="portal-core"><b/></div><div className="portal-legs"><i/><i/></div></div>
        <div className="welcome-unit-readout"><span>ACTIVE UNIT</span><strong>MK-I / READY</strong><small>ENEMY THREAT NETWORK DETECTED</small></div>
      </section>
    </main>

    <section className="portal-strip welcome-strip" aria-label="Game overview">
      <div><strong>01 / BUILD</strong><span>Equip and customize one of three linked characters</span></div>
      <div><strong>02 / EXPLORE</strong><span>Use the bank, blacksmith, shops, and district services</span></div>
      <div><strong>03 / FIGHT</strong><span>Face regular enemies, elites, bosses, and world bosses</span></div>
    </section>

    <footer className="portal-footer"><span>IRONCLAD / SINGLE PLAYER ROBOT MMORPG</span><span>YOUR MACHINE. YOUR WORLD.</span></footer>
  </div>;
}
