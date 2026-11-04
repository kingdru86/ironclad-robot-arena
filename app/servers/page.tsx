import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../chatgpt-auth';
import AccountActions from '../account-actions';
import { getPlayerAccount } from '../../lib/player-account';
import { claimLegacyAccountIp } from '../../lib/account-ip';
import { getCharacterRosters, type CharacterSummary } from '../../lib/character-roster';
import { getServer, getServers, type ServerId } from '../../lib/servers';
import { headers } from 'next/headers';
import ServerSelect from './server-select';
import PresenceHeartbeat from '../presence-heartbeat';
import '../portal.css';
import './servers.css';
import './roster.css';

export const dynamic = 'force-dynamic';

export default async function ServerSelection() {
  const user = await requireChatGPTUser('/servers');
  let account;
  const managedServers = await getServers();
  let rosters: Record<ServerId, CharacterSummary[]> = Object.fromEntries(managedServers.map(server => [server.id, []]));
  try { account = await getPlayerAccount(user.userId); const current = await getServer(account?.serverId); if (account) { await claimLegacyAccountIp(user.userId, await headers()); if (current) rosters = await getCharacterRosters(user.userId, current.id); } }
  catch { return <div className="portal-shell portal-message"><h1>SERVER REGISTRY OFFLINE</h1><p>Please try again.</p><a href="/servers">RETRY</a></div>; }
  if (!account) redirect('/register');
  return <div className="portal-shell server-shell"><PresenceHeartbeat /><header className="portal-header"><a className="portal-brand" href="/home"><span>I</span> IRONCLAD <i>™</i></a><div className="portal-header-right"><span className="server-pilot">PILOT / {account.callsign.toUpperCase()}</span><AccountActions userId={user.userId} className="portal-text-link" /></div></header><main className="server-main"><div className="portal-eyebrow">IRONCLAD / SERVER GATEWAY</div><h1>CHOOSE YOUR<br /><em>SERVER.</em></h1><p className="server-intro">Seasonal runs eight months at 1×, Blitz runs five months at 4.5× XP and credits, and Eternal never resets. Each world keeps its own characters and bank.</p><ServerSelect currentServerId={account.serverId} rosters={rosters} servers={managedServers} /><p className="server-note">Timed rounds open a fresh world when they end. Finished-round data is archived, not deleted. Eternal progress never resets.</p></main><footer className="portal-footer"><span>IRONCLAD / SERVER GATEWAY</span><span>ONE PILOT. THREE FRONTS.</span></footer></div>;
}
