export const PASSWORD_ITERATIONS = 600_000;
const encoder = new TextEncoder();
const hex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
const fromHex = (value: string) => new Uint8Array(value.match(/.{2}/g)?.map(byte => Number.parseInt(byte, 16)) ?? []);

export function normalizeUsername(value: unknown): string | null {
  return typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_-]{2,17}$/.test(value) ? value.toLowerCase() : null;
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function validPassword(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 15 && value.length <= 128 && encoder.encode(value).length <= 256;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  // Production Workers cap each PBKDF2 operation at 100,000 iterations.
  // Chain bounded operations so the stored work factor remains 600,000.
  let input = encoder.encode(password);
  let remaining = iterations;
  let stage = 0;
  while (remaining > 0) {
    const stageIterations = Math.min(remaining, 100_000);
    const stageSalt = stage === 0 ? salt : new Uint8Array([...salt, stage >>> 24, stage >>> 16 & 255, stage >>> 8 & 255, stage & 255]);
    const key = await crypto.subtle.importKey('raw', input, 'PBKDF2', false, ['deriveBits']);
    input = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new Uint8Array(stageSalt).buffer as ArrayBuffer, iterations: stageIterations, hash: 'SHA-256' }, key, 256));
    remaining -= stageIterations;
    stage++;
  }
  return input;
}

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt: hex(salt), hash: hex(await derive(password, salt, PASSWORD_ITERATIONS)), iterations: PASSWORD_ITERATIONS };
}

export async function verifyPassword(password: string, salt: string, hash: string, iterations: number): Promise<boolean> {
  if (!validPassword(password) || !/^[a-f0-9]{32}$/.test(salt) || !/^[a-f0-9]{64}$/.test(hash) || iterations < 100_000 || iterations > 2_000_000) return false;
  const actual = await derive(password, fromHex(salt), iterations);
  const expected = fromHex(hash);
  let different = 0;
  for (let i = 0; i < expected.length; i++) different |= actual[i] ^ expected[i];
  return different === 0;
}

export async function newPasswordSession(secure: boolean) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(token))));
  return { tokenHash, cookie: `ironclad_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure ? '; Secure' : ''}` };
}

export async function attemptKey(ipHash: string, identifier: string) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(`ironclad-login:v1:${ipHash}:${identifier}`))));
}
