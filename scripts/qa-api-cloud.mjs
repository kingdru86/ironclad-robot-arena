/** Authenticated QA request from Codex Cloud. IRONCLAD_QA_PASSWORD is a Personal vault value. */
import { readFileSync } from 'node:fs';

const origin = 'https://ironclad-robot-arena.drewpeters1986.chatgpt.site';
const endpoint = process.argv[2] ?? '/api/builds?serverId=vanguard';
const bodyFile = process.argv[3];
if (!endpoint.startsWith('/api/') || endpoint.startsWith('//') || endpoint.includes('\\')) throw Error('Invalid API path.');
const target = new URL(endpoint, origin);
if (target.origin !== origin || !target.pathname.startsWith('/api/')) throw Error('API path must remain on the Ironclad Site.');
const password = process.env.IRONCLAD_QA_PASSWORD;
if (!password) throw Error('IRONCLAD_QA_PASSWORD is missing from this Codex environment.');

const login = await fetch(`${origin}/api/credentials/login`, {
  method: 'POST', redirect: 'manual',
  headers: { 'Content-Type': 'application/json', Origin: origin },
  body: JSON.stringify({ identifier: 'codexqa1129', password }),
});
if (login.status !== 200) throw Error(`QA login failed: HTTP ${login.status}.`);
const cookie = login.headers.get('set-cookie')?.split(';', 1)[0];
if (!cookie) throw Error('QA login did not return a session cookie.');
const options = { redirect: 'manual', headers: { Cookie: cookie, Origin: origin } };
if (bodyFile) {
  const body = readFileSync(bodyFile, 'utf8');
  JSON.parse(body);
  options.method = 'POST';
  options.headers['Content-Type'] = 'application/json';
  options.body = body;
}
const response = await fetch(target, options);
console.log(`HTTP ${response.status}`);
console.log(await response.text());
if (response.status >= 400) process.exitCode = 1;
