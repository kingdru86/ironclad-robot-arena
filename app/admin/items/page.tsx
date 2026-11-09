import { requireChatGPTUser } from '../../chatgpt-auth';
import { hasAdminPermission } from '../../../lib/admin';
import { getPlayerAccount } from '../../../lib/player-account';
import { getPlayContext } from '../../../lib/play-context';
import { getServer } from '../../../lib/servers';
import AdminSectionPage from '../admin-section-page';
import TestItemGrant from './test-item-grant';
import KingdruMythicGrant from './kingdru-mythic-grant';
import './items.css';

export const dynamic = 'force-dynamic';

export default async function ItemsAdministration() {
  const user = await requireChatGPTUser('/admin/items');
  const allowed = hasAdminPermission(user.userId,'manage_items');
  const account = allowed ? await getPlayerAccount(user.userId) : null;
  const [server, context] = account?.serverId ? await Promise.all([
    getServer(account.serverId), getPlayContext(user.userId, account.serverId),
  ]) : [null, null];
  return <AdminSectionPage
    active="items"
    eyebrow="ITEMS"
    title="ITEM"
    accent="MANAGEMENT."
    description="Inspect equipment rules and grant one controlled Common test item to your selected character."
    cards={[{ number: '03.1', title: 'Equipment Catalog', description: 'Manage equipment templates and their allowed slots.', status: 'PLANNED' },
      { number: '03.2', title: 'Affixes & Gems', description: 'Maintain affix pools, Greater Affix eligibility, sockets, and gem ranks.', status: 'PLANNED' },
      { number: '03.3', title: 'Sets & Mythics', description: 'Configure set membership, unique abilities, and Mythic origins.', status: 'PLANNED' }]}
  >{allowed && <><TestItemGrant callsign={account?.callsign ?? null} serverName={server?.name ?? null} characterSlot={context ? context.pilot + 1 : null} /><KingdruMythicGrant callsign={account?.callsign ?? null} serverName={server?.name ?? null} characterSlot={context ? context.pilot + 1 : null} /></>}</AdminSectionPage>;
}
