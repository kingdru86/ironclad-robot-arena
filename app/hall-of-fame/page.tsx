import { getServers } from '../../lib/servers';
import PublicPlayerNav from '../public-player-nav';
import HallOfFameClient from './hall-of-fame-client';
import '../portal.css';
import '../public-player-nav.css';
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
      <PublicPlayerNav className="hof-public-nav" current="hall"/>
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
