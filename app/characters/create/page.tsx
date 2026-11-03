import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../../chatgpt-auth';
import { getSelectedServerSave } from '../../../lib/server-saves';
import { firstFreeSlot, rosterFromPayload } from '../../../lib/character-mutations';
import '../../portal.css';
import CreateForm from './create-form';
import './create.css';

export const dynamic = 'force-dynamic';
export default async function CreateCharacter({ searchParams }: { searchParams: Promise<{ slot?: string }> }) {
  const user = await requireChatGPTUser('/characters/create');
  const { serverId, save } = await getSelectedServerSave(user.userId);
  if (!serverId) redirect('/servers');
  const roster=rosterFromPayload(save?.payload??null);
  const requested=(await searchParams).slot;
  const slot=requested!==undefined&&/^[0-2]$/.test(requested)?Number(requested):firstFreeSlot(roster);
  if(slot<0||roster[slot])redirect('/characters');
  return <div className="portal-shell"><header className="portal-header"><a className="portal-brand" href="/characters">← CHARACTER SELECT</a></header><main className="create-main"><div className="portal-eyebrow">IRONCLAD / CHARACTER CREATION / SLOT {slot+1}</div><h1>BUILD YOUR ROBOT.</h1><p>Choose your frame, archetype and colors. This creates one new character in slot {slot+1}.</p><CreateForm serverId={serverId} slot={slot}/></main></div>;
}
