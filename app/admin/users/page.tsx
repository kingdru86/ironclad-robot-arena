import { requireChatGPTUser } from '../../chatgpt-auth';
import { hasAdminPermission } from '../../../lib/admin';
import { searchAdminUsers } from '../../../lib/admin-users';
import AdminSectionPage from '../admin-section-page';
import AccountNotes from './account-notes';
import './users.css';

export const dynamic='force-dynamic';

export default async function UsersAdministration({searchParams}:{searchParams:Promise<{q?:string}>}) {
  const user=await requireChatGPTUser('/admin/users');
  const allowed=hasAdminPermission(user.userId,'view_accounts');
  const canModerate=hasAdminPermission(user.userId,'moderate_accounts');
  const requested=String((await searchParams).q??'').slice(0,64);
  let directory:Awaited<ReturnType<typeof searchAdminUsers>>={query:requested,users:[],limited:false},error='';
  if(allowed)try{directory=await searchAdminUsers(requested);}catch(cause){error=cause instanceof Error?cause.message:'User directory is unavailable.';}
  return <AdminSectionPage active="users" eyebrow="USERS" title="USER" accent="MANAGEMENT." description="Search registered accounts and inspect their public character records without exposing authentication secrets or private save payloads."
    cards={[{number:'02.1',title:'Player Directory',description:'Search by cell number, callsign, username, or ranked character name.',status:'LIVE'},{number:'02.2',title:'Character Access',description:'Inspect projected characters across each player world.',status:'READ ONLY'},{number:'02.3',title:'Account Notes',description:'Record private support and moderation context with a complete audit trail.',status:'LIVE'},{number:'02.4',title:'Account Restrictions',description:'Suspension and ban policy remains pending approval.',status:'PLANNED'}]}>
    {allowed&&<section className="admin-user-directory"><form method="get"><label htmlFor="admin-user-search">ACCOUNT OR CHARACTER LOOKUP</label><div><input id="admin-user-search" name="q" defaultValue={directory.query} maxLength={64} placeholder="Cell number, callsign, username, or robot name"/><button className="portal-primary" type="submit">SEARCH →</button>{directory.query&&<a className="portal-secondary" href="/admin/users">CLEAR</a>}</div></form>
      {error?<p className="admin-user-error" role="alert">{error}</p>:<><div className="admin-user-summary"><strong>{directory.users.length} ACCOUNT{directory.users.length===1?'':'S'}</strong><span>{directory.limited?'FIRST 50 RESULTS · REFINE SEARCH':'MAXIMUM 50 RESULTS'}</span></div>
      <div className="admin-user-list">{directory.users.map(account=><article key={account.userId}><header><div><span>CALLSIGN</span><h2>{account.callsign}</h2><p>{account.username?`USERNAME / ${account.username}`:'CHATGPT-ONLY ACCOUNT'}</p></div><div><span>PILOT CELL #</span><code>{account.cellNumber??'UNASSIGNED'}</code></div></header><dl><div><dt>SELECTED WORLD</dt><dd>{account.selectedWorld??'NONE'}</dd></div><div><dt>WORLD SAVES</dt><dd>{account.saveCount}</dd></div><div><dt>REGISTERED</dt><dd>{new Date(account.createdAt).toLocaleDateString()}</dd></div><div><dt>LAST SEEN</dt><dd>{account.lastSeen?new Date(account.lastSeen).toLocaleString():'NO PRESENCE RECORD'}</dd></div></dl><div className="admin-user-characters"><strong>PROJECTED CHARACTERS</strong>{account.characters.length?account.characters.map(character=><a key={character.publicCharacterId} href={`/robots/${character.publicCharacterId}`}><span><b>{character.name}</b><small>{character.worldName} · {character.worldMode.toUpperCase()}</small></span><span>LV {character.level} · R{character.rebirth} · {character.battlePower.toLocaleString()} BP</span></a>):<p>No indexed characters. A save may still be awaiting Hall reconciliation.</p>}</div>{canModerate&&<AccountNotes targetUserId={account.userId} initialNotes={account.notes}/>}</article>)}</div>
      {directory.users.length===0&&<p className="admin-user-empty">{directory.query?'No matching player accounts were found.':'No registered player accounts are available.'}</p>}</>}</section>}
  </AdminSectionPage>;
}
