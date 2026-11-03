import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../../chatgpt-auth';
import { getSelectedServerSave } from '../../../lib/server-saves';
import '../../portal.css';

export const dynamic = 'force-dynamic';
export default async function CreateCharacter() {
  const user = await requireChatGPTUser('/characters/create');
  const { serverId, save } = await getSelectedServerSave(user.userId);
  if (!serverId) redirect('/servers');
  if (save) redirect('/characters');
  return <main className="portal-shell portal-message"><h1>CREATE YOUR ROBOT</h1><p>Name your first character. You can customize its appearance and equipment in the game.</p><form action="/api/characters/create" method="post"><label htmlFor="name">Robot name</label><input id="name" name="name" required minLength={1} maxLength={18} autoComplete="off" /><button className="portal-primary" type="submit">CREATE CHARACTER →</button></form><a href="/servers">BACK TO SERVER SELECT</a></main>;
}
