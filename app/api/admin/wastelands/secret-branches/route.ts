import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { getChatGPTUser } from '../../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../../lib/admin';
import { adminAuditStatement } from '../../../../../lib/admin-audit';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const save=z.object({parentLocationId:z.string().uuid(),name:z.string().trim().min(3).max(80),
 chanceBasisPoints:z.number().int().min(1).max(9999).nullable(),enabled:z.boolean(),
 accessRequirement:z.enum(['none','conduit_clue','guardian_key']).optional(),
 revision:z.number().int().min(1).nullable()}).strict().refine(value=>!value.enabled||value.chanceBasisPoints!==null);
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
  const rows=await a.db.prepare(`SELECT b.id,b.parent_location_id AS parentLocationId,b.server_id AS serverId,
   l.name AS parentName,l.visibility AS parentVisibility,b.name,b.kind,b.room,b.unlock_rule AS unlockRule,
   b.access_requirement AS accessRequirement,
   b.chance_basis_points AS chanceBasisPoints,b.enabled,b.revision,
   EXISTS(SELECT 1 FROM wasteland_secret_outcomes o WHERE o.branch_id=b.id) AS hasOutcomes
   FROM wasteland_secret_branches b JOIN wasteland_locations l ON l.id=b.parent_location_id
   ORDER BY b.created_at DESC LIMIT 150`).all<any>();
  return json({branches:rows.results});
 }catch{return json({error:'Secret branch configuration is unavailable. Apply migration 0031.'},503);}
}
export async function POST(request:Request){
 const a=await access();if('error'in a)return a.error;
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 let body:z.infer<typeof save>;
 try{const raw=await request.text();if(raw.length>512)return json({error:'Request too large.'},413);body=save.parse(JSON.parse(raw));}
 catch{return json({error:'Choose a valid boss name and configured chance before enabling.'},400);}
 try{
  const parent=await a.db.prepare(`SELECT id,server_id AS serverId,name FROM wasteland_locations WHERE id=? AND kind='dungeon'`)
   .bind(body.parentLocationId).first<{id:string;serverId:string;name:string}>();
  if(!parent)return json({error:'Dungeon not found.'},404);
  const existing=await a.db.prepare('SELECT id,revision,access_requirement AS accessRequirement FROM wasteland_secret_branches WHERE parent_location_id=?')
   .bind(parent.id).first<{id:string;revision:number;accessRequirement:string}>();
  if(existing?(body.revision!==existing.revision):(body.revision!==null))return json({error:'Configuration changed. Reload it before saving.'},409);
  if(existing&&body.accessRequirement&&body.accessRequirement!==existing.accessRequirement){
   const prior=await a.db.prepare('SELECT 1 AS found FROM wasteland_secret_outcomes WHERE branch_id=? LIMIT 1')
    .bind(existing.id).first<{found:number}>();
   if(prior)return json({error:'Players have branch outcomes. Its access requirement cannot be changed.'},409);
  }
  const now=new Date().toISOString(),id=existing?.id||crypto.randomUUID();
  const write=existing
   ?a.db.prepare(`UPDATE wasteland_secret_branches SET name=?,chance_basis_points=?,enabled=?,access_requirement=COALESCE(?,access_requirement),revision=revision+1,updated_at=?
     WHERE id=? AND revision=? AND (? IS NULL OR ?=access_requirement OR NOT EXISTS(
      SELECT 1 FROM wasteland_secret_outcomes WHERE branch_id=?))`)
     .bind(body.name,body.chanceBasisPoints,body.enabled?1:0,body.accessRequirement??null,now,id,existing.revision,
      body.accessRequirement??null,body.accessRequirement??null,id)
   :a.db.prepare(`INSERT INTO wasteland_secret_branches(id,server_id,parent_location_id,name,kind,room,chance_basis_points,unlock_rule,access_requirement,enabled,revision,created_by,created_at,updated_at)
     VALUES(?,?,?,?,'boss',1,?,'room_one_clear',?,?,1,?,?,?)`)
     .bind(id,parent.serverId,parent.id,body.name,body.chanceBasisPoints,body.accessRequirement||'none',body.enabled?1:0,a.user.userId,now,now);
  const results=await a.db.batch([write,adminAuditStatement(a.db,{actorUserId:a.user.userId,action:'wasteland.secret_branch.save',targetType:'wasteland_secret_branch',targetId:id,
   worldId:parent.serverId,summary:(existing?'Updated':'Created')+' optional boss branch for '+parent.name+(body.enabled?' (enabled).':' (disabled).'),occurredAt:now,requirePreviousChange:true})]);
  if(!results[0].meta.changes)return json({error:'Configuration or access requirement changed. Reload before saving.'},409);
  return json({id,revision:(existing?.revision||0)+1,enabled:body.enabled,chanceBasisPoints:body.chanceBasisPoints});
 }catch(error){console.error('Secret branch configuration failed',error instanceof Error?error.message:'unknown');return json({error:'Unable to save secret branch configuration.'},503);}
}
