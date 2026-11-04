import { getServers } from '../../lib/servers';
import HallOfFameClient from './hall-of-fame-client';
import '../portal.css';
import './hall-of-fame.css';

export const dynamic = 'force-dynamic';

export default async function HallOfFamePage({searchParams}:{searchParams:Promise<{world?:string}>}) {
  let worlds: Awaited<ReturnType<typeof getServers>> = [];
  try { worlds = await getServers(); } catch { /* The client displays a service state. */ }
  const publicWorlds = worlds.map(world => ({ id: world.id, name: world.name, type: world.mode, round: world.mode === 'eternal' ? null : world.roundNumber }));
  const requestedWorld=(await searchParams).world;
  const initialWorldId=publicWorlds.some(world=>world.id===requestedWorld)?requestedWorld:publicWorlds.find(world=>world.type==='seasonal')?.id;
  return <div className="portal-shell hof-shell">
    <header className="portal-header">
      <a className="portal-brand" href="/home"><span>I</span> IRONCLAD <i>™</i></a>
      <nav className="hof-public-nav" aria-label="Public navigation"><a href="/">HOME</a><a aria-current="page" href="/hall-of-fame">HALL OF FAME</a><a href="/login">LOGIN</a><a className="hof-create" href="/signup">CREATE YOUR ROBOT</a></nav>
    </header>
    <main className="hof-main">
      <div className="portal-eyebrow">IRONCLAD / HALL OF FAME</div>
      <h1>LEGENDS OF<br/><em>THE ARENA.</em></h1>
      <p className="hof-intro">The strongest machines. The greatest legends. Rankings are calculated from server-controlled character saves and official Battle Power.</p>
      <HallOfFameClient worlds={publicWorlds} initialWorldId={initialWorldId} />
    </main>
    <footer className="portal-footer"><span>IRONCLAD / PUBLIC COMBAT RECORDS</span><span>TOP 500 · SERVER VERIFIED</span></footer>
  </div>;
}
