import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { getChatGPTUser } from '../../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../../lib/admin';
import { adminAuditStatement } from '../../../../../lib/admin-audit';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const command=z.object({locationId:z.string().uuid(),requestId:z.string().uuid(),confirmed:z.literal(true)}).strict();

export async function POST(request:Request){
 const user=await getChatGPTUser();
 if(!user)return json({error:'Sign in to manage Wastelands.'},401);
 if(!hasAdminPermission(user.userId,'manage_servers'))return json({error:'Wastelands management permission required.'},403);
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 if(!env.DB)return json({error:'World database unavailable.'},503);
 let body:z.infer<typeof command>;
 try{const raw=await request.text();if(raw.length>256)return json({error:'Request too large.'},413);body=command.parse(JSON.parse(raw));}
 catch{return json({error:'Confirm a valid manual reset.'},400);}
 try{
  const location=await env.DB.prepare(`SELECT id,server_id AS serverId,name FROM wasteland_locations
   WHERE id=? AND kind IN ('raider-camp','dungeon') AND reset_mode='manual' AND visibility='published'`)
   .bind(body.locationId).first<{id:string;serverId:string;name:string}>();
  if(!location)return json({error:'Published manual-reset camp or dungeon not found.'},404);
  const now=new Date().toISOString(),eventKey='manual-reset:'+location.id+':'+body.requestId;
  const results=await env.DB.batch([
   env.DB.prepare(`INSERT INTO wasteland_world_events(event_key,server_id,location_id,event_type,title,body,occurred_at)
    VALUES(?,?,?,'manual_reset','Manual replay reset','A new clear cycle was opened by staff.',?)
    ON CONFLICT(event_key) DO NOTHING`).bind(eventKey,location.serverId,location.id,now),
   adminAuditStatement(env.DB,{actorUserId:user.userId,action:'wasteland.location.manual_reset',targetType:'wasteland_location',targetId:location.id,
    worldId:location.serverId,summary:'Opened a new manual clear cycle for '+location.name,occurredAt:now,requirePreviousChange:true}),
  ]);
  return json({locationId:location.id,resetAt:now,applied:Boolean(results[0].meta.changes)});
 }catch(error){console.error('Wasteland manual reset failed',error instanceof Error?error.message:'unknown');return json({error:'Unable to reset this location safely.'},503);}
}
