import { getChatGPTUser } from './chatgpt-auth';
import { getPlayerAccount } from '../lib/player-account';
import AccountActions from './account-actions';
import { defaultServers, getServers, serverModeLabel } from '../lib/servers';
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
  const highlights = [
    ['IMPLEMENTED','BUILD YOUR ROBOT','Choose your combat archetype, customize equipment, develop attributes, and create your own fighting machine.'],
    ['IMPLEMENTED','COLLECT POWERFUL EQUIPMENT','Discover Common, Uncommon, Rare, Legendary, and Mythic equipment with unique properties and randomized affixes.'],
    ['PARTIAL','UPGRADE YOUR ARSENAL','Enhance components, customize builds, improve equipment, and increase your Battle Power as beta systems are completed.'],
    ['IMPLEMENTED','BATTLE DANGEROUS ENEMIES','Challenge enemy robots, elite opponents, powerful bosses, and other PvE encounters.'],
    ['PLANNED','COMPETE AGAINST PLAYERS','Future authoritative PvP will let rival pilots test their machines in competitive combat.'],
    ['IMPLEMENTED','CLIMB THE HALL OF FAME','Earn recognition now through server-verified Battle Power rankings, with more competitive categories planned.'],
  ];

  return <div className="portal-shell welcome-shell">
    <header className="portal-header">
      <a className="portal-brand" href="/home"><span>I</span> IRONCLAD <i>™</i></a>
      <div className="portal-header-right">
        <a className="portal-text-link" href="/hall-of-fame">HALL OF FAME</a>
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
            <span className="world-preview-name"><strong>{serverModeLabel(world)}</strong><small>{world.mode === 'eternal' ? 'PERMANENT · NO RESET' : `${world.durationMonths} MONTHS · ${world.rateMultiplier}× XP & CREDITS`}</small></span>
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
