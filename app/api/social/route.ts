import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {getChatGPTUser} from '../../chatgpt-auth';
import {getPlayerAccount} from '../../../lib/player-account';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers});
const channel=z.enum(['global','server','dm']);
const send=z.object({
 action:z.literal('send'),channel,body:z.string().trim().min(1).max(400),
 recipientCallsign:z.string().trim().min(3).max(18).optional()
}).strict();
const read=z.object({
 action:z.literal('read'),channel,
 recipientCallsign:z.string().trim().min(3).max(18).optional()
}).strict();
type MsgRow={id:string;scope:string;server_id:string|null;sender_id:string;recipient_id:string|null;body:string;created_at:string;callsign:string|null;recipient_callsign:string|null};
function publicMessage(m:MsgRow,userId:string){
 return {id:m.id,channel:m.scope,serverId:m.server_id,body:m.body,createdAt:m.created_at,
  from:m.callsign||'Unknown Pilot',to:m.recipient_callsign,
  mine:m.sender_id===userId};
}
async function context(){
 const user=await getChatGPTUser();
 if(!user)return {error:json({error:'Sign in to access the social network.'},401)};
 if(!env.DB)return {error:json({error:'Social network unavailable.'},503)};
 const account=await getPlayerAccount(user.userId);
 if(!account)return {error:json({error:'Complete pilot registration to use social features.'},409)};
 return {userId:user.userId,account,db:env.DB};
}
async function resolveRecipient(db:any,callsign:string){
 return db.prepare('SELECT user_id,callsign FROM player_accounts WHERE callsign=? COLLATE NOCASE').bind(callsign).first() as Promise<{user_id:string;callsign:string}|null>;
}
const cols=`m.id,m.scope,m.server_id,m.sender_id,m.recipient_id,m.body,m.created_at,p.callsign,
 p2.callsign AS recipient_callsign`;
const joins=`FROM social_messages m LEFT JOIN player_accounts p ON p.user_id=m.sender_id
 LEFT JOIN player_accounts p2 ON p2.user_id=m.recipient_id`;
