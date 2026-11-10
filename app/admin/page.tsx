import Link from 'next/link';
import { requireChatGPTUser } from '../chatgpt-auth';
import PublicSiteHeader from '../public-site-header';
import { hasAdminPermission } from '../../lib/admin';
import { getPlayerAccount } from '../../lib/player-account';
import AdminSidebar from './admin-sidebar';
import AdminStatusRail from './admin-status';
import PresenceHeartbeat from '../presence-heartbeat';
import { getAdminStatus } from '../../lib/admin-status';
import '../portal.css';
import '../welcome.css';
import './admin.css';
import './mccodes.css';

export const dynamic = 'force-dynamic';

export default async function Administration() {
  const user = await requireChatGPTUser('/admin');
  if (!hasAdminPermission(user.userId,'access_admin')) return <div className="portal-shell portal-message"><h1>ACCESS DENIED</h1><p>Your staff role cannot access administration.</p><Link href="/newspaper">RETURN TO NEWSPAPER</Link></div>;
  const [account, status] = await Promise.all([getPlayerAccount(user.userId), getAdminStatus()]);
  return <div className="portal-shell admin-shell">
    <PresenceHeartbeat />
    <PublicSiteHeader variant="admin" current="admin" userId={user.userId} callsign={account?.callsign} />
    <AdminStatusRail initialStatus={status} />
    <div className="admin-workspace"><AdminSidebar active="index" /><main className="admin-main"><div className="portal-eyebrow">IRONCLAD / ADMINISTRATION / INDEX</div><div className="admin-heading"><div><h1>CONTROL<br /><em>INDEX.</em></h1><p>Open the protected player, item, announcement, activity, and Wastelands tools from the staff sidebar.</p></div><span>SECTION 00 / INDEX</span></div><section className="admin-index-grid"><div><span>ACTIVE WORLDS</span><strong>{status.servers.length}</strong><small>SEASONAL · BLITZ · ETERNAL</small></div><div><span>PLAYERS ONLINE</span><strong>{status.playersOnline}</strong><small>ACTIVE WITHIN 2 MINUTES</small></div><div><span>WORLD MODES</span><strong>03</strong><small>FIXED GAME WORLDS</small></div></section></main></div>
    <footer className="portal-footer"><span>IRONCLAD / ADMINISTRATION</span><span>AUTHORIZED OPERATORS ONLY</span></footer>
  </div>;
}
