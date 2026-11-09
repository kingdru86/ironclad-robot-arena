import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {getChatGPTUser} from '../../../chatgpt-auth';
import {getPlayerAccount} from '../../../../lib/player-account';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers});
const action=z.object({action:z.enum(['request','accept','decline','remove']),callsign:z.string().trim().min(3).max(18)}).strict();
async function context(){
 const user=await getChatGPTUser();
 if(!user)return {error:json({error:'Sign in to manage friends.'},401)};
 if(!env.DB)return {error:json({error:'Friends unavailable.'},503)};
 const account=await getPlayerAccount(user.userId);
 if(!account)return {error:json({error:'Register a pilot before adding friends.'},409)};
 return {userId:user.userId,db:env.DB};
}
export async function GET(){
 const c=await context();if('error'in c)return c.error;
 try{
  const rows=await c.db.prepare(`SELECT f.requester_id,f.receiver_id,f.status,f.updated_at,
    CASE WHEN f.requester_id=? THEN receiver.callsign ELSE requester.callsign END AS callsign,
    CASE WHEN f.requester_id=? THEN 'outgoing' ELSE 'incoming' END AS direction,
    CASE WHEN f.requester_id=? THEN receiver_presence.last_seen ELSE requester_presence.last_seen END AS lastSeen
    FROM social_friendships f
    JOIN player_accounts requester ON requester.user_id=f.requester_id
    JOIN player_accounts receiver ON receiver.user_id=f.receiver_id
    LEFT JOIN player_presence requester_presence ON requester_presence.user_id=f.requester_id
    LEFT JOIN player_presence receiver_presence ON receiver_presence.user_id=f.receiver_id
    WHERE f.requester_id=? OR f.receiver_id=? ORDER BY f.updated_at DESC LIMIT 100`)
   .bind(c.userId,c.userId,c.userId,c.userId,c.userId).all<any>();
  const now=Date.now();
  return json({friends:rows.results.map(f=>({callsign:f.callsign,status:f.status,direction:f.direction,
   online:f.lastSeen?now-new Date(f.lastSeen).getTime()<120000:false,updatedAt:f.updated_at}))});
 }catch{return json({error:'Friends could not be loaded.'},503);}
}
export async function POST(request:Request){
 const c=await context();if('error'in c)return c.error;
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 let body:z.infer<typeof action>;
 try{const raw=await request.text();if(raw.length>256)return json({error:'Request too large.'},413);body=action.parse(JSON.parse(raw));}
 catch{return json({error:'Choose a pilot and friend action.'},400);}
 try{
  const other=await c.db.prepare('SELECT user_id FROM player_accounts WHERE callsign=? COLLATE NOCASE').bind(body.callsign).first<{user_id:string}>();
  if(!other)return json({error:'Pilot not found.'},404);
  if(other.user_id===c.userId)return json({error:'You cannot add yourself.'},400);
  const now=new Date().toISOString();
  if(body.action==='request'){
   const result=await c.db.prepare(`INSERT INTO social_friendships(requester_id,receiver_id,status,created_at,updated_at)
     SELECT ?,?,'pending',?,? WHERE NOT EXISTS
     (SELECT 1 FROM social_friendships WHERE (requester_id=? AND receiver_id=?) OR (requester_id=? AND receiver_id=?))
     ON CONFLICT(requester_id,receiver_id) DO NOTHING`)
    .bind(c.userId,other.user_id,now,now,c.userId,other.user_id,other.user_id,c.userId).run();
   if(!result.meta.changes)return json({error:'Friend request or friendship already exists.'},409);
   return json({message:'Friend request sent.'},201);
  }
  if(body.action==='accept'){
   const changed=await c.db.prepare(`UPDATE social_friendships SET status='accepted',updated_at=?
    WHERE requester_id=? AND receiver_id=? AND status='pending'`).bind(now,other.user_id,c.userId).run();
   if(!changed.meta.changes)return json({error:'No incoming friend request.'},409);
   return json({message:'Friend request accepted.'});
  }
  if(body.action==='decline'){
   const changed=await c.db.prepare(`DELETE FROM social_friendships WHERE requester_id=? AND receiver_id=? AND status='pending'`)
    .bind(other.user_id,c.userId).run();
   if(!changed.meta.changes)return json({error:'No incoming request.'},409);
   return json({message:'Friend request declined.'});
  }
  const changed=await c.db.prepare(`DELETE FROM social_friendships WHERE (requester_id=? AND receiver_id=?) OR (requester_id=? AND receiver_id=?)`)
   .bind(c.userId,other.user_id,other.user_id,c.userId).run();
  if(!changed.meta.changes)return json({error:'Friendship not found.'},404);
  return json({message:'Friend removed or request withdrawn.'});
 }catch(e){console.error('Friend action failed',e instanceof Error?e.message:'unknown');return json({error:'Friend action failed.'},503);}
}
