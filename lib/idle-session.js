const COOKIE = 'ironclad_session';
export const IDLE_MS = 20 * 60 * 1000;
const PENDING_MS = 5 * 60 * 1000;
const noStore = { 'Cache-Control': 'private, no-store' };
const json = (body, status = 200) => Response.json(body, { status, headers: noStore });
const redirect = (target, cookie) => new Response(null, { status: 303, headers: { ...noStore, Location: target, ...(cookie ? { 'Set-Cookie': cookie } : {}) } });
const tokenFrom = request => (request.headers.get('cookie') || '').split(';').map(v => v.trim()).find(v => v.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
const digest = async token => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))).map(v => v.toString(16).padStart(2,'0')).join('');
const cookieFor = (token, secure) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure ? '; Secure' : ''}`;
const clearCookie = secure => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
const withIdentity = (request, userId, email) => { const headers = new Headers(request.headers); headers.set('oai-authenticated-user-id', userId); headers.set('oai-authenticated-user-email', email); return new Request(request, { headers }); };
const withoutIdentity = request => { const headers = new Headers(request.headers); for(const key of ['oai-authenticated-user-id','oai-authenticated-user-email','oai-authenticated-user-full-name','oai-authenticated-user-full-name-encoding'])headers.delete(key); return new Request(request,{headers}); };

// Runs before every application route. Polling and ordinary requests never renew activity.
export async function sessionGate(request, db, next, now = Date.now(), localDemo = false) {
  const url = new URL(request.url), path = url.pathname;
  if (['/signin-with-chatgpt','/signout-with-chatgpt','/callback'].includes(path)) return next();
  const credentialRoute = ['/api/credentials/register','/api/credentials/login'].includes(path);
  const publicPage = ['/','/actives','/hall-of-fame','/hall-of-fame/discoveries','/login','/signup','/forgot-password'].includes(path) || path.startsWith('/robots/');
  // The internal route verifies GitHub's signed OIDC identity itself.
  const publicApi = path === '/api/hall-of-fame' || path === '/api/internal/agency-tick';
  const sessionRoute = path.startsWith('/session/') || path === '/api/session';
  const protectedRoute = !credentialRoute && !publicApi && (path.startsWith('/api/') || (!publicPage && !path.includes('.') && !path.startsWith('/_')));
  if (!sessionRoute && !protectedRoute && !publicPage && !credentialRoute) return next();
  if (!db) return json({ error: 'Session service unavailable.' },503);
  const providerUser = request.headers.get('oai-authenticated-user-id');
  let user = providerUser;
  const demo = localDemo && user === 'ironclad-local-demo';
  const token = tokenFrom(request);
  if (!sessionRoute && !protectedRoute && !token) return next(withoutIdentity(request));
  const hash = token && /^[a-f0-9]{64}$/.test(token) ? await digest(token) : null;
  const row = hash ? await db.prepare('SELECT * FROM player_sessions WHERE token_hash=?').bind(hash).first() : null;
  let valid = row && !row.revoked && now - row.last_activity < IDLE_MS && ((row.auth_method === 'password') || (row.user_id === user && user));
  let authenticatedRequest = request;
  if (valid && row.auth_method === 'password') {
    const credential = await db.prepare('SELECT email FROM player_credentials WHERE user_id=?').bind(row.user_id).first();
    if (!credential) valid = false;
    else { user = row.user_id; authenticatedRequest = withIdentity(request, user, credential.email); }
  }
  const revoke = async () => { if(hash) await db.prepare('UPDATE player_sessions SET revoked=1 WHERE token_hash=?').bind(hash).run(); };
  if(path === '/session/logout' || path === '/session/begin') {
    if(request.method !== 'GET')return json({error:'Method not allowed.'},405);
    await revoke();
    if(path === '/session/logout')return redirect(demo || (row?.auth_method === 'password' && !providerUser) ? '/' : '/signout-with-chatgpt?return_to=%2F',clearCookie(url.protocol==='https:'));
    // The provider must first remove its identity. A challenge is issued only on
    // a request without that identity, so an expired identity cannot renew itself.
    if(user && !demo) return redirect('/signout-with-chatgpt?return_to=%2Fsession%2Fbegin');
    await db.prepare('DELETE FROM player_sessions WHERE revoked=1 OR (user_id IS NULL AND created_at<=?) OR (user_id IS NOT NULL AND last_activity<=?)').bind(now-PENDING_MS,now-IDLE_MS).run();
    const bytes=crypto.getRandomValues(new Uint8Array(32));
    const fresh=Array.from(bytes).map(v=>v.toString(16).padStart(2,'0')).join('');
    await db.prepare('INSERT INTO player_sessions(token_hash,user_id,last_activity,created_at,revoked) VALUES (?,NULL,?,?,0)').bind(await digest(fresh),now,now).run();
    if(demo){
      await db.prepare('UPDATE player_sessions SET user_id=? WHERE token_hash=?').bind(user,await digest(fresh)).run();
      return redirect('/play',cookieFor(fresh,url.protocol==='https:'));
    }
    return redirect('/signin-with-chatgpt?return_to=%2Fsession%2Fcomplete',cookieFor(fresh,url.protocol==='https:'));
  }
  if(path === '/session/complete') {
    if(request.method !== 'GET')return json({error:'Method not allowed.'},405);
    if(!user || !row || row.revoked || row.user_id !== null || now-row.created_at >= PENDING_MS) return redirect('/session/begin');
    const result=await db.prepare('UPDATE player_sessions SET user_id=?,last_activity=? WHERE token_hash=? AND user_id IS NULL AND revoked=0').bind(user,now,hash).run();
    return result.meta.changes ? redirect('/play') : redirect('/session/begin');
  }
  if(!valid) {
    if(row && now-row.last_activity >= IDLE_MS)await revoke();
    if(!protectedRoute && !sessionRoute) return next(withoutIdentity(request));
    return path.startsWith('/api/') ? json({error:'Session expired. Sign in again.',code:'SESSION_EXPIRED'},401) : redirect('/login');
  }
  if(path === '/api/session') {
    if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
    if(request.method === 'POST') {
      if(request.headers.get('Origin') !== url.origin)return json({error:'Origin mismatch.'},403);
      // Atomic cutoff prevents a late activity request from reviving an expired session.
      await db.prepare('UPDATE player_sessions SET last_activity=MAX(last_activity,?) WHERE token_hash=? AND user_id=? AND revoked=0 AND last_activity>?').bind(now,hash,user,now-IDLE_MS).run();
      const updated=await db.prepare('SELECT last_activity FROM player_sessions WHERE token_hash=? AND user_id=? AND revoked=0 AND last_activity>?').bind(hash,user,now-IDLE_MS).first();
      if(!updated)return json({error:'Session expired.',code:'SESSION_EXPIRED'},401);
      return json({lastActivity:updated.last_activity,serverNow:now,expiresAt:updated.last_activity+IDLE_MS});
    }
    return json({lastActivity:row.last_activity,serverNow:now,expiresAt:row.last_activity+IDLE_MS});
  }
  return next(authenticatedRequest);
}