export async function GET(request:Request){
 const ctx=await context();if('error'in ctx)return ctx.error;
 const {db,userId,account}=ctx;
 const url=new URL(request.url),scope=channel.safeParse(url.searchParams.get('channel')||'global');
 if(!scope.success)return json({error:'Unknown social channel.'},400);
 const channelName=scope.data;
 const recipientCallsign=url.searchParams.get('recipient')?.trim()||'';
 if(channelName==='server'&&!account.serverId)return json({error:'Select a server to join server chat.'},409);
 let target:{user_id:string;callsign:string}|null=null;
 if(channelName==='dm'&&recipientCallsign){
  if(!/^[a-z][a-z0-9_-]{2,17}$/i.test(recipientCallsign))return json({error:'Invalid pilot callsign.'},400);
  target=await resolveRecipient(db,recipientCallsign);
  if(!target)return json({error:'Pilot not found.'},404);
 }
 try{
  let rows:MsgRow[]=[];
  if(channelName==='global')
   rows=(await db.prepare(`SELECT ${cols} ${joins} WHERE m.scope='global' ORDER BY m.created_at_ms DESC,m.id DESC LIMIT 60`).all<MsgRow>()).results;
  else if(channelName==='server')
   rows=(await db.prepare(`SELECT ${cols} ${joins} WHERE m.scope='server' AND m.server_id=? ORDER BY m.created_at_ms DESC,m.id DESC LIMIT 60`).bind(account.serverId).all<MsgRow>()).results;
  else if(target)
   rows=(await db.prepare(`SELECT ${cols} ${joins} WHERE m.scope='dm'
   AND ((m.sender_id=? AND m.recipient_id=?) OR (m.sender_id=? AND m.recipient_id=?))
   ORDER BY m.created_at_ms DESC,m.id DESC LIMIT 60`).bind(userId,target.user_id,target.user_id,userId).all<MsgRow>()).results;
  else rows=(await db.prepare(`SELECT ${cols} ${joins} WHERE m.scope='dm' AND (m.sender_id=? OR m.recipient_id=?)
   ORDER BY m.created_at_ms DESC,m.id DESC LIMIT 60`).bind(userId,userId).all<MsgRow>()).results;
  const unread=(await db.prepare(`SELECT COUNT(*) AS count FROM social_messages m WHERE m.scope='dm' AND m.recipient_id=?
    AND m.created_at_ms>COALESCE((SELECT read_at_ms FROM social_read_state WHERE user_id=? AND channel='dm'),0)`)
   .bind(userId,userId).first<{count:number}>())?.count||0;
  return json({channel:channelName,messages:rows.reverse().map(m=>publicMessage(m,userId)),
   unreadMessages:unread,serverId:account.serverId,callsign:account.callsign,recipient:target?.callsign||null});
 }catch(e){console.error('Social message read failed',e instanceof Error?e.message:'unknown');return json({error:'Could not load social messages.'},503);}
}
export async function POST(request:Request){
 const ctx=await context();if('error'in ctx)return ctx.error;
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 let body:z.infer<typeof send>;
 try{const raw=await request.text();if(raw.length>1024)return json({error:'Message too long.'},413);
  body=send.parse(JSON.parse(raw));}catch{return json({error:'Enter a valid message (1–400 characters).'},400);}
 if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(body.body))return json({error:'Unsupported control characters.'},400);
 const {db,userId,account}=ctx;
 if(body.channel==='server'&&!account.serverId)return json({error:'Select a server first.'},409);
 if(body.channel==='dm'&&!body.recipientCallsign)return json({error:'Choose a pilot for private messaging.'},400);
 if(body.channel!=='dm'&&body.recipientCallsign)return json({error:'This channel has no private recipient.'},400);
 let recipient:null|{user_id:string;callsign:string}=null;
 if(body.channel==='dm'){
  recipient=await resolveRecipient(db,body.recipientCallsign!);
  if(!recipient)return json({error:'Pilot not found.'},404);
  if(recipient.user_id===userId)return json({error:'Choose a different pilot.'},400);
 }
 const nowMs=Date.now(),now=new Date(nowMs).toISOString(),id=crypto.randomUUID();
 try{
  const result=await db.prepare(`INSERT INTO social_messages(id,scope,server_id,sender_id,recipient_id,body,created_at,created_at_ms)
   SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS
   (SELECT 1 FROM social_messages WHERE sender_id=? AND created_at_ms>? LIMIT 1)`)
   .bind(id,body.channel,body.channel==='server'?account.serverId:null,userId,recipient?.user_id??null,body.body,now,nowMs,userId,nowMs-1800).run();
  if(!result.meta.changes)return json({error:'Sending too quickly. Try again in a moment.'},429);
  return json({message:{id,channel:body.channel,from:account.callsign,to:recipient?.callsign??null,body:body.body,createdAt:now,mine:true}},201);
 }catch(e){console.error('Social send failed',e instanceof Error?e.message:'unknown');return json({error:'Message could not be sent.'},503);}
}
export async function PATCH(request:Request){
 const ctx=await context();if('error'in ctx)return ctx.error;
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 try{
  const raw=await request.text();if(raw.length>256)return json({error:'Invalid read request.'},413);
  const body=read.parse(JSON.parse(raw));
  if(body.channel!=='dm')return json({acknowledged:true});
  const now=Date.now();
  await ctx.db.prepare(`INSERT INTO social_read_state(user_id,channel,read_at_ms) VALUES(?,'dm',?)
   ON CONFLICT(user_id,channel) DO UPDATE SET read_at_ms=MAX(social_read_state.read_at_ms,excluded.read_at_ms)`)
   .bind(ctx.userId,now).run();
  return json({acknowledged:true});
 }catch{return json({error:'Could not acknowledge messages.'},400);}
}
