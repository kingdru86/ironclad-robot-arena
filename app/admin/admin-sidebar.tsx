const groups = [
  { label: 'General', links: [
    { id: 'index', href: '/admin', label: 'Index' },
    { id: 'settings', href: '/admin/settings', label: 'Basic Settings' },
    { id: 'announcements', href: '/admin/announcements', label: 'Add Announcement' },
    { id: 'servers', href: '/admin#servers', label: 'Server Registry' },
  ] },
  { label: 'Staff Roles', links: [
    { id: 'users', href: '/admin/users#staff', label: 'View Staff Roles' },
    { id: 'users', href: '/admin/users#staff-access', label: 'Grant Staff Access' },
  ] },
  { label: 'Users', links: [
    { id: 'users', href: '/admin/users', label: 'Player Directory' },
    { id: 'users', href: '/admin/users#new', label: 'Create New User' },
    { id: 'users', href: '/admin/users#edit', label: 'Edit User' },
    { id: 'users', href: '/admin/users#inventory', label: 'View User Inventory' },
    { id: 'users', href: '/admin/users#reports', label: 'Player Reports' },
  ] },
  { label: 'Items', links: [
    { id: 'items', href: '/admin/items', label: 'Equipment Catalog' },
    { id: 'items', href: '/admin/items#new', label: 'Create New Item' },
    { id: 'items', href: '/admin/items#edit', label: 'Edit Item' },
    { id: 'items', href: '/admin/items#types', label: 'Item Types & Rarities' },
    { id: 'items', href: '/admin/items#give', label: 'Give Item To User' },
  ] },
  { label: 'Logs', links: [
    { id: 'activity', href: '/admin/activity#combat', label: 'Combat Logs' },
    { id: 'activity', href: '/admin/activity#economy', label: 'Economy Logs' },
    { id: 'activity', href: '/admin/activity#bank', label: 'Bank Transfer Logs' },
    { id: 'activity', href: '/admin/activity#items', label: 'Item Transfer Logs' },
    { id: 'activity', href: '/admin/activity', label: 'Administrator Logs' },
  ] },
  { label: 'World Management', links: [
    { id: 'servers', href: '/admin#servers', label: 'Game Servers' },
    { id: 'hall-of-fame', href: '/admin/hall-of-fame', label: 'Hall Of Fame' },
    { id: 'items', href: '/admin/items#enemies', label: 'Enemies & Bosses' },
    { id: 'items', href: '/admin/items#shops', label: 'Shops & Stock' },
    { id: 'settings', href: '/admin/settings#areas', label: 'Explore Areas' },
    { id: 'settings', href: '/admin/settings#rounds', label: 'Round Control' },
  ] },
  { label: 'Special', links: [
    { id: 'announcements', href: '/admin/announcements#newspaper', label: 'Edit Newspaper' },
    { id: 'activity', href: '/admin/activity#system', label: 'System Events' },
    { id: 'index', href: '/newspaper', label: 'Back To Game' },
  ] },
] as const;

type AdminLink = typeof groups[number]['links'][number];
export type AdminSection = AdminLink['id'];

export default function AdminSidebar({ active }: { active: AdminSection }) {
  return <aside className="admin-sidebar" aria-label="Administration sections"><div className="admin-sidebar-heading"><span>IRONCLAD</span><strong>STAFF PANEL</strong></div><a className="admin-back-link" href="/newspaper">› Back To Game</a><nav>{groups.map(group => <section key={group.label} className="admin-menu-group"><h2>{group.label}</h2>{group.links.map((link, index) => <a key={`${link.href}-${index}`} href={link.href} className={active === link.id ? 'active' : ''}><span aria-hidden="true">›</span>{link.label}</a>)}</section>)}</nav><div className="admin-sidebar-note"><b>Staff Online:</b><strong><i /> ADMINISTRATOR</strong><small>System operational</small></div></aside>;
}
