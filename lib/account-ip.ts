import { env } from 'cloudflare:workers';

function normalizedIp(value: string | null): string | null {
  if (!value || value.length > 45) return null;
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(value)) {
    const parts = value.split('.').map(Number);
    return parts.every(part => part <= 255) ? parts.join('.') : null;
  }
  // Cloudflare uses this shared address for cross-zone Worker requests; it is not a visitor IP.
  if (value.toLowerCase() === '2a06:98c0:3600::103') return null;
  return value.includes(':') && /^[0-9a-f:]+$/i.test(value) ? value.toLowerCase() : null;
}

export async function registrationIpHash(headers: Headers): Promise<string | null> {
  // Only Cloudflare's edge-provided address is accepted. Forwarded-For is user controllable.
  const ip = normalizedIp(headers.get('cf-connecting-ip'));
  const salt = (env as { ACCOUNT_IP_SALT?: string }).ACCOUNT_IP_SALT;
  if (!ip || !salt) return null;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`ironclad-account-ip:v1:${ip}`));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function claimLegacyAccountIp(userId: string, headers: Headers) {
  if (!env.DB) return;
  const hash = await registrationIpHash(headers);
  if (!hash) return;
  try {
    await env.DB.prepare('UPDATE player_accounts SET ip_hash=? WHERE user_id=? AND ip_hash IS NULL').bind(hash, userId).run();
  } catch {
    // Existing accounts retain access if another legacy account already claimed this shared IP.
  }
}
