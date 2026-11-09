import Link from 'next/link';
import type { ReactNode } from 'react';
import { requireChatGPTUser } from '../chatgpt-auth';
import PublicSiteHeader from '../public-site-header';
import { hasAdminPermission, type AdminPermission } from '../../lib/admin';
import { getPlayerAccount } from '../../lib/player-account';
import AdminSidebar, { type AdminSection } from './admin-sidebar';
import AdminStatusRail from './admin-status';
import PresenceHeartbeat from '../presence-heartbeat';
import { getAdminStatus } from '../../lib/admin-status';
import '../portal.css';
import '../welcome.css';
import './admin.css';
import './mccodes.css';

type AdminCard = { number: string; title: string; description: string; status?: string };

export default async function AdminSectionPage({ active, eyebrow, title, accent, description, cards, children }: { active: AdminSection; eyebrow: string; title: string; accent: string; description: string; cards: AdminCard[]; children?: ReactNode }) {
  const user = await requireChatGPTUser(`/admin/${active}`);
  const required:Record<AdminSection,AdminPermission>={index:'access_admin',servers:'manage_servers',settings:'manage_settings',announcements:'manage_announcements',users:'view_accounts',items:'manage_items',activity:'review_logs','hall-of-fame':'manage_hall'};
  if (!hasAdminPermission(user.userId,required[active])) return <div className="portal-shell portal-message"><h1>ACCESS DENIED</h1><p>Your staff role does not grant access to this administration module.</p><Link href="/newspaper">RETURN TO NEWSPAPER</Link></div>;
  const [account, status] = await Promise.all([getPlayerAccount(user.userId), getAdminStatus()]);
  return <div className="portal-shell admin-shell">
    <PresenceHeartbeat />
    <PublicSiteHeader variant="admin" current="admin" userId={user.userId} callsign={account?.callsign} />
    <AdminStatusRail initialStatus={status} />
    <div className="admin-workspace"><AdminSidebar active={active} /><main className="admin-main admin-module-main"><div className="portal-eyebrow">IRONCLAD / ADMINISTRATION / {eyebrow}</div><div className="admin-heading admin-module-heading"><div><h1>{title}<br /><em>{accent}</em></h1><p>{description}</p></div><span>SECTION {cards[0]?.number || '00'} / {eyebrow}</span></div>{cards.length>0&&<section className="admin-module-grid">{cards.map(card => <article key={card.title} className="admin-module-card"><span>{card.number}</span><div><h2>{card.title}</h2><p>{card.description}</p></div><strong>{card.status || 'READY'}</strong></article>)}</section>}{children}</main></div>
    <footer className="portal-footer"><span>IRONCLAD / ADMINISTRATION</span><span>AUTHORIZED OPERATORS ONLY</span></footer>
  </div>;
}
