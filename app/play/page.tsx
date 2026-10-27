import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../chatgpt-auth';
import { getPlayerAccount } from '../../lib/player-account';
import { getPlayableServer } from '../../lib/servers';
import { getPlayContext } from '../../lib/play-context';
export const dynamic='force-dynamic';
export default async function Play(){
 const user=await requireChatGPTUser('/play');
 const account=await getPlayerAccount(user.userId);if(!account)redirect('/register');
 const server=await getPlayableServer(account.serverId);if(!server)redirect('/servers');
 const context=await getPlayContext(user.userId,server.id);if(!context)redirect('/characters');
 redirect('/'+context.destination);
}
