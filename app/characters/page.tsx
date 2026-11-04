import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../chatgpt-auth';
import AccountActions from '../account-actions';
import { getPlayerAccount } from '../../lib/player-account';
import { getPlayableServer, serverModeLabel } from '../../lib/servers';
import { getCharacterRosters } from '../../lib/character-roster';
import { getServerSave } from '../../lib/server-saves';
import { getPlayContext } from '../../lib/play-context';
import CharacterSelect from './select';
import '../portal.css';
import '../servers/servers.css';
import './manage.css';
export const dynamic='force-dynamic';
export default async function Characters(){
 const user=await requireChatGPTUser('/characters');
 const account=await getPlayerAccount(user.userId);if(!account)redirect('/register');
 const server=await getPlayableServer(account.serverId);if(!server)redirect('/servers');
 const rosters=await getCharacterRosters(user.userId,server.id);
 if(!rosters[server.id]?.length)redirect('/characters/create');
 const save=await getServerSave(user.userId,server.id);
 const context=await getPlayContext(user.userId,server.id);
 return <div className="portal-shell server-shell"><header className="portal-header"><a className="portal-brand" href="/home">IRONCLAD</a><nav className="portal-header-right"><AccountActions userId={user.userId} className="portal-text-link" /></nav></header><main className="server-main"><a className="character-back-link" href="/servers">← BACK TO SERVER SELECT</a><div className="portal-eyebrow">{serverModeLabel(server)} / {server.name.toUpperCase()} / CHARACTER MANAGEMENT</div><h1>YOUR<br/><em>CHARACTERS.</em></h1><p className="server-intro">Select a robot to play, create one in an empty slot, or permanently delete a character. Your server vault remains available to surviving and future characters.</p><CharacterSelect serverId={server.id} characters={rosters[server.id]||[]} revision={save?.revision??0} lastPlayedPilot={context?.pilot??null} lastPlayedDestination={context?.destination??null}/></main></div>;
}
