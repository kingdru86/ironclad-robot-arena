import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../../chatgpt-auth';
import { getSelectedServerSave } from '../../../lib/server-saves';
import { getServer, serverModeLabel } from '../../../lib/servers';
import { firstFreeSlot, rosterFromPayload } from '../../../lib/character-mutations';
import AccountActions from '../../account-actions';
import '../../portal.css';
import CreateForm from './create-form';
import './create.css';

export const dynamic = 'force-dynamic';
export default async function CreateCharacter({ searchParams }: { searchParams: Promise<{ slot?: string }> }) {
  const user = await requireChatGPTUser('/characters/create');
  const { serverId, save } = await getSelectedServerSave(user.userId);
  if (!serverId) redirect('/servers');
  const server=await getServer(serverId);
  if(!server)redirect('/servers');
  const roster=rosterFromPayload(save?.payload??null);
  const requested=(await searchParams).slot;
  const slot=requested!==undefined&&/^[0-2]$/.test(requested)?Number(requested):firstFreeSlot(roster);
  if(slot<0||roster[slot])redirect('/characters');
  const empty=roster.every(character=>!character);
  return <div className="portal-shell"><header className="portal-header"><a className="portal-brand" href="/home">IRONCLAD</a><nav className="portal-header-right"><AccountActions userId={user.userId} className="portal-text-link" /></nav></header><main className="create-main"><nav className="create-return-links" aria-label="Character creation navigation"><a href="/servers">← BACK TO SERVER SELECT</a>{!empty&&<a href="/characters">BACK TO CHARACTERS</a>}</nav><div className="portal-eyebrow">{serverModeLabel(server)} / {server.name.toUpperCase()} / CHARACTER CREATION / SLOT {slot+1}</div><h1>BUILD YOUR ROBOT.</h1><p>{empty?'No characters exist on this server yet. Create your first robot or choose a different server.':`Choose your frame, archetype and colors. This creates one new character in slot ${slot+1}.`}</p><CreateForm serverId={serverId} slot={slot}/></main></div>;
}
