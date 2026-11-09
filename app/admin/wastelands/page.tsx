import { requireChatGPTUser } from '../../chatgpt-auth';
import { hasAdminPermission } from '../../../lib/admin';
import { getServers } from '../../../lib/servers';
import AdminSectionPage from '../admin-section-page';
import WastelandsEditor from './wastelands-editor';

export const dynamic='force-dynamic';
export default async function WastelandsAdministration(){
 const user=await requireChatGPTUser('/admin/wastelands');
 const allowed=hasAdminPermission(user.userId,'manage_servers');
 const servers=allowed?await getServers():[];
 return <AdminSectionPage active="servers" eyebrow="WASTELANDS" title="WORLD" accent="DISCOVERIES."
  description="Create hidden locations as drafts, configure their discovery chances, and publish them independently in each server. First discoveries are permanently recorded."
  cards={[]}>{allowed&&<WastelandsEditor servers={servers.map(s=>({id:s.id,name:s.name}))}/>}</AdminSectionPage>;
}
