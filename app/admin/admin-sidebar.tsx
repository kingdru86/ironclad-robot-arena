const groups = [
  { label: 'General', links: [
    { id: 'index', href: '/admin', label: 'Index' },
    { id: 'settings', href: '/admin/settings', label: 'Basic Settings' },
    { id: 'announcements', href: '/admin/announcements', label: 'Add Announcement' },
  ] },
  { label: 'Staff Roles', links: [
    { id: 'users', href: '/admin/tools/staff-roles', label: 'View Staff Roles', planned:true },
    { id: 'users', href: '/admin/tools/staff-roles-access', label: 'Grant Staff Access', planned:true },
  ] },
  { label: 'Users', links: [
    { id: 'users', href: '/admin/users?type=players', label: 'Player Directory' },
    { id: 'users', href: '/admin/users?type=ai', label: 'AI Bot Directory' },
    { id: 'users', href: '/admin/users?create=1#admin-user-create', label: 'Create User (setup)' },
    { id: 'users', href: '/admin/users', label: 'Edit User (details)' },
    { id: 'users', href: '/admin/tools/user-inventory', label: 'Edit User Inventory', planned:true },
    { id: 'users', href: '/admin/tools/user-stats', label: 'Edit Stats & Equipment', planned:true },
    { id: 'users', href: '/admin/tools/ai-behavior', label: 'AI Behavior Settings', planned:true },
  ] },
  { label: 'Items', links: [
    { id: 'items', href: '/admin/items', label: 'Item Operations' },
    { id: 'items', href: '/admin/tools/item-create', label: 'Create New Item', planned:true },
    { id: 'items', href: '/admin/tools/item-edit', label: 'Edit Item', planned:true },
    { id: 'items', href: '/admin/tools/item-types', label: 'Item Types & Rarities', planned:true },
    { id: 'items', href: '/admin/items', label: 'Controlled Test Grant' },
  ] },
  { label: 'Logs', links: [
    { id: 'activity', href: '/admin/activity', label: 'Player Activity' },
    { id: 'activity', href: '/admin/activity?category=economy', label: 'Economy Logs', planned:true },
    { id: 'activity', href: '/admin/activity?category=bank', label: 'Bank Transfer Logs', planned:true },
    { id: 'activity', href: '/admin/activity?category=item', label: 'Item Transfer Logs', planned:true },
    { id: 'activity', href: '/admin/activity', label: 'Administrator Logs' },
  ] },
  { label: 'World Management', links: [
    { id: 'hall-of-fame', href: '/admin/hall-of-fame', label: 'Hall Of Fame' },
    { id: 'servers', href: '/admin/wastelands', label: 'Wastelands Management' },
    { id: 'items', href: '/admin/tools/enemies', label: 'Enemies & Bosses', planned:true },
    { id: 'items', href: '/admin/tools/shops', label: 'Shops & Stock', planned:true },
    { id: 'settings', href: '/admin/wastelands', label: 'Explore Areas', planned:true },
    { id: 'settings', href: '/admin/tools/round-control', label: 'Round Control', planned:true },
  ] },
  { label: 'Special', links: [
    { id: 'announcements', href: '/admin/announcements', label: 'Edit Newspaper' },
    { id: 'activity', href: '/admin/activity?category=system', label: 'System Events', planned:true },
    { id: 'index', href: '/newspaper', label: 'Back To Game' },
  ] },
] as const;

type AdminLink = typeof groups[number]['links'][number];
export type AdminSection = AdminLink['id'];

export default function AdminSidebar({ active }: { active: AdminSection }) {
  return <aside className="admin-sidebar" aria-label="Administration sections"><div className="admin-sidebar-heading"><span>IRONCLAD</span><strong>STAFF PANEL</strong></div><a className="admin-back-link" href="/newspaper">› Back To Game</a><nav>{groups.map(group => <section key={group.label} className="admin-menu-group"><h2>{group.label}</h2>{group.links.map((link,index)=><a key={`${link.href}-${index}`} href={link.href} className={`${active===link.id?'active ':''}${'planned' in link&&link.planned?'admin-planned-link':''}`}><span aria-hidden="true">›</span>{link.label}{'planned' in link&&link.planned&&<b>SETUP</b>}</a>)}</section>)}</nav><div className="admin-sidebar-note"><b>Staff Online:</b><strong><i /> OWNER</strong><small>Explicit permissions active</small></div></aside>;
}
