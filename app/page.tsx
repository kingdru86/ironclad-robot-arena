import { chatGPTSignInPath, getChatGPTUser } from './chatgpt-auth';
import { getPlayerAccount } from '../lib/player-account';
import { defaultServers, getServers, serverModeLabel } from '../lib/servers';
import LoginForm from './login/login-form';
import PublicSiteHeader from './public-site-header';
import './portal.css';
import './welcome.css';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const selfHosted = process.env.IRONCLAD_SELF_HOSTED === '1';
  const user = await getChatGPTUser();
  let callsign: string | null = null;
  let accountError = false;
  let worlds = defaultServers;
  try { const current = await getServers(); if (current.length === 3) worlds = current; } catch { /* Keep the public entry page available during storage maintenance. */ }
  if (user) {
    try { callsign = (await getPlayerAccount(user.userId))?.callsign ?? null; }
    catch { accountError = true; }
  }
  const today = Date.now();

  return <div className="portal-shell welcome-shell">
    <PublicSiteHeader current="home" />

    <main className="welcome-main welcome-login-layout welcome-home-main">
      <div className="welcome-hero-backdrop" aria-hidden="true" />
      <div className="welcome-world-status" aria-label="World cycle status">
        {worlds.map(world => {
          const end = world.cycleEndsAt ? new Date(world.cycleEndsAt) : null;
          const days = end ? Math.max(0, Math.ceil((end.getTime() - today) / 86_400_000)) : null;
          return <div className="welcome-world-card" key={world.id}>
            <div><strong>{serverModeLabel(world)}</strong><span>{world.mode === 'eternal' ? 'PERMANENT WORLD' : end ? `${end.toLocaleDateString('en-US', {timeZone:'UTC',month:'short',day:'numeric',year:'numeric'}).toUpperCase()} CYCLE END` : 'CYCLE DATE UNAVAILABLE'}</span></div>
            <small>{world.mode === 'eternal' ? 'NO SCHEDULED RESET' : days === null ? 'ROUND IN PROGRESS' : `${days} DAYS REMAINING`}</small>
          </div>;
        })}
      </div>
      <section className="welcome-copy welcome-story-panel">
        <div className="portal-eyebrow">FREE ONLINE ROBOT COMBAT RPG</div>
        <h1>FORGE YOUR<br /><em>WAR MACHINE.</em></h1>
        <p className="welcome-description"><strong>Ironclad Robot Arena</strong> is a world-based combat RPG where every component, attribute, and tactical decision shapes your machine.</p>
        <p className="welcome-subcopy">Build one of twelve combat classes, recover powerful equipment, fight hostile machines, and climb the Hall of Fame across Seasonal, Blitz, and Eternal worlds.</p>

        {accountError && <p className="portal-error">Account service is unavailable. Reload to try again.</p>}

        <div className="welcome-story-links"><a href="/hall-of-fame">VIEW HALL OF FAME</a></div>
      </section>

      <aside className="welcome-access-panel" aria-label="Account access">
        <div className="welcome-access-accent" aria-hidden="true" />
        <div className="welcome-access-heading"><div><span>SECURE PILOT NETWORK</span><h2>{user ? 'PILOT ACCESS' : 'ACCOUNT LOGIN'}</h2></div><i aria-hidden="true">◆</i></div>
        {user ? <>
          <p className="welcome-access-intro">Your account is authenticated and ready to reconnect to the arena network.</p>
          <div className="welcome-pilot-status"><span>ACTIVE PILOT</span><strong>{callsign?.toUpperCase() ?? 'REGISTRATION REQUIRED'}</strong><small><b /> SYSTEM ONLINE · SECURE CONNECTION</small></div>
          <a className="portal-primary welcome-access-button" href={callsign ? '/play' : '/register'}>{callsign ? 'CONTINUE PLAYING →' : 'FINISH REGISTRATION →'}</a>
          {callsign && <a className="welcome-panel-link" href="/signup">ADD PASSWORD SIGN-IN</a>}
        </> : <>
          <p className="welcome-access-intro">Access your pilots, equipment, world progress, and active combat unit from one account.</p>
          <LoginForm destination="/play" />
          <div className="welcome-connection"><span><b /> SYSTEM ONLINE</span><span>SECURE CONNECTION</span></div>
          {!selfHosted&&<><div className="welcome-provider-divider"><span>OR</span></div>
          <a className="portal-secondary welcome-chatgpt-login" href={chatGPTSignInPath('/play')} target="_top">CONTINUE WITH CHATGPT →</a></>}
          <div className="welcome-panel-links"><a href="/forgot-password">RECOVER ACCOUNT</a><a href="/signup">CREATE NEW PILOT</a></div>
        </>}
      </aside>
    </main>
  </div>;
}
