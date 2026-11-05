import { requireChatGPTUser } from '../../chatgpt-auth';
import { hasAdminPermission } from '../../../lib/admin';
import { getAllServerAnnouncements } from '../../../lib/newspaper';
import { getServers } from '../../../lib/servers';
import AdminSectionPage from '../admin-section-page';
import AnnouncementsEditor from './announcements-editor';
import './announcements.css';

export const dynamic = 'force-dynamic';

export default async function AnnouncementAdministration() {
  const user = await requireChatGPTUser('/admin/announcements');
  const allowed = hasAdminPermission(user.userId,'manage_announcements');
  const [announcements, servers] = allowed
    ? await Promise.all([getAllServerAnnouncements(), getServers()])
    : [[], []];
  return <AdminSectionPage
    active="announcements"
    eyebrow="ANNOUNCEMENTS"
    title="NEWS"
    accent="DESK."
    description="Publish official updates to every world or to one active server. Recent notices appear beside each character’s private activity in the newspaper."
    cards={[]}
  >{allowed && <AnnouncementsEditor initialAnnouncements={announcements} servers={servers} />}</AdminSectionPage>;
}
