import { redirect } from 'next/navigation';
import { requireChatGPTUser } from './chatgpt-auth';
import PublicSiteHeader from './public-site-header';
import { getPlayerAccount } from '../lib/player-account';
import { getPlayableServer as getServer } from '../lib/servers';
import PresenceHeartbeat from './presence-heartbeat';
import WorldTransmission from './world-transmission';
import { getPlayContext } from '../lib/play-context';
import GameFrame from './game-frame';
import './portal.css';
import './welcome.css';
import './game-navigation.css';

export default async function GamePortal({ view }: { view: string }) {
  const user = await requireChatGPTUser('/play');
  let account;
  try { account = await getPlayerAccount(user.userId); }
  catch { return <div className="portal-shell portal-message"><h1>GARAGE OFFLINE</h1><p>Account service is unavailable. Please try again.</p><a href="/">RETURN HOME</a></div>; }
  if (!account) redirect('/register');
  const server = await getServer(account.serverId);
  if (!server) redirect('/servers');
  const context=await getPlayContext(user.userId,server.id);if(!context)redirect('/characters');
  const current: 'garage' | 'explore' | 'arena' | 'manual' | undefined = view === 'garage' ? 'garage' : view === 'explore' ? 'explore' : view === 'arena-hub' ? 'arena' : view === 'help' ? 'manual' : undefined;
  return <div className="garage-shell"><PresenceHeartbeat /><WorldTransmission serverId={server.id} /><PublicSiteHeader variant="game" current={current} userId={user.userId} callsign={account.callsign} /><div className="game-context-bar"><span>SERVER / <a href="/servers">{server.name.toUpperCase()}</a></span><span>ACTIVE CHARACTER / SLOT {context.pilot + 1}</span></div><GameFrame pilot={context.pilot} serverId={server.id} view={view} title={`IRONCLAD ${server.name} Robot Arena`} /></div>;
}
