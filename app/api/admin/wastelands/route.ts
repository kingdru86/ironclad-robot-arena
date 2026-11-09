import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { getChatGPTUser } from '../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../lib/admin';
import { getServers } from '../../../../lib/servers';
import { adminAuditStatement } from '../../../../lib/admin-audit';
import { wastelandKinds,wastelandRegions,wastelandVisibility,wastelandRevealModes,wastelandResets } from '../../../../lib/wastelands';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers});
const create=z.object({
 serverId:z.string().min(3).max(32),
 name:z.string().trim().min(3).max(80),
 description:z.string().trim().min(5).max(600),
 region:z.enum(wastelandRegions),
 kind:z.enum(wastelandKinds),
 minimumLevel:z.number().int().min(1).max(70),
 discoveryChance:z.number().int().min(1).max(10000),
 revealMode:z.enum(wastelandRevealModes),
 resetMode:z.enum(wastelandResets),
}).strict();
const modify=z.object({id:z.string().uuid(),visibility:z.enum(wastelandVisibility),
 revealMode:z.enum(wastelandRevealModes).optional()}).strict();
async function access(){
 const user=await getChatGPTUser();
 if(!user)return {error:json({error:'Sign in to manage Wastelands.'},401)};
 if(!hasAdminPermission(user.userId,'manage_servers'))return {error:json({error:'World-management permission required.'},403)};
 if(!env.DB)return {error:json({error:'World database unavailable.'},503)};
 return {user};
}
export async function GET(){
 const a=await access();if('error'in a)return a.error;
 try{
  const locations=await env.DB!.prepare(`SELECT l.id,l.server_id AS serverId,l.name,l.description,l.region,l.kind,
    l.minimum_level AS minimumLevel,l.discovery_chance AS discoveryChance,l.reveal_mode AS revealMode,
    l.reset_mode AS resetMode,l.visibility,d.callsign AS firstCallsign,d.character_name AS firstCharacter,
    d.discovered_at AS firstAt FROM wasteland_locations l
    LEFT JOIN wasteland_discoveries d ON d.location_id=l.id ORDER BY l.created_at DESC LIMIT 150`).all<any>();
  return json({locations:locations.results});
 }catch{return json({error:'Unable to read Wastelands locations. Run migration 0029 first.'},503);}
}
export async function POST(request:Request){
 const a=await access();if('error'in a)return a.error;
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 let data:z.infer<typeof create>;
 try{const raw=await request.text();if(raw.length>2048)return json({error:'Request too large.'},413);data=create.parse(JSON.parse(raw));}
 catch{return json({error:'Invalid Wastelands location fields.'},400);}
 if(!(await getServers()).some(s=>s.id===data.serverId))return json({error:'Select an active server.'},400);
 const id=crypto.randomUUID(),now=new Date().toISOString();
 try{
  await env.DB!.batch([
   env.DB!.prepare(`INSERT INTO wasteland_locations(id,server_id,name,region,kind,description,minimum_level,
     discovery_chance,visibility,reveal_mode,reset_mode,created_at,updated_at,created_by)
     VALUES(?,?,?,?,?,?,?,?, 'draft',?,?,?,?,?)`)
    .bind(id,data.serverId,data.name,data.region,data.kind,data.description,data.minimumLevel,data.discoveryChance,
      data.revealMode,data.resetMode,now,now,a.user!.userId),
   adminAuditStatement(env.DB,{actorUserId:a.user!.userId,action:'wasteland.location.create',targetType:'wasteland_location',
    targetId:id,worldId:data.serverId,summary:'Created draft Wastelands location: '+data.name,occurredAt:now})
  ]);
  return json({id,visibility:'draft',message:'Location created as draft. Publish after reviewing.'},201);
 }catch(e){console.error('Wasteland create error',e instanceof Error?e.message:'unknown');return json({error:'Unable to create location.'},503);}
}
export async function PATCH(request:Request){
 const a=await access();if('error'in a)return a.error;
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 let data:z.infer<typeof modify>;
 try{const raw=await request.text();if(raw.length>512)return json({error:'Request too large.'},413);data=modify.parse(JSON.parse(raw));}
 catch{return json({error:'Invalid publishing action.'},400);}
 const previous=await env.DB!.prepare('SELECT id,server_id,name,visibility FROM wasteland_locations WHERE id=?').bind(data.id).first<{id:string;server_id:string;name:string;visibility:string}>();
 if(!previous)return json({error:'Location not found.'},404);
 const now=new Date().toISOString();
 try{
  const results=await env.DB!.batch([
   env.DB!.prepare(`UPDATE wasteland_locations SET visibility=?,reveal_mode=COALESCE(?,reveal_mode),updated_at=? WHERE id=?`)
    .bind(data.visibility,data.revealMode??null,now,data.id),
   adminAuditStatement(env.DB,{actorUserId:a.user!.userId,action:'wasteland.location.update',targetType:'wasteland_location',
    targetId:data.id,worldId:previous.server_id,summary:'Updated '+previous.name+' from '+previous.visibility+' to '+data.visibility,occurredAt:now})
  ]);
  if(!results[0].meta.changes)return json({error:'Location was not updated.'},409);
  return json({id:data.id,visibility:data.visibility,message:'Location updated.'});
 }catch{return json({error:'Unable to update location.'},503);}
}
