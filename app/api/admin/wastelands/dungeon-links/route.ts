import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { getChatGPTUser } from '../../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../../lib/admin';
import { adminAuditStatement } from '../../../../../lib/admin-audit';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const save=z.object({sourceLocationId:z.string().uuid(),targetLocationId:z.string().uuid(),
 chanceBasisPoints:z.number().int().min(1).max(9999).nullable(),enabled:z.boolean(),
 revision:z.number().int().min(1).nullable()}).strict()
 .refine(value=>value.sourceLocationId!==value.targetLocationId&&(!value.enabled||value.chanceBasisPoints!==null));
async function access(){
 const user=await getChatGPTUser();
 if(!user)return {error:json({error:'Sign in to manage Wastelands.'},401)};
 if(!hasAdminPermission(user.userId,'manage_servers'))return {error:json({error:'Wastelands management permission required.'},403)};
 if(!env.DB)return {error:json({error:'World database unavailable.'},503)};
 return {user,db:env.DB};
}
export async function GET(){
 const a=await access();if('error'in a)return a.error;
 try{
  const rows=await a.db.prepare(`SELECT k.id,k.source_location_id AS sourceLocationId,k.target_location_id AS targetLocationId,
   k.server_id AS serverId,s.name AS sourceName,t.name AS targetName,k.chance_basis_points AS chanceBasisPoints,
   k.enabled,k.revision FROM wasteland_dungeon_links k
   JOIN wasteland_locations s ON s.id=k.source_location_id JOIN wasteland_locations t ON t.id=k.target_location_id
   ORDER BY k.created_at DESC LIMIT 150`).all<any>();
  return json({links:rows.results});
 }catch{return json({error:'Dungeon links are unavailable. Apply migration 0032.'},503);}
}
export async function POST(request:Request){
 const a=await access();if('error'in a)return a.error;
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 let body:z.infer<typeof save>;
 try{const raw=await request.text();if(raw.length>512)return json({error:'Request too large.'},413);body=save.parse(JSON.parse(raw));}
 catch{return json({error:'Choose distinct dungeons and a chance below 100% before enabling.'},400);}
 try{
  const locations=await a.db.prepare(`SELECT id,server_id AS serverId,name,visibility,reveal_mode AS revealMode FROM wasteland_locations
   WHERE id IN (?,?) AND kind='dungeon'`).bind(body.sourceLocationId,body.targetLocationId).all<{id:string;serverId:string;name:string;visibility:string;revealMode:string}>();
  const source=locations.results.find(row=>row.id===body.sourceLocationId),target=locations.results.find(row=>row.id===body.targetLocationId);
  if(!source||!target||source.serverId!==target.serverId)return json({error:'Choose two distinct dungeons in the same world.'},400);
  if(body.enabled&&(source.visibility!=='published'||target.visibility!=='published'))return json({error:'Publish both dungeons before enabling their link.'},400);
  if(body.enabled&&target.revealMode!=='secret')return json({error:'The destination must use Secret announcement privacy.'},400);
  const existing=await a.db.prepare('SELECT id,revision,target_location_id AS targetLocationId FROM wasteland_dungeon_links WHERE source_location_id=?')
   .bind(source.id).first<{id:string;revision:number;targetLocationId:string}>();
  if(existing?body.revision!==existing.revision:body.revision!==null)return json({error:'Configuration changed. Reload before saving.'},409);
  if(body.enabled){
   const oldDiscovery=await a.db.prepare(`SELECT 1 AS found FROM wasteland_player_discoveries
    WHERE server_id=? AND location_id=? LIMIT 1`).bind(source.serverId,target.id).first<{found:number}>();
   if(oldDiscovery)return json({error:'This destination was already discovered by a player. Choose an undiscovered secret dungeon.'},409);
  }
  if(existing&&existing.targetLocationId!==target.id){
   const oldOutcome=await a.db.prepare('SELECT 1 AS found FROM wasteland_dungeon_link_outcomes WHERE link_id=? LIMIT 1')
    .bind(existing.id).first<{found:number}>();
   if(oldOutcome)return json({error:'This link has player outcomes. Its destination cannot be changed.'},409);
  }
  const now=new Date().toISOString(),id=existing?.id||crypto.randomUUID();
  const write=existing
   ?a.db.prepare(`UPDATE wasteland_dungeon_links SET target_location_id=?,chance_basis_points=?,enabled=?,revision=revision+1,updated_at=?
     WHERE id=? AND revision=?
      AND (?=? OR NOT EXISTS(SELECT 1 FROM wasteland_dungeon_link_outcomes WHERE link_id=?))
      AND (?=0 OR NOT EXISTS(SELECT 1 FROM wasteland_player_discoveries WHERE server_id=? AND location_id=?))`)
     .bind(target.id,body.chanceBasisPoints,body.enabled?1:0,now,id,existing.revision,
      target.id,existing.targetLocationId,id,body.enabled?1:0,source.serverId,target.id)
   :a.db.prepare(`INSERT INTO wasteland_dungeon_links(id,server_id,source_location_id,target_location_id,chance_basis_points,enabled,revision,created_by,created_at,updated_at)
     SELECT ?,?,?,?,?,?,1,?,?,? WHERE ?=0 OR NOT EXISTS(
      SELECT 1 FROM wasteland_player_discoveries WHERE server_id=? AND location_id=?)`)
     .bind(id,source.serverId,source.id,target.id,body.chanceBasisPoints,body.enabled?1:0,a.user.userId,now,now,
      body.enabled?1:0,source.serverId,target.id);
  const results=await a.db.batch([write,adminAuditStatement(a.db,{actorUserId:a.user.userId,action:'wasteland.dungeon_link.save',
   targetType:'wasteland_dungeon_link',targetId:id,worldId:source.serverId,
   summary:(existing?'Updated':'Created')+' linked dungeon from '+source.name+' to '+target.name+(body.enabled?' (enabled).':' (disabled).'),
   occurredAt:now,requirePreviousChange:true})]);
  if(!results[0].meta.changes)return json({error:'Configuration or destination changed. Reload before saving.'},409);
  return json({id,revision:(existing?.revision||0)+1,enabled:body.enabled});
 }catch(error){console.error('Dungeon link configuration failed',error instanceof Error?error.message:'unknown');return json({error:'Unable to save dungeon link.'},503);}
}
