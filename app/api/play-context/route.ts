import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import { getPlayerAccount } from '../../../lib/player-account';
import { getPlayableServer } from '../../../lib/servers';
import { validPilot, validDestination } from '../../../lib/play-context';
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'Sign in required.'},401);
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required.'},415);
 if(!env.DB)return json({error:'Selection service unavailable.'},503);
 try{
  const raw=await request.text();if(raw.length>512)return json({error:'Request too large.'},413);
  let body;try{body=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}
  if(!body || !validPilot(body.pilot)||!validDestination(body.destination))return json({error:'Choose a valid character and destination.'},400);
  const account=await getPlayerAccount(user.userId),server=await getPlayableServer(account?.serverId);
  if(!server||body.serverId!==server.id)return json({error:'Server selection changed. Select your server again.'},409);
  const saved=await env.DB.prepare('SELECT payload FROM server_robot_saves WHERE user_id=? AND server_id=?').bind(user.userId,server.id).first<{payload:string}>();
  if(saved && !JSON.parse(saved.payload)?.[body.pilot])return json({error:'Character unavailable.'},409);
  // No save means one of the three established starter slots. Existing first-load
  // initialization creates the same roster; selection never generates gear.
  const result=await env.DB.prepare(`INSERT INTO player_play_context (user_id,server_id,pilot,destination,updated_at)
   SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM player_accounts WHERE user_id=? AND server_id=?)
   ON CONFLICT(user_id,server_id) DO UPDATE SET pilot=excluded.pilot,destination=excluded.destination,updated_at=excluded.updated_at`).bind(user.userId,server.id,body.pilot,body.destination,new Date().toISOString(),user.userId,server.id).run();
  if(!result.meta.changes)return json({error:'Server selection changed. Try again.'},409);
  return json({destination:'/'+body.destination,pilot:body.pilot});
 }catch{return json({error:'Could not save character selection. Retry.'},503);}
}
