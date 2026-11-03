import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../../chatgpt-auth';
import { getSelectedServerSave } from '../../../lib/server-saves';
import '../../portal.css';
import CreateForm from './create-form';
import './create.css';

export const dynamic = 'force-dynamic';
export default async function CreateCharacter() {
  const user = await requireChatGPTUser('/characters/create');
  const { serverId, save } = await getSelectedServerSave(user.userId);
  if (!serverId) redirect('/servers');
  if (save) redirect('/characters');
  return <div className="portal-shell"><header className="portal-header"><a className="portal-brand" href="/servers">← SERVER SELECT</a></header><main className="create-main"><div className="portal-eyebrow">IRONCLAD / CHARACTER CREATION</div><h1>BUILD YOUR ROBOT.</h1><p>Choose your frame, archetype and colors. Only this character will be created.</p><CreateForm serverId={serverId}/></main></div>;
}
