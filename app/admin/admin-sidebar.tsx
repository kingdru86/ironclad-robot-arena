const groups = [
  { label: 'General', links: [
    { id: 'index', href: '/admin', label: 'Index' },
    { id: 'settings', href: '/admin/settings', label: 'Basic Settings', planned:true },
    { id: 'announcements', href: '/admin/announcements', label: 'Add Announcement' },
  ] },
  { label: 'Staff Roles', links: [
    { id: 'users', href: '/admin/users#staff', label: 'View Staff Roles', planned:true },
    { id: 'users', href: '/admin/users#staff-access', label: 'Grant Staff Access', planned:true },
  ] },
  { label: 'Users', links: [
    { id: 'users', href: '/admin/users?type=players', label: 'Player Directory' },
    { id: 'users', href: '/admin/users?type=ai', label: 'AI Bot Directory' },
    { id: 'users', href: '/admin/users?create=1#admin-user-create', label: 'Create User (setup)' },
    { id: 'users', href: '/admin/users', label: 'Edit User (details)' },
    { id: 'users', href: '/admin/users#inventory', label: 'Edit User Inventory', planned:true },
    { id: 'users', href: '/admin/users#stats', label: 'Edit Stats & Equipment', planned:true },
    { id: 'users', href: '/admin/users#ai-behavior', label: 'AI Behavior Settings', planned:true },
  ] },
  { label: 'Items', links: [
    { id: 'items', href: '/admin/items', label: 'Item Operations' },
    { id: 'items', href: '/admin/items#new', label: 'Create New Item', planned:true },
    { id: 'items', href: '/admin/items#edit', label: 'Edit Item', planned:true },
    { id: 'items', href: '/admin/items#types', label: 'Item Types & Rarities', planned:true },
    { id: 'items', href: '/admin/items', label: 'Controlled Test Grant' },
  ] },
  { label: 'Logs', links: [
    { id: 'activity', href: '/admin/activity', label: 'Player Activity' },
    { id: 'activity', href: '/admin/activity#economy', label: 'Economy Logs', planned:true },
    { id: 'activity', href: '/admin/activity#bank', label: 'Bank Transfer Logs', planned:true },
    { id: 'activity', href: '/admin/activity#items', label: 'Item Transfer Logs', planned:true },
    { id: 'activity', href: '/admin/activity', label: 'Administrator Logs' },
  ] },
  { label: 'World Management', links: [
    { id: 'hall-of-fame', href: '/admin/hall-of-fame', label: 'Hall Of Fame' },
    { id: 'servers', href: '/admin/wastelands', label: 'Wastelands Management' },
    { id: 'items', href: '/admin/items#enemies', label: 'Enemies & Bosses', planned:true },
    { id: 'items', href: '/admin/items#shops', label: 'Shops & Stock', planned:true },
    { id: 'settings', href: '/admin/settings#areas', label: 'Explore Areas', planned:true },
    { id: 'settings', href: '/admin/settings#rounds', label: 'Round Control', planned:true },
  ] },
  { label: 'Special', links: [
    { id: 'announcements', href: '/admin/announcements#newspaper', label: 'Edit Newspaper' },
    { id: 'activity', href: '/admin/activity#system', label: 'System Events', planned:true },
    { id: 'index', href: '/newspaper', label: 'Back To Game' },
  ] },
] as const;

type AdminLink = typeof groups[number]['links'][number];
export type AdminSection = AdminLink['id'];

export default function AdminSidebar({ active }: { active: AdminSection }) {
  return <aside className="admin-sidebar" aria-label="Administration sections"><div className="admin-sidebar-heading"><span>IRONCLAD</span><strong>STAFF PANEL</strong></div><a className="admin-back-link" href="/newspaper">› Back To Game</a><nav>{groups.map(group => <section key={group.label} className="admin-menu-group"><h2>{group.label}</h2>{group.links.map((link,index)=>'planned' in link&&link.planned?<span key={`${link.href}-${index}`} className="admin-planned-link"><i aria-hidden="true">›</i>{link.label}<b>PLANNED</b></span>:<a key={`${link.href}-${index}`} href={link.href} className={active===link.id?'active':''}><span aria-hidden="true">›</span>{link.label}</a>)}</section>)}</nav><div className="admin-sidebar-note"><b>Staff Online:</b><strong><i /> OWNER</strong><small>Explicit permissions active</small></div></aside>;
}
