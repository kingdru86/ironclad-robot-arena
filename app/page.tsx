import { chatGPTSignInPath, getChatGPTUser } from './chatgpt-auth';
import { getPlayerAccount } from '../lib/player-account';
import AccountActions from './account-actions';
import { defaultServers, getServers, serverModeLabel } from '../lib/servers';
import LoginForm from './login/login-form';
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
  const worldByMode = Object.fromEntries(worlds.map(world => [world.mode, world]));
  const featuredWorld = worldByMode.seasonal ?? worlds[0];
  const featuredEnd = featuredWorld?.cycleEndsAt ? new Date(featuredWorld.cycleEndsAt) : null;
  const daysRemaining = featuredEnd ? Math.max(0, Math.ceil((featuredEnd.getTime() - Date.now()) / 86_400_000)) : null;
  const highlights = [
    ['IMPLEMENTED','BUILD YOUR ROBOT','Choose your combat class, customize equipment, develop attributes, and create your own fighting machine.'],
    ['IMPLEMENTED','COLLECT POWERFUL EQUIPMENT','Discover Common, Uncommon, Rare, Legendary, and Mythic equipment with unique properties and randomized affixes.'],
    ['PARTIAL','UPGRADE YOUR ARSENAL','Enhance components, customize builds, improve equipment, and increase your Battle Power as beta systems are completed.'],
    ['IMPLEMENTED','BATTLE DANGEROUS ENEMIES','Challenge enemy robots, elite opponents, powerful bosses, and other PvE encounters.'],
    ['PLANNED','COMPETE AGAINST PLAYERS','Future authoritative PvP will let rival pilots test their machines in competitive combat.'],
    ['IMPLEMENTED','CLIMB THE HALL OF FAME','Earn recognition now through server-verified Battle Power rankings, with more competitive categories planned.'],
  ];

  return <div className="portal-shell welcome-shell">
    <header className="portal-header welcome-header">
      <a className="portal-brand" href="/home"><span>I</span> IRONCLAD <i>™</i></a>
      <nav className="welcome-nav" aria-label="Public navigation">
        <a className="is-current" aria-current="page" href="/">HOME</a>
        <a href="/hall-of-fame">HOF</a>
        <a href="/actives">ACTIVES</a>
      </nav>
      <div className="portal-header-right welcome-header-action">
        {!user ? <a className="welcome-register" href="/signup">REGISTER NOW</a> : <>
          <a className="welcome-register" href="/play">ENTER ARENA</a>
          <AccountActions userId={user.userId} className="portal-text-link" />
        </>}
      </div>
    </header>

    <main className="welcome-main welcome-login-layout">
      <div className="welcome-hero-backdrop" aria-hidden="true" />
      <section className="welcome-copy welcome-story-panel">
        <div className="welcome-round-line">
          <span>{serverModeLabel(featuredWorld)}</span>
          <strong>{featuredEnd ? `${featuredEnd.toLocaleDateString('en-US', { timeZone:'UTC', month:'short', day:'numeric', year:'numeric' }).toUpperCase()} CYCLE END` : 'PERMANENT WORLD'}</strong>
        </div>
        {daysRemaining !== null && <div className="welcome-countdown">{daysRemaining} DAYS REMAINING</div>}
        <div className="portal-eyebrow">FREE ONLINE ROBOT COMBAT RPG</div>
        <h1>FORGE YOUR<br /><em>WAR MACHINE.</em></h1>
        <p className="welcome-description"><strong>Ironclad Robot Arena</strong> is a world-based combat RPG where every component, attribute, and tactical decision shapes your machine.</p>
        <p className="welcome-subcopy">Build one of five combat classes, recover powerful equipment, fight hostile machines, and climb the Hall of Fame across Seasonal, Blitz, and Eternal worlds.</p>

        {accountError && <p className="portal-error">Account service is unavailable. Reload to try again.</p>}

        <div className="welcome-story-links"><a href="/hall-of-fame">VIEW HALL OF FAME</a><a href="/servers">EXPLORE THE WORLDS</a></div>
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
          <div className="welcome-provider-divider"><span>OR</span></div>
          <a className="portal-secondary welcome-chatgpt-login" href={chatGPTSignInPath('/play')} target="_top">CONTINUE WITH CHATGPT →</a>
          <div className="welcome-panel-links"><a href="/forgot-password">RECOVER ACCOUNT</a><a href="/signup">CREATE NEW PILOT</a></div>
        </>}
      </aside>
    </main>

    <section className="portal-strip welcome-strip" aria-label="Game overview">
      <div><strong>01 / BUILD</strong><span>Equip and customize one of three linked characters</span></div>
      <div><strong>02 / EXPLORE</strong><span>Use the bank, blacksmith, shops, and district services</span></div>
      <div><strong>03 / FIGHT</strong><span>Face regular enemies, elites, bosses, and world bosses</span></div>
    </section>

    <div className="welcome-content">
      <section className="welcome-section machine-section" aria-labelledby="machine-title">
        <div className="welcome-section-heading"><div><span className="welcome-kicker">ROBOT PROGRESSION / CURRENT BETA</span><h2 id="machine-title">BUILD YOUR ULTIMATE<br/><em>WAR MACHINE.</em></h2></div><p>In Ironclad Robot Arena, the goal is simple: build stronger robots, acquire legendary equipment, master your combat abilities, and dominate the arena.<br/><br/>Every decision affects your robot&apos;s performance. Customize your build, upgrade your components, improve your Battle Power, and rise through the worlds of Ironclad.</p></div>
        <div className="welcome-feature-grid">{highlights.map(([status,title,description],index)=><article key={title}><span className={`welcome-status status-${status.toLowerCase()}`}>{status}</span><b>{String(index+1).padStart(2,'0')}</b><h3>{title}</h3><p>{description}</p>{title==='CLIMB THE HALL OF FAME'&&<a href="/hall-of-fame">VIEW LIVE RANKINGS →</a>}</article>)}</div>
      </section>

      <section className="welcome-section guild-section" aria-labelledby="guild-title">
        <div className="guild-copy"><span className="welcome-kicker">LONG-TERM COMPETITIVE VISION / PLANNED</span><h2 id="guild-title">GUILDS, ALLIANCES<br/><em>&amp; RIVAL MACHINES.</em></h2><p>Ironclad is being built for more than solo progression. Players will form guilds, establish alliances, develop rivalries, and compete for dominance across the game&apos;s worlds.</p><p>The strongest machines will not always be the machines with the highest Battle Power. Equipment combinations, combat strategy, character development, and teamwork will help determine who dominates the arena.</p></div>
        <div className="guild-systems"><span className="welcome-status status-planned">PLANNED SYSTEMS</span><ul>{['Player guilds and leadership','Guild membership and rankings','Alliances and rival guilds','Guild-versus-guild battles','Competitive PvP','Seasonal guild rankings','Guild achievements','Guild Hall of Fame records'].map(item=><li key={item}>{item}</li>)}</ul><small>These systems are development goals and are not yet playable.</small></div>
      </section>

      <section className="welcome-section worlds-section" aria-labelledby="worlds-title">
        <div className="welcome-section-heading compact"><div><span className="welcome-kicker">ACTIVE WORLD REGISTRY</span><h2 id="worlds-title">THREE WORLDS.<br/><em>THREE WAYS TO COMPETE.</em></h2></div><p>Each active world keeps an independent roster and Hall of Fame. Current durations and progression rates below come directly from Ironclad&apos;s world registry.</p></div>
        <div className="competition-worlds">{worlds.map(world=><article key={world.id}><span>{world.mode==='eternal'?'PERMANENT WORLD':`${world.durationMonths}-MONTH ROUND`}</span><h3>{world.mode==='seasonal'?`${world.name.toUpperCase()} / SEASONAL`:world.name.toUpperCase()}</h3><strong>{world.mode==='eternal'?'NO SCHEDULED RESET':`${world.rateMultiplier}× XP & CREDITS`}</strong><p>{world.mode==='seasonal'?`Develop your robots, acquire equipment, increase Battle Power, and pursue the top of an independent ${world.durationMonths}-month competitive ranking.`:world.mode==='blitz'?'Accelerated progression and shorter rounds create a faster competitive climb.':'Characters and equipment persist for long-term development and continuous progression.'}</p><a href={`/hall-of-fame?world=${world.id}`}>VIEW {world.mode.toUpperCase()} HALL OF FAME →</a></article>)}</div>
      </section>

      <section className="welcome-section rounds-section" aria-labelledby="rounds-title">
        <div><span className="welcome-kicker">COMPETITIVE CYCLES / ARCHIVE VISION</span><h2 id="rounds-title">EVERY ROUND CREATES<br/><em>NEW LEGENDS.</em></h2><p>In Ironclad, competitive rounds give players a new opportunity to prove themselves. Veterans can defend their reputations while new challengers fight their way up the rankings.</p><p>Build your machine, master your strategy, and compete for a permanent place in Ironclad history.</p></div>
        <ol><li><b>{worldByMode.seasonal?.durationMonths ?? 8} MONTHS</b><span>Seasonal rounds maintain independent current rankings.</span></li><li><b>{worldByMode.blitz?.durationMonths ?? 5} MONTHS</b><span>Blitz provides fresh, accelerated competitive rounds.</span></li><li><b>NO RESET</b><span>Eternal progression continues without a scheduled reset.</span></li><li><b>ARCHIVES AVAILABLE</b><span>Finished-round rankings remain preserved in the Hall of Fame.</span></li></ol>
      </section>

      <section className="welcome-section legacy-section" aria-labelledby="legacy-title">
        <div className="legacy-copy"><span className="welcome-kicker">PUBLIC HALL OF FAME / LIVE NOW</span><h2 id="legacy-title">FORGE YOUR<br/><em>LEGACY.</em></h2><p>Every victory brings opportunity. Every upgrade makes your machine more dangerous. Every season creates new legends.</p><p>Will your robot rise through the rankings, dominate the arena, and earn its place among Ironclad&apos;s greatest champions?</p><div className="legacy-actions"><a className="portal-primary" href="/hall-of-fame">VIEW HALL OF FAME →</a>{!user&&<a className="portal-secondary" href="/signup">CREATE YOUR ROBOT</a>}</div></div>
        <div className="legacy-rankings"><span className="welcome-status status-implemented">LIVE CATEGORY</span><strong>TOTAL BATTLE POWER</strong><p>Server-verified rankings for Seasonal, Blitz, and Eternal worlds.</p><span className="welcome-status status-planned">FUTURE CATEGORIES</span><ul><li>Historical round winners</li><li>Character level and rebirth</li><li>PvP and boss victories</li><li>Guild rankings</li><li>Special achievements</li></ul></div>
      </section>
    </div>

    <footer className="portal-footer"><span>IRONCLAD / SINGLE PLAYER ROBOT MMORPG</span><span><a className="portal-text-link" href="/hall-of-fame">HALL OF FAME</a> · YOUR MACHINE. YOUR WORLD.</span></footer>
  </div>;
}
