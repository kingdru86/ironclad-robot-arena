import Link from 'next/link';
import { requireChatGPTUser } from '../chatgpt-auth';
import AccountActions from '../account-actions';
import { hasAdminPermission } from '../../lib/admin';
import { getPlayerAccount } from '../../lib/player-account';
import { getServers } from '../../lib/servers';
import ServerAdmin from './server-admin';
import AdminSidebar from './admin-sidebar';
import AdminStatusRail from './admin-status';
import PresenceHeartbeat from '../presence-heartbeat';
import { getAdminStatus } from '../../lib/admin-status';
import '../portal.css';
import './admin.css';
import './mccodes.css';

export const dynamic = 'force-dynamic';

export default async function Administration() {
  const user = await requireChatGPTUser('/admin');
  if (!hasAdminPermission(user.userId,'manage_servers')) return <div className="portal-shell portal-message"><h1>ACCESS DENIED</h1><p>Your staff role cannot manage worlds.</p><Link href="/newspaper">RETURN TO NEWSPAPER</Link></div>;
  const [account, managedServers, status] = await Promise.all([getPlayerAccount(user.userId), getServers(), getAdminStatus()]);
  return <div className="portal-shell admin-shell"><PresenceHeartbeat /><header className="portal-header"><Link className="portal-brand" href="/home"><span>I</span> IRONCLAD <i>™</i></Link><div className="portal-header-right"><span className="server-pilot">ADMIN / {account?.callsign || 'OPERATOR'}</span><Link className="portal-text-link" href="/newspaper">NEWSPAPER</Link><AccountActions userId={user.userId} className="portal-text-link" /></div></header><div className="admin-workspace"><AdminSidebar active="index" /><main className="admin-main"><div className="portal-eyebrow">IRONCLAD / ADMINISTRATION / INDEX</div><div className="admin-heading"><div><h1>CONTROL<br /><em>INDEX.</em></h1><p>Manage IRONCLAD servers and move between the protected user, item, announcement, activity, and system areas.</p></div><span>SECTION 00 / INDEX</span></div><section className="admin-index-grid"><div><span>ACTIVE WORLDS</span><strong>{managedServers.length}</strong><small>OF 3 ACTIVE WORLDS</small></div><div><span>ADMIN MODULES</span><strong>07</strong><small>CENTRAL CONTROL AREAS</small></div><div><span>SERVER LIMIT</span><strong>03</strong><small>FIXED WORLD MODES</small></div></section><div id="servers" className="admin-anchor"><div className="portal-eyebrow">SECTION 01 / SERVER MANAGEMENT</div></div><div className="admin-heading admin-server-heading"><div><h1>SERVER<br /><em>MANAGEMENT.</em></h1><p>Configure the three fixed worlds: Seasonal, Blitz, and Eternal. Completed rounds are archived under their original server IDs so saved data is never silently deleted.</p></div><span>SECTION 01 / SERVERS</span></div><ServerAdmin initialServers={managedServers} /></main><AdminStatusRail initialStatus={status} /></div><footer className="portal-footer"><span>IRONCLAD / ADMINISTRATION</span><span>AUTHORIZED OPERATORS ONLY</span></footer></div>;
}
