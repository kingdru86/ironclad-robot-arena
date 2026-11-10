import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../../lib/admin';
import { adminAuditStatement } from '../../../../../lib/admin-audit';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});

export async function POST(request:Request){
 const user=await getChatGPTUser();
 if(!user)return json({error:'Sign in required.'},401);
 if(!hasAdminPermission(user.userId,'manage_hall'))return json({error:'Hall-management permission required.'},403);
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
 if(!env.DB)return json({error:'World records are unavailable.'},503);
 let cursor='';
 try{const raw=await request.text();if(raw.length>256)return json({error:'Request too large.'},413);
  const body=JSON.parse(raw);if(!body||Object.keys(body).some(key=>key!=='cursor')||
   (body.cursor!==undefined&&(typeof body.cursor!=='string'||body.cursor.length>80)))return json({error:'Invalid cursor.'},400);
  cursor=body.cursor||'';
 }catch{return json({error:'Invalid request.'},400);}
 try{
  const locations=(await env.DB.prepare(`SELECT id,server_id AS serverId,kind FROM wasteland_locations
   WHERE id>? AND kind IN ('raider-camp','dungeon') AND reveal_mode!='secret'
   ORDER BY id LIMIT 25`).bind(cursor).all<{id:string;serverId:string;kind:string}>()).results;
  let recorded=0;
  for(const location of locations){
   const stage=location.kind==='dungeon'?'dungeonStage':'campStage';
   const first=await env.DB.prepare(`SELECT claimed_at AS claimedAt,json_extract(state,'$.player.name') AS characterName
    FROM turn_battles WHERE server_id=? AND status='finished' AND claimed_at IS NOT NULL
    AND json_extract(state,'$.locationId')=? AND json_extract(state,'$.outcome')='victory'
    AND CAST(json_extract(state,'$.${stage}') AS INTEGER)=2
    ORDER BY claimed_at,id LIMIT 1`).bind(location.serverId,location.id).first<{claimedAt:string;characterName:string|null}>();
   if(!first)continue;
   const name=first.characterName?.trim().slice(0,18)||'A pilot';
   const title=location.kind==='dungeon'?'FIRST DUNGEON CLEAR':'FIRST CAMP CLEAR';
   const body=name+' claimed the first '+(location.kind==='dungeon'?'dungeon':'Raider Camp')+' clear on this world.';
   const changed=await env.DB.prepare(`INSERT INTO wasteland_world_events(event_key,server_id,location_id,event_type,title,body,occurred_at)
    VALUES(?,?,?,'first_clear',?,?,?) ON CONFLICT(event_key) DO UPDATE SET
    body=excluded.body,occurred_at=excluded.occurred_at
    WHERE excluded.occurred_at<wasteland_world_events.occurred_at`)
    .bind('first-clear:'+location.id,location.serverId,location.id,title,body,first.claimedAt).run();
   recorded+=Number(changed.meta.changes||0);
  }
  if(recorded)await adminAuditStatement(env.DB,{actorUserId:user.userId,action:'wasteland.first_clears.reconcile',targetType:'wasteland_first_clear',targetId:'batch',summary:'Reconciled '+recorded+' historical public first-clear records.'}).run();
  const last=locations.at(-1);
  return json({processed:locations.length,recorded,done:locations.length<25,nextCursor:last?.id||null});
 }catch(error){console.error('Wasteland first-clear reconciliation failed',error instanceof Error?error.message:'unknown');return json({error:'Unable to reconcile historical first clears. Retry from the previous cursor.'},503);}
}
