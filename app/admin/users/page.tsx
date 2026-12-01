import { requireChatGPTUser } from '../../chatgpt-auth';
import { hasAdminPermission } from '../../../lib/admin';
import { searchAdminUsers, type AdminUserSummary } from '../../../lib/admin-users';
import AdminSectionPage from '../admin-section-page';
import AccountNotes from './account-notes';
import './users.css';

export const dynamic='force-dynamic';
const pageUrl=(query:string,page:number)=>`/admin/users?${new URLSearchParams({...(query?{q:query}:{}),page:String(page)}).toString()}`;

export default async function UsersAdministration({searchParams}:{searchParams:Promise<{q?:string;page?:string;user?:string}>}) {
  const user=await requireChatGPTUser('/admin/users');
  const allowed=hasAdminPermission(user.userId,'view_accounts');
  const canModerate=hasAdminPermission(user.userId,'moderate_accounts');
  const params=await searchParams;
  const requested=String(params.q??'').slice(0,64);
  const requestedPage=Number(params.page??'1');
  const requestedUser=String(params.user??'').slice(0,200);
  let directory:Awaited<ReturnType<typeof searchAdminUsers>>={query:requested,users:[],limited:false,page:1,pageSize:25,total:0,totalPages:1},error='';
  let selected:AdminUserSummary|null=null;
  if(allowed)try{
    directory=await searchAdminUsers(requested,requestedPage);
    if(requestedUser) {
      selected=directory.users.find(account=>account.userId===requestedUser)??null;
      if(!selected)selected=(await searchAdminUsers(requestedUser,1)).users.find(account=>account.userId===requestedUser)??null;
    }
  }catch(cause){error=cause instanceof Error?cause.message:'User directory is unavailable.';}
  return <AdminSectionPage active="users" eyebrow="USERS" title="USER" accent="MANAGEMENT."
    description="Search players in a paginated directory and inspect character records. Account and inventory editing requires audited server-side management tools."
    cards={[{number:'02.1',title:'Player Directory',description:'Twenty-five accounts per page; search by ID, callsign, username or character.',status:'LIVE'},{number:'02.2',title:'Player Details',description:'View worlds, character levels, Battle Power and administrative notes.',status:'LIVE'},{number:'02.3',title:'Account Notes',description:'Record private support and moderation context with an audit trail.',status:'LIVE'},{number:'02.4',title:'Character & Inventory Editing',description:'Validated player, equipment and attribute editing with protected deletion.',status:'PLANNED'}]}>
    {allowed&&<section className="admin-user-directory"><form method="get"><label htmlFor="admin-user-search">ACCOUNT OR CHARACTER LOOKUP</label><div><input id="admin-user-search" name="q" defaultValue={directory.query} maxLength={64} placeholder="User ID, callsign, username, robot name"/><button className="portal-primary" type="submit">SEARCH →</button>{directory.query&&<a className="portal-secondary" href="/admin/users">CLEAR</a>}</div></form>
      {error?<p className="admin-user-error" role="alert">{error}</p>:<>
      <div className="admin-user-summary"><strong>{directory.total.toLocaleString()} ACCOUNT{directory.total===1?'':'S'}</strong><span>SHOWING {directory.total===0?0:(directory.page-1)*directory.pageSize+1}–{Math.min(directory.page*directory.pageSize,directory.total)} · 25 PER PAGE</span></div>
      <div className="admin-user-table-scroll"><table className="admin-user-table">
        <thead><tr><th scope="col">USER ID</th><th scope="col">USERNAME</th><th scope="col">BP</th><th scope="col">LEVEL</th><th scope="col">QUICK ACTIONS</th></tr></thead>
        <tbody>{directory.users.map(account=>{
          const featured=account.characters.find(character=>character.worldName===account.selectedWorld)??account.characters.reduce<(typeof account.characters)[number]|null>((best,character)=>!best||character.battlePower>best.battlePower?character:best,null);
          return <tr key={account.userId}>
            <td><span className="admin-user-cell-id">{account.cellNumber??account.userId}</span></td>
            <td><strong>{account.username??account.callsign}</strong>{account.username&&account.callsign!==account.username&&<small>{account.callsign}</small>}</td>
            <td className="admin-user-numeric">{featured?featured.battlePower.toLocaleString():'—'}</td>
            <td className="admin-user-numeric">{featured?featured.level:'—'}{featured&&<small>{featured.worldName}</small>}</td>
            <td><div className="admin-user-row-actions"><a href={`/admin/users?${new URLSearchParams({...(directory.query?{q:directory.query}:{}),page:String(directory.page),user:account.userId})}`}>EDIT</a><button type="button" disabled title="Account deletion is not enabled until a secure confirmation, archival and audit workflow is available.">DELETE</button></div></td>
          </tr>;
        })}</tbody>
      </table></div>
      {directory.total===0&&<p className="admin-user-empty">{directory.query?'No matching player accounts were found.':'No registered player accounts are available.'}</p>}
      <nav className="admin-user-pagination" aria-label="Player directory pages">
        {directory.page>1?<a href={pageUrl(directory.query,directory.page-1)}>← PREVIOUS</a>:<span>← PREVIOUS</span>}
        <strong>PAGE {directory.page} OF {directory.totalPages}</strong>
        {directory.page<directory.totalPages?<a href={pageUrl(directory.query,directory.page+1)}>NEXT →</a>:<span>NEXT →</span>}
      </nav>
      {selected&&<section className="admin-user-detail" aria-label="Selected player details"><div className="admin-user-detail-heading"><div><span>PLAYER PROFILE / {selected.cellNumber??selected.userId}</span><h2>{selected.callsign}</h2><p>{selected.username??'No password username'} · {selected.selectedWorld??'No selected world'} · {selected.saveCount} world saves</p></div><a href={pageUrl(directory.query,directory.page)}>CLOSE ×</a></div>
        <div className="admin-user-characters"><strong>CHARACTERS AND WORLD PROGRESSION</strong>{selected.characters.length?selected.characters.map(character=><a key={character.publicCharacterId} href={`/robots/${character.publicCharacterId}`}><span><b>{character.name}</b><small>{character.worldName} · {character.worldMode.toUpperCase()}</small></span><span>LV {character.level} · R{character.rebirth} · {character.battlePower.toLocaleString()} BP</span></a>):<p>No indexed characters. A save may still be awaiting Hall reconciliation.</p>}</div>
        <div className="admin-user-detail-meta"><span>REGISTERED: {new Date(selected.createdAt).toLocaleDateString()}</span><span>LAST SEEN: {selected.lastSeen?new Date(selected.lastSeen).toLocaleString():'NO PRESENCE RECORD'}</span></div>
        {canModerate&&<AccountNotes targetUserId={selected.userId} initialNotes={selected.notes}/>}
        <p className="admin-user-readonly">Player attributes, inventory/equipment mutations and account deletion are not enabled yet. These controls must validate saves, world ownership and revisions, update the Hall of Fame and write administrator audit records before they can safely modify player data.</p>
      </section>}
      </>}
    </section>}
  </AdminSectionPage>;
}
