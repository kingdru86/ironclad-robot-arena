import { env } from 'cloudflare:workers';

export const adminPermissions = ['access_admin','view_accounts','moderate_accounts','review_logs','manage_servers','manage_announcements','manage_items','grant_items','manage_hall','manage_settings','manage_staff'] as const;
export type AdminPermission = typeof adminPermissions[number];
export type AdminRole = 'owner';

export function getAdminRole(userId:string):AdminRole|null {
  const listed=(env.ADMIN_USER_IDS || '').split(',').map(value=>value.trim()).filter(Boolean).includes(userId);
  const owner=Boolean(userId && env.ADMIN_OWNER_USER_ID?.trim() === userId);
  return listed || owner ? 'owner' : null;
}

export function hasAdminPermission(userId:string,permission:AdminPermission) {
  // ADMIN_USER_IDS is the established owner allowlist. No lower staff role is
  // enabled until its explicit grants and assignment authority are approved.
  return getAdminRole(userId)==='owner'&&adminPermissions.includes(permission);
}

export function isAdministrator(userId: string) {
  return hasAdminPermission(userId,'access_admin');
}
