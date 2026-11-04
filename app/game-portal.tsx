import { redirect } from 'next/navigation';
import { requireChatGPTUser } from './chatgpt-auth';
import AccountActions from './account-actions';
import { getPlayerAccount } from '../lib/player-account';
import { getPlayableServer as getServer } from '../lib/servers';
import PresenceHeartbeat from './presence-heartbeat';
import { getPlayContext } from '../lib/play-context';
import GameFrame from './game-frame';
import './portal.css';

export default async function GamePortal({ view }: { view: string }) {
  const user = await requireChatGPTUser('/play');
  let account;
  try { account = await getPlayerAccount(user.userId); }
  catch { return <div className="portal-shell portal-message"><h1>GARAGE OFFLINE</h1><p>Account service is unavailable. Please try again.</p><a href="/">RETURN HOME</a></div>; }
  if (!account) redirect('/register');
  const server = await getServer(account.serverId);
  if (!server) redirect('/servers');
  const context=await getPlayContext(user.userId,server.id);if(!context)redirect('/characters');
  return <div className="garage-shell"><PresenceHeartbeat /><div className="garage-account-bar"><span><a href="/newspaper">← NEWSPAPER</a> · <a href="/characters">SWITCH CHARACTER</a> · <a href="/hall-of-fame">HALL OF FAME</a></span><span>SERVER / <a href="/servers"><strong>{server.name.toUpperCase()}</strong></a> &nbsp;·&nbsp; PILOT / <strong>{account.callsign.toUpperCase()}</strong></span><span className="garage-account-actions"><AccountActions userId={user.userId} /></span></div><GameFrame pilot={context.pilot} serverId={server.id} view={view} title={`IRONCLAD ${server.name} Robot Arena`} /></div>;
}
