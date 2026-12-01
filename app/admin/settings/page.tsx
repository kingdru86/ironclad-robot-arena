import Link from 'next/link';
import { requireChatGPTUser } from '../../chatgpt-auth';
import { hasAdminPermission } from '../../../lib/admin';
import { getServers } from '../../../lib/servers';
import AdminSectionPage from '../admin-section-page';
import '../tools/[slug]/tools.css';

export const dynamic = 'force-dynamic';
export default async function SettingsAdministration() {
  const user=await requireChatGPTUser('/admin/settings');
  const allowed=hasAdminPermission(user.userId,'manage_settings');
  const worlds=allowed?await getServers():[];
  return <AdminSectionPage active="settings" eyebrow="SETTINGS" title="SYSTEM" accent="SETTINGS."
    description="Current world configuration, account policies and access to related operational modules."
    cards={[{number:'06.1',title:'World Configuration',description:'Current Seasonal, Blitz and Eternal settings from the live registry.',status:'LIVE DATA'},
      {number:'06.2',title:'Access & Roles',description:'Current role and authentication boundaries.',status:'READ ONLY'},
      {number:'06.3',title:'Round Control',description:'Inspect cycle dates before adding audited schedule controls.',status:'VIEW'}]}>
    {allowed&&<section className="admin-tool-workbench"><div className="admin-tool-header"><div><h2>ACTIVE WORLD SETTINGS</h2><p>Live registry values — no unsaved overrides</p></div><Link href="/admin/tools/round-control">ROUND DETAILS →</Link></div>
      <div className="admin-tool-table-wrap"><table className="admin-tool-table"><thead><tr><th>WORLD</th><th>STATUS</th><th>RATE</th><th>ROUND / END DATE</th></tr></thead><tbody>{worlds.map(world=><tr key={world.id}><td><strong>{world.name}</strong><small>{world.id}</small></td><td>{world.status.toUpperCase()} · {world.isOpen?'OPEN':'CLOSED'}</td><td>{world.rateMultiplier}×</td><td>ROUND {world.roundNumber}<small>{world.cycleEndsAt?new Date(world.cycleEndsAt).toLocaleDateString():'NO ROLLOVER'}</small></td></tr>)}</tbody></table></div>
      <div className="admin-tool-facts"><div><small>Default Seasonal Duration</small><strong>8 MONTHS</strong></div><div><small>Default Blitz Duration</small><strong>5 MONTHS</strong></div><div><small>Eternal</small><strong>PERMANENT</strong></div></div>
      <p className="admin-tool-note">The 2,000 BP world ceilings, extended Eternal caps and advanced world balancing remain specifications. Editing them here without server-side support would create false settings.</p>
      <div className="admin-index-links"><Link href="/admin/tools/staff-roles"><strong>STAFF ROLES</strong><small>Inspect configured owner access</small><span>OPEN →</span></Link>
        <Link href="/admin/tools/round-control"><strong>ROUND CONTROL</strong><small>Inspect world rollover timing</small><span>OPEN →</span></Link>
        <Link href="/admin/activity"><strong>AUDIT LOG</strong><small>Review existing administrative changes</small><span>OPEN →</span></Link></div>
    </section>}
  </AdminSectionPage>;
}
