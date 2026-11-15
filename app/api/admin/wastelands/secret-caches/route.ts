import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { getChatGPTUser } from '../../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../../lib/admin';
import { adminAuditStatement } from '../../../../../lib/admin-audit';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const save=z.object({locationId:z.string().uuid(),chanceBasisPoints:z.number().int().min(1).max(9999).nullable(),
 scrapAmount:z.number().int().min(1).max(1000000000).nullable(),grantEquipment:z.boolean().default(false),enabled:z.boolean(),revision:z.number().int().min(1).nullable()})
 .strict().refine(value=>!value.enabled||(value.chanceBasisPoints!==null&&value.scrapAmount!==null));
async function access(){
 const user=await getChatGPTUser();
 if(!user)return {error:json({error:'Sign in to manage Wastelands.'},401)};
 if(!hasAdminPermission(user.userId,'manage_servers'))return {error:json({error:'Wastelands management permission required.'},403)};
 if(!env.DB)return {error:json({error:'World database unavailable.'},503)};
 return {user,db:env.DB};
}
export async function GET(){
 const a=await access();if('error'in a)return a.error;
 try{const rows=await a.db.prepare(`SELECT c.id,c.location_id AS locationId,c.server_id AS serverId,
  l.name AS locationName,c.chance_basis_points AS chanceBasisPoints,c.scrap_amount AS scrapAmount,c.grant_equipment AS grantEquipment,
  c.enabled,c.revision FROM wasteland_secret_caches c JOIN wasteland_locations l ON l.id=c.location_id
  ORDER BY c.created_at DESC LIMIT 150`).all<any>();return json({caches:rows.results});}
 catch{return json({error:'Secret caches are unavailable. Apply migration 0033.'},503);}
}
export async function POST(request:Request){
 const a=await access();if('error'in a)return a.error;
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 let body:z.infer<typeof save>;
 try{const raw=await request.text();if(raw.length>512)return json({error:'Request too large.'},413);body=save.parse(JSON.parse(raw));}
 catch{return json({error:'Choose a valid dungeon, chance below 100%, and Scrap amount.'},400);}
 try{
  const location=await a.db.prepare(`SELECT id,server_id AS serverId,name,visibility FROM wasteland_locations
   WHERE id=? AND kind='dungeon'`).bind(body.locationId).first<{id:string;serverId:string;name:string;visibility:string}>();
  if(!location)return json({error:'Dungeon not found.'},404);
  if(body.enabled&&location.visibility!=='published')return json({error:'Publish the dungeon before enabling its cache.'},400);
  const existing=await a.db.prepare('SELECT id,revision FROM wasteland_secret_caches WHERE location_id=?')
   .bind(location.id).first<{id:string;revision:number}>();
  if(existing?body.revision!==existing.revision:body.revision!==null)return json({error:'Configuration changed. Reload before saving.'},409);
  const now=new Date().toISOString(),id=existing?.id||crypto.randomUUID();
  const write=existing
   ?a.db.prepare(`UPDATE wasteland_secret_caches SET chance_basis_points=?,scrap_amount=?,grant_equipment=?,enabled=?,revision=revision+1,updated_at=?
     WHERE id=? AND revision=?`).bind(body.chanceBasisPoints,body.scrapAmount,body.grantEquipment?1:0,body.enabled?1:0,now,id,existing.revision)
   :a.db.prepare(`INSERT INTO wasteland_secret_caches(id,server_id,location_id,chance_basis_points,scrap_amount,grant_equipment,enabled,revision,created_by,created_at,updated_at)
     VALUES(?,?,?,?,?,?,?,1,?,?,?)`).bind(id,location.serverId,location.id,body.chanceBasisPoints,body.scrapAmount,body.grantEquipment?1:0,body.enabled?1:0,a.user.userId,now,now);
  const results=await a.db.batch([write,adminAuditStatement(a.db,{actorUserId:a.user.userId,action:'wasteland.secret_cache.save',
   targetType:'wasteland_secret_cache',targetId:id,worldId:location.serverId,
   summary:(existing?'Updated':'Created')+' optional cache for '+location.name+(body.grantEquipment?' with equipment':' with Scrap only')+(body.enabled?' (enabled).':' (disabled).'),
   occurredAt:now,requirePreviousChange:true})]);
  if(!results[0].meta.changes)return json({error:'Configuration changed. Reload before saving.'},409);
  return json({id,revision:(existing?.revision||0)+1,enabled:body.enabled});
 }catch(error){console.error('Secret cache configuration failed',error instanceof Error?error.message:'unknown');return json({error:'Unable to save secret cache.'},503);}
}
