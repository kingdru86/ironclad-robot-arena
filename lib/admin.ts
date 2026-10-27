import { env } from 'cloudflare:workers';

export function isAdministrator(userId: string) {
  return (env.ADMIN_USER_IDS || '').split(',').map(value => value.trim()).filter(Boolean).includes(userId);
}
