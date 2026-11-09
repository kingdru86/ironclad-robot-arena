import Link from 'next/link';
import { requireChatGPTUser } from '../chatgpt-auth';
import { getSelectedServerSave } from '../../lib/server-saves';
import { getPlayContext } from '../../lib/play-context';
import { getPlayerAccount } from '../../lib/player-account';
import PublicSiteHeader from '../public-site-header';
import PresenceHeartbeat from '../presence-heartbeat';
import WorldTransmission from '../world-transmission';
import WastelandsClient from './wastelands-client';
import '../portal.css';
import '../welcome.css';
import './wastelands.css';

export const dynamic='force-dynamic';
export default async function Wastelands(){
 const user=await requireChatGPTUser('/wastelands');
 const [{serverId,save},account]=await Promise.all([getSelectedServerSave(user.userId),getPlayerAccount(user.userId)]);
 if(!serverId||!save)return <div className="portal-shell portal-message"><h1>NO WORLD SELECTED</h1><Link href="/servers">SELECT SERVER</Link></div>;
 const context=await getPlayContext(user.userId,serverId);
 if(!context)return <div className="portal-shell portal-message"><h1>NO PILOT SELECTED</h1><Link href="/characters">SELECT CHARACTER</Link></div>;
 const build=JSON.parse(save.payload)?.[context.pilot];
 if(!build)return <div className="portal-shell portal-message"><h1>PILOT UNAVAILABLE</h1><Link href="/characters">SELECT CHARACTER</Link></div>;
 return <div className="portal-shell wastelands-page">
  <PresenceHeartbeat /><WorldTransmission serverId={serverId}/>
  <PublicSiteHeader variant="game" current="explore" userId={user.userId} callsign={account?.callsign}/>
  <main className="wl-wrap">
   <WastelandsClient serverId={serverId}/>
  </main>
 </div>;
}
