import { requireChatGPTUser } from '../../chatgpt-auth';
import { isAdministrator } from '../../../lib/admin';
import { readAdminActivity,activityCategories } from '../../../lib/admin-activity';
import { getServers } from '../../../lib/servers';
import AdminSectionPage from '../admin-section-page';
import './activity.css';

export const dynamic='force-dynamic';
export default async function ActivityAdministration({searchParams}:{searchParams:Promise<{q?:string;category?:string;world?:string}>}) {
  const user=await requireChatGPTUser('/admin/activity'),allowed=isAdministrator(user.userId),params=await searchParams;
  let data:Awaited<ReturnType<typeof readAdminActivity>>={query:'',category:'',worldId:'',entries:[]},worlds:Awaited<ReturnType<typeof getServers>>=[],error='';
  if(allowed)try{[data,worlds]=await Promise.all([readAdminActivity({query:params.q,category:params.category,worldId:params.world}),getServers()]);}catch(cause){error=cause instanceof Error?cause.message:'Activity log is unavailable.';}
  const filtered=Boolean(data.query||data.category||data.worldId);
  return <AdminSectionPage active="activity" eyebrow="ACTIVITY" title="ACTIVITY" accent="LOGS." description="Inspect bounded player-account, equipment, and income events already recorded by the game. Administrative and system audit storage remains planned."
    cards={[{number:'05.1',title:'Player Activity',description:'Filter the existing player activity ledger by account, category, and world.',status:'LIVE'},{number:'05.2',title:'Administrator Audit',description:'Track server and game configuration changes by operator.',status:'PLANNED'},{number:'05.3',title:'System Events',description:'Review storage, migration, and server health events.',status:'PLANNED'}]}>
    {allowed&&<section className="admin-activity"><form method="get"><label>ACCOUNT OR EVENT<input name="q" defaultValue={data.query} maxLength={64} placeholder="Account ID, callsign, title, or detail"/></label><label>CATEGORY<select name="category" defaultValue={data.category}><option value="">ALL CATEGORIES</option>{activityCategories.map(category=><option key={category} value={category}>{category.toUpperCase()}</option>)}</select></label><label>WORLD<select name="world" defaultValue={data.worldId}><option value="">ALL WORLDS</option>{worlds.map(world=><option key={world.id} value={world.id}>{world.name.toUpperCase()}</option>)}</select></label><button className="portal-primary" type="submit">FILTER →</button>{filtered&&<a className="portal-secondary" href="/admin/activity">CLEAR</a>}</form>
      {error?<p className="admin-activity-error" role="alert">{error}</p>:<><div className="admin-activity-summary"><strong>{data.entries.length} EVENT{data.entries.length===1?'':'S'}</strong><span>NEWEST 100 MAXIMUM</span></div>{data.entries.length?<div className="admin-activity-table"><table><thead><tr><th>TIME</th><th>PLAYER</th><th>CATEGORY</th><th>EVENT</th><th>WORLD / CHARACTER</th><th>AMOUNT</th></tr></thead><tbody>{data.entries.map(entry=><tr key={entry.id}><td>{new Date(entry.occurredAt).toLocaleString()}</td><td><strong>{entry.callsign??'UNREGISTERED'}</strong><code>{entry.userId}</code></td><td>{entry.category.toUpperCase()}</td><td><strong>{entry.title}</strong><small>{entry.detail}</small></td><td>{entry.worldName??'GLOBAL'}{entry.pilot===null?'':` · SLOT ${entry.pilot+1}`}</td><td>{entry.amount===null?'—':entry.amount.toLocaleString()}</td></tr>)}</tbody></table></div>:<p className="admin-activity-empty">No player activity matches the selected filters.</p>}</>}</section>}
  </AdminSectionPage>;
}
