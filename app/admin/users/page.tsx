import { requireChatGPTUser } from '../../chatgpt-auth';
import { hasAdminPermission } from '../../../lib/admin';
import { searchAdminUsers, type AdminUserSummary } from '../../../lib/admin-users';
import { searchAdminAi } from '../../../lib/admin-ai-users';
import { defaultServers } from '../../../lib/servers';
import AdminSectionPage from '../admin-section-page';
import AccountNotes from './account-notes';
import './users.css';

export const dynamic='force-dynamic';
const pageUrl=(query:string,page:number)=>`/admin/users?${new URLSearchParams({...(query?{q:query}:{}),page:String(page)}).toString()}`;

export default async function UsersAdministration({searchParams}:{searchParams:Promise<{q?:string;page?:string;user?:string;type?:string;world?:string;create?:string;newType?:string;ai?:string}>}) {
  const user=await requireChatGPTUser('/admin/users');
  const allowed=hasAdminPermission(user.userId,'view_accounts');
  const canModerate=hasAdminPermission(user.userId,'moderate_accounts');
  const params=await searchParams;
  const type=params.type==='ai'?'ai':'players';
  const selectedWorld=defaultServers.some(server=>server.id===params.world)?String(params.world):'';
  const createMode=params.create==='1';
  const newType=params.newType==='ai'?'ai':'player';
  const requested=String(params.q??'').slice(0,64);
  const requestedPage=Number(params.page??'1');
  const requestedUser=String(params.user??'').slice(0,200);
  let directory:Awaited<ReturnType<typeof searchAdminUsers>>={query:requested,users:[],limited:false,page:1,pageSize:25,total:0,totalPages:1},error='';
  let selected:AdminUserSummary|null=null;
  let aiDirectory:Awaited<ReturnType<typeof searchAdminAi>>|null=null;
  let selectedAi:Awaited<ReturnType<typeof searchAdminAi>>['users'][number]|null=null;
  if(allowed)try{
    if(type==='ai'){
      aiDirectory=await searchAdminAi(requested,requestedPage,selectedWorld);
      if(params.ai)selectedAi=aiDirectory.users.find(pilot=>pilot.id===params.ai)??null;
    } else directory=await searchAdminUsers(requested,requestedPage);
    if(type==='players'&&requestedUser) {
      selected=directory.users.find(account=>account.userId===requestedUser)??null;
      if(!selected)selected=(await searchAdminUsers(requestedUser,1)).users.find(account=>account.userId===requestedUser)??null;
    }
  }catch(cause){error=cause instanceof Error?cause.message:'User directory is unavailable.';}
  return <AdminSectionPage active="users" eyebrow="USERS" title="USER" accent="MANAGEMENT."
    description="Manage players and AI pilots from one MCCodes-inspired directory, styled for Ironclad. Character changes require audited server-side actions."
    cards={[{number:'02.1',title:'User Directory',description:'Browse players or AI pilots, 25 records per page.',status:'LIVE'},{number:'02.2',title:'Character Details',description:'Inspect saved player and AI progression with world context.',status:'LIVE'},{number:'02.3',title:'Account Notes',description:'Read and write existing audited player support notes.',status:'LIVE'},{number:'02.4',title:'Advanced Editing',description:'Validated player, AI behavior, equipment and attribute editing.',status:'PLANNED'}]}>
    {allowed&&<div className="admin-users-toolbar">
      <nav aria-label="User record type" className="admin-users-tabs">
        <a className={type==='players'?'selected':''} href="/admin/users?type=players">PLAYERS</a>
        <a className={type==='ai'?'selected':''} href="/admin/users?type=ai">AI BOTS</a>
      </nav>
      <a className="admin-create-action" href="/admin/users?create=1#admin-user-create">+ CREATE USER</a>
    </div>}
    {allowed&&createMode&&<section id="admin-user-create" className="admin-create-panel">
      <div className="admin-create-heading"><strong>CREATE USER</strong><a href="/admin/users">CLOSE ×</a></div>
      <nav aria-label="Create account type" className="admin-users-tabs">
        <a className={newType==='player'?'selected':''} href="/admin/users?create=1&newType=player#admin-user-create">PLAYER</a>
        <a className={newType==='ai'?'selected':''} href="/admin/users?create=1&newType=ai#admin-user-create">AI BOT</a>
      </nav>
      {newType==='player'?<p>Player registration must use verified authentication. A secure invitation workflow is required before staff-created logins can be enabled. Existing users can register through <a href="/signup">normal registration</a>.</p>
      :<p>AI pilot creation needs a safe expansion of the current fixed 16 slots per world (10 standard pilots and 6 agency rivals). This will become the AI creation form after capacity, persistent identity, scheduler and Hall of Fame handling are implemented. Existing pilots can be viewed below.</p>}
      <p className="admin-create-notice">Creation is not enabled yet. No account, AI pilot, credentials or game data is changed here.</p>
    </section>}
    {allowed&&type==='ai'&&<section className="admin-user-directory">
      <form method="get"><input type="hidden" name="type" value="ai"/><label htmlFor="admin-ai-search">SEARCH AI PILOTS</label>
        <div><input id="admin-ai-search" name="q" defaultValue={requested} maxLength={64} placeholder="Bot name, world or slot"/>
          <select name="world" defaultValue={selectedWorld} aria-label="World filter">
            <option value="">ALL WORLDS</option>{defaultServers.map(server=><option key={server.id} value={server.id}>{server.name.toUpperCase()}</option>)}
          </select><button className="portal-primary" type="submit">SEARCH →</button>
          {(requested||selectedWorld)&&<a className="portal-secondary" href="/admin/users?type=ai">CLEAR</a>}
        </div>
      </form>
      {error?<p className="admin-user-error" role="alert">{error}</p>:aiDirectory&&<>
        <div className="admin-user-summary"><strong>{aiDirectory.total} AI PILOT{aiDirectory.total===1?'':'S'}</strong>
        <span>SHOWING {aiDirectory.total===0?0:(aiDirectory.page-1)*25+1}–{Math.min(aiDirectory.page*25,aiDirectory.total)} · 25 PER PAGE</span></div>
        <div className="admin-user-table-scroll"><table className="admin-user-table">
          <thead><tr><th scope="col">USER ID</th><th scope="col">USERNAME</th><th scope="col">BP</th><th scope="col">LEVEL</th><th scope="col">QUICK ACTIONS</th></tr></thead>
          <tbody>{aiDirectory.users.map(pilot=><tr key={pilot.id}>
            <td><span className="admin-user-cell-id">AI / {pilot.worldId} / {pilot.slot}</span></td>
            <td><strong>{pilot.name} <small className="admin-user-type-badge">AI · {pilot.kind.toUpperCase()}</small></strong><small>{pilot.worldName}</small></td>
            <td className="admin-user-numeric">{pilot.bp.toLocaleString()}</td>
            <td className="admin-user-numeric">{pilot.level}<small>REBIRTH {pilot.rebirth}</small></td>
            <td><div className="admin-user-row-actions">
              <a href={`/admin/users?${new URLSearchParams({type:'ai',...(requested?{q:requested}:{}),...(selectedWorld?{world:selectedWorld}:{}),page:String(aiDirectory.page),ai:pilot.id})}`}>EDIT</a>
              <button type="button" disabled title="AI deactivation/deletion requires an audited scheduler-safe workflow.">DELETE</button>
            </div></td>
          </tr>)}</tbody>
        </table></div>
        {aiDirectory.total===0&&<p className="admin-user-empty">No matching AI pilots are indexed.</p>}
        <nav className="admin-user-pagination" aria-label="AI directory pages">
          {aiDirectory.page>1?<a href={`/admin/users?${new URLSearchParams({type:'ai',...(requested?{q:requested}:{}),...(selectedWorld?{world:selectedWorld}:{}),page:String(aiDirectory.page-1)})}`}>← PREVIOUS</a>:<span>← PREVIOUS</span>}
          <strong>PAGE {aiDirectory.page} OF {aiDirectory.totalPages}</strong>
          {aiDirectory.page<aiDirectory.totalPages?<a href={`/admin/users?${new URLSearchParams({type:'ai',...(requested?{q:requested}:{}),...(selectedWorld?{world:selectedWorld}:{}),page:String(aiDirectory.page+1)})}`}>NEXT →</a>:<span>NEXT →</span>}
        </nav>
        {selectedAi&&<section className="admin-user-detail"><div className="admin-user-detail-heading"><div><span>AI PILOT / {selectedAi.id}</span><h2>{selectedAi.name}</h2><p>{selectedAi.kind.toUpperCase()} · {selectedAi.worldName} · REVISION {selectedAi.version}</p></div>
          <a href="/admin/users?type=ai">CLOSE ×</a></div>
          <div className="admin-ai-summary">
            <div><small>LEVEL</small><strong>{selectedAi.level}</strong></div>
            <div><small>BATTLE POWER</small><strong>{selectedAi.bp}</strong></div>
            <div><small>WINS / LOSSES</small><strong>{selectedAi.wins} / {selectedAi.losses}</strong></div>
            <div><small>LAST ACTION</small><strong>{selectedAi.lastActionAt?new Date(selectedAi.lastActionAt).toLocaleString():'NOT RECORDED'}</strong></div>
          </div>
          {selectedAi.publicCharacterId&&<a className="admin-ai-profile-link" href={`/robots/${selectedAi.publicCharacterId}`}>VIEW CHARACTER PROFILE →</a>}
          <p className="admin-user-readonly">Stats, equipment, inventory and AI personality editing are next. The scheduler currently controls these saves; editing will require concurrency checks and an audit log.</p>
        </section>}
      </>}
    </section>}
    {allowed&&type==='players'&&<section className="admin-user-directory"><form method="get"><label htmlFor="admin-user-search">ACCOUNT OR CHARACTER LOOKUP</label><div><input id="admin-user-search" name="q" defaultValue={directory.query} maxLength={64} placeholder="User ID, callsign, username, robot name"/><button className="portal-primary" type="submit">SEARCH →</button>{directory.query&&<a className="portal-secondary" href="/admin/users">CLEAR</a>}</div></form>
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
