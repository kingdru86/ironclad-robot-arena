import { getChatGPTUser, chatGPTSignInPath, chatGPTSignOutPath } from './chatgpt-auth';
import { getPlayerAccount } from '../lib/player-account';
import './portal.css';
import './welcome.css';

export const dynamic = 'force-dynamic';

const currentRound = {
  number: '01',
  type: 'REGULAR',
  status: 'OPEN',
  description: 'Standard enemy progression, equipment drops, and account activity are active.',
};

export default async function Home() {
  const user = await getChatGPTUser();
  let callsign: string | null = null;
  let accountError = false;
  if (user) {
    try { callsign = (await getPlayerAccount(user.userId))?.callsign ?? null; }
    catch { accountError = true; }
  }

  return <div className="portal-shell welcome-shell">
    <header className="portal-header">
      <a className="portal-brand" href="/"><span>I</span> IRONCLAD <i>™</i></a>
      <div className="portal-header-right">
        <span className="portal-status"><b /> ROUND {currentRound.number} LIVE</span>
        {user && <a href={chatGPTSignOutPath('/')} className="portal-text-link" target="_top">SIGN OUT</a>}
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
          <a className="portal-primary" href={callsign ? '/servers' : '/register'}>{callsign ? 'CONTINUE TO SERVER SELECT →' : 'FINISH REGISTRATION →'}</a>
        </div> : !accountError && <div className="welcome-auth" aria-label="Account access">
          <a className="portal-primary" href={chatGPTSignInPath('/servers')} target="_top">LOGIN →</a>
          <a className="portal-secondary" href={chatGPTSignInPath('/register')} target="_top">REGISTER</a>
          <a className="welcome-recovery" href="/forgot-password">FORGOT PASSWORD?</a>
        </div>}

        <div className="round-card" aria-label={`Current round ${currentRound.number}, ${currentRound.type}`}>
          <div className="round-card-head"><span>CURRENT ROUND</span><b>{currentRound.status}</b></div>
          <div className="round-card-body"><strong>{currentRound.number}</strong><div><span>{currentRound.type} ROUND</span><p>{currentRound.description}</p></div></div>
          <div className="round-card-footer"><span>MODE / {currentRound.type}</span><span>STATUS / ACTIVE</span></div>
        </div>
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
