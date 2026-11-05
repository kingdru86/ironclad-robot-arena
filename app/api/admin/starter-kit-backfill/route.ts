import { env } from 'cloudflare:workers';
import { z } from 'zod';
import { getChatGPTUser } from '../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../lib/admin';
import { syncCurrentHallOfFame } from '../../../../lib/hall-of-fame';
import { validServerId } from '../../../../lib/servers';
import '../../../../public/game/items-engine.js';

const Items=(globalThis as any).IroncladItems;
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers});
// At most 25 rosters per request. Continue with the returned cursor until null.
const requestSchema=z.object({
  confirm:z.literal(true),
  serverId:z.string().refine(validServerId,'Unknown server ID.').optional(),
  afterServerId:z.string().max(80).optional(),
  afterUserId:z.string().max(256).optional()
}).strict().refine(v=>Boolean(v.afterServerId)===Boolean(v.afterUserId),
  'Cursor must include both server and user identifiers.');

type Row={user_id:string;server_id:string;payload:string;revision:number};
export async function POST(request:Request){
 const user=await getChatGPTUser();
 if(!user)return json({error:'Sign in to update player equipment.'},401);
 if(!hasAdminPermission(user.userId,'manage_items'))return json({error:'Owner item-administration permission required.'},403);
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 if(!env.DB)return json({error:'Equipment database unavailable.'},503);
 let payload;
 try{const raw=await request.text();if(raw.length>2048)return json({error:'Request too large.'},413);
  payload=requestSchema.parse(JSON.parse(raw));
 }catch{return json({error:'Confirm the update and use a valid server/cursor.'},400);}
 const {serverId,afterServerId='',afterUserId=''}=payload;
 if(serverId&&afterServerId&&serverId!==afterServerId)return json({error:'Cursor belongs to a different server.'},400);
 try{
  const rows=serverId
   ?await env.DB.prepare('SELECT user_id,server_id,payload,revision FROM server_robot_saves WHERE server_id=? AND user_id>? ORDER BY user_id LIMIT 26').bind(serverId,afterUserId).all<Row>()
   :await env.DB.prepare('SELECT user_id,server_id,payload,revision FROM server_robot_saves WHERE server_id>? OR (server_id=? AND user_id>?) ORDER BY server_id,user_id LIMIT 26').bind(afterServerId,afterServerId,afterUserId).all<Row>();
  const page=rows.results.slice(0,25);
  const counts={rostersChecked:0,charactersEligible:0,charactersUpdated:0,itemsGranted:0,alreadyCovered:0,skippedBackpackFull:0,skippedNoInventory:0,skippedInvalidRoster:0,revisionConflicts:0};
  for(const row of page){
   counts.rostersChecked++;
   let builds:any[];
   try{builds=JSON.parse(row.payload);if(!Array.isArray(builds))throw Error('Invalid roster');}
   catch{counts.skippedInvalidRoster++;continue;}
   let modified=false,eligible=0,updated=0,granted=0,covered=0,full=0,noInventory=0;
   for(const build of builds){
    if(!build||build.progression?.level!==1||!Items.classIds.includes(build.archetype))continue;
    eligible++;
    if(!build.inventoryV2){noInventory++;continue;}
    const outcome=Items.backfillStarterKit(build,()=>crypto.randomUUID());
    if(outcome.changed){modified=true;updated++;granted+=outcome.added.length;}
    else if(outcome.reason==='backpack-full')full++;
    else covered++;
   }
   counts.charactersEligible+=eligible;
   counts.skippedNoInventory+=noInventory;
   counts.alreadyCovered+=covered;
   counts.skippedBackpackFull+=full;
   if(!modified)continue;
   const now=new Date().toISOString();
   const result=await env.DB.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND server_id=? AND revision=?')
    .bind(JSON.stringify(builds),now,row.user_id,row.server_id,row.revision).run();
   if(!result.meta.changes){counts.revisionConflicts++;continue;}
   counts.charactersUpdated+=updated;counts.itemsGranted+=granted;
   await syncCurrentHallOfFame(env.DB,row.user_id,row.server_id,builds,now);
  }
  const last=page.at(-1);
  return json({counts,nextCursor:rows.results.length>25&&last
   ?{afterServerId:last.server_id,afterUserId:last.user_id}:null,
   message:'Keep calling with nextCursor until it is null. Missing equipment is granted only once and never replaces existing gear.'});
 }catch(error){
  console.error('Level-1 starter bulk backfill failed',error instanceof Error?error.message:'unknown');
  return json({error:'Could not complete this starter equipment batch. Retry safely.'},503);
 }
}
