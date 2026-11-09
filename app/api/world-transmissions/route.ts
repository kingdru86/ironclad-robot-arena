import { env } from 'cloudflare:workers';
import { getSelectedServerId } from '../../../lib/server-saves';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
export async function GET(request:Request){
 const userId=request.headers.get('oai-authenticated-user-id');
 if(!userId)return json({error:'Sign in to receive transmissions.'},401);
 if(!env.DB)return json({error:'Transmission service unavailable.'},503);
 try{
  const serverId=await getSelectedServerId(userId);
  if(!serverId)return json({error:'Choose a server first.'},409);
  const latest=await env.DB.prepare(`SELECT event_key AS id,title,body,occurred_at AS occurredAt
   FROM wasteland_world_events WHERE server_id=? ORDER BY occurred_at DESC,event_key DESC LIMIT 1`).bind(serverId).first<any>();
  return json({serverId,event:latest||null});
 }catch{return json({error:'Could not receive world transmissions.'},503);}
}
