import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../chatgpt-auth';
import AccountActions from '../account-actions';
import { getPlayerAccount } from '../../lib/player-account';
import { getPlayableServer } from '../../lib/servers';
import { getCharacterRosters } from '../../lib/character-roster';
import CharacterSelect from './select';
import '../portal.css';
import '../servers/servers.css';
export const dynamic='force-dynamic';
export default async function Characters(){
 const user=await requireChatGPTUser('/characters');
 const account=await getPlayerAccount(user.userId);if(!account)redirect('/register');
 const server=await getPlayableServer(account.serverId);if(!server)redirect('/servers');
 const rosters=await getCharacterRosters(user.userId,server.id);
 if(!rosters[server.id]?.length)redirect('/characters/create');
 return <div className="portal-shell server-shell"><header className="portal-header"><a className="portal-brand" href="/">IRONCLAD</a><nav className="portal-header-right"><a className="portal-text-link" href="/servers">SWITCH SERVER</a><AccountActions userId={user.userId} className="portal-text-link" /></nav></header><main className="server-main"><div className="portal-eyebrow">{server.name} / CHARACTER SELECTION</div><h1>CHOOSE YOUR<br/><em>CHARACTER.</em></h1><p className="server-intro">Three characters. One shared bank on this server. Select your robot to enter the newspaper.</p><CharacterSelect serverId={server.id} characters={rosters[server.id]||[]} /></main></div>;
}
