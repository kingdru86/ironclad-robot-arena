import Link from 'next/link';
import {requireChatGPTUser} from '../chatgpt-auth';
import {getPlayerAccount} from '../../lib/player-account';
import {getSelectedServerSave} from '../../lib/server-saves';
import {getPlayContext} from '../../lib/play-context';
import PublicSiteHeader from '../public-site-header';
import PresenceHeartbeat from '../presence-heartbeat';
import AgencyRivalsClient from './rivals-client';
import '../portal.css';
import '../welcome.css';
import '../wastelands/wastelands.css';

export const dynamic='force-dynamic';
export default async function AgencyRivalsPage(){
 const user=await requireChatGPTUser('/rivals');
 const [{serverId,save},account]=await Promise.all([getSelectedServerSave(user.userId),getPlayerAccount(user.userId)]);
 if(!serverId||!save)return <div className="portal-shell portal-message"><h1>SELECT A WORLD</h1><Link href="/servers">Choose world</Link></div>;
 const context=await getPlayContext(user.userId,serverId);
 if(!context)return <div className="portal-shell portal-message"><h1>SELECT A ROBOT</h1><Link href="/characters">Choose character</Link></div>;
 return <div className="portal-shell wastelands-page">
  <PresenceHeartbeat/>
  <PublicSiteHeader variant="game" current="explore" userId={user.userId} callsign={account?.callsign}/>
  <main className="wl-wrap"><AgencyRivalsClient serverId={serverId} pilot={context.pilot}/></main>
 </div>;
}
