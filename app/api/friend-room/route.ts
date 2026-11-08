import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {getSelectedServerSave} from '../../../lib/server-saves';
import {buildSchema} from '../../../lib/build-schema';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const codePattern=/^[A-HJ-NP-Z2-9]{8}$/;
const lifetime=20*60*1000;
const number=z.number().finite().min(-10000000).max(10000000);
const color=z.string().regex(/^#[\da-f]{6}$/i);
const supplies=z.object({repairKits:z.number().int().min(0).max(99),energyCells:z.number().int().min(0).max(99)}).strict();
const fighter=z.object({x:number,y:number,hp:number,energy:number,dash:number,abilityCool:number,abilityTime:number,phaseDrive:number,shield:number,angle:number,vulnerable:number,voidMark:number,voidBonus:number,voidSlow:number,consumables:supplies}).strict();
const report=z.object(Object.fromEntries(['shots','hits','damage','crit','lightning','physical','fire','cold','poison','shadow','statusDamage','statusesApplied','healing','ability','hazard','coreDamage','shieldBlocked','energyRestored','voidMarks'].map(k=>[k,number.min(0)]))).strict();
const stateSchema=z.object({seq:z.number().int().nonnegative(),score:z.tuple([z.number().int().min(0).max(1),z.number().int().min(0).max(1)]),timer:number.min(0).max(180),elapsed:number.min(0).max(180.1),ended:z.boolean(),winner:z.number().int().min(-1).max(1),humanGuest:z.boolean(),aiTakeover:z.boolean(),arena:z.enum(['foundry','crossfire','reactor']),report:z.tuple([report,report]),fighters:z.tuple([fighter,fighter]),bullets:z.array(z.object({x:number,y:number,vx:number,vy:number,color,heavy:z.boolean()}).strict()).max(250),floating:z.array(z.object({x:number,y:number,text:z.string().max(40),color,life:number}).strict()).max(30)}).strict();
const inputSchema=z.object({up:z.boolean(),down:z.boolean(),left:z.boolean(),right:z.boolean(),fire:z.boolean(),dash:z.boolean(),ability:z.boolean(),repair:z.boolean(),cell:z.boolean()}).partial().strict();
type Room={code:string;host_id:string;guest_id:string|null;host_build:string;guest_build:string|null;guest_input:string;state:string|null;status:string;updated_at:number;expires_at:number};
const getRoom=(code:string)=>env.DB!.prepare('SELECT * FROM friend_rooms WHERE code=?').bind(code).first<Room>();
const member=(r:Room,id:string)=>r.host_id===id||r.guest_id===id;
function hostData(r:Room){return JSON.parse(r.host_build);}
function view(r:Room,id:string){const host=hostData(r);return {code:r.code,serverId:host.serverId,role:r.host_id===id?'host':'guest',status:r.status,hostBuild:host.build,guestBuild:r.guest_build?JSON.parse(r.guest_build):null,guestInput:r.host_id===id?JSON.parse(r.guest_input):undefined,state:r.state?JSON.parse(r.state):null,updatedAt:r.updated_at,expiresAt:r.expires_at};}
async function savedBuild(id:string,pilot:unknown){
 if(!Number.isInteger(pilot)||Number(pilot)<0||Number(pilot)>2)return null;
 const {serverId,save}=await getSelectedServerSave(id);if(!serverId||!save)return null;
 const parsed=buildSchema.safeParse(JSON.parse(save.payload)?.[Number(pilot)]);if(!parsed.success)return null;
 const build=parsed.data;
 // Send equipped gear only. Backpack, shared bank and currencies stay private.
 if(build.inventoryV2){const inv=build.inventoryV2;build.inventoryV2={version:2,equipped:inv.equipped,items:inv.items.filter(item=>Object.values(inv.equipped).includes(item.id))};}
 return {serverId,build};
}
export async function GET(request:Request){
 const id=request.headers.get('oai-authenticated-user-id');if(!id)return json({error:'Sign in to join multiplayer.'},401);
 if(!env.DB)return json({error:'Match service unavailable.'},503);
 const code=new URL(request.url).searchParams.get('code')?.toUpperCase()||'';
 if(!codePattern.test(code))return json({error:'Enter an eight character room code.'},400);
 try{const r=await getRoom(code);if(!r||r.expires_at<=Date.now()||!member(r,id))return json({error:'Room unavailable or expired.'},404);const selected=await getSelectedServerSave(id);if(selected.serverId!==hostData(r).serverId)return json({error:'Return to this room’s server to play.'},409);
  if(new URL(request.url).searchParams.get('lite')==='1')return json({status:r.status,guestJoined:!!r.guest_id,guestInput:r.host_id===id?JSON.parse(r.guest_input):undefined,state:r.guest_id===id&&r.state?JSON.parse(r.state):null,updatedAt:r.updated_at,expiresAt:r.expires_at});
  return json(view(r,id));
 }catch{return json({error:'Unable to load the room.'},503);}
}
export async function POST(request:Request){
 const id=request.headers.get('oai-authenticated-user-id');if(!id)return json({error:'Sign in to join multiplayer.'},401);
 if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required.'},415);
 if(!env.DB)return json({error:'Match service unavailable.'},503);
 let body:any;try{const raw=await request.text();if(raw.length>50000)return json({error:'Room message too large.'},413);body=JSON.parse(raw);if(!body||typeof body!=='object')throw Error();}catch{return json({error:'Invalid room message.'},400);}
 try{
  if(body.action==='create'){
   const saved=await savedBuild(id,body.pilot);if(!saved)return json({error:'Select a server and save this character first.'},409);
   const existing=await env.DB.prepare("SELECT * FROM friend_rooms WHERE host_id=? AND expires_at>? AND status IN ('waiting','ready','playing') ORDER BY updated_at DESC LIMIT 1").bind(id,Date.now()).first<Room>();
   if(existing)return json({error:'Leave your existing room before creating another.',code:existing.code},409);
   await env.DB.prepare('DELETE FROM friend_rooms WHERE expires_at<?').bind(Date.now()).run();
   const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';for(let attempt=0;attempt<5;attempt++){const code=Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>alphabet[n%32]).join(''),now=Date.now();const result=await env.DB.prepare('INSERT INTO friend_rooms (code,host_id,host_build,updated_at,expires_at) VALUES (?,?,?,?,?) ON CONFLICT(code) DO NOTHING').bind(code,id,JSON.stringify(saved),now,now+lifetime).run();if(result.meta.changes)return json(view((await getRoom(code))!,id));}
   return json({error:'Could not create a room. Retry.'},503);
  }
  const code=typeof body.code==='string'?body.code.trim().toUpperCase():'';if(!codePattern.test(code))return json({error:'Enter an eight character room code.'},400);
  const r=await getRoom(code);if(!r||r.expires_at<=Date.now())return json({error:'Room unavailable or expired.'},404);
  const selected=await getSelectedServerSave(id);if(selected.serverId!==hostData(r).serverId)return json({error:'Both players must select the same server.'},409);
  if(body.action==='join'){
   if(r.host_id===id)return json(view(r,id));
   if(['closed','finished'].includes(r.status))return json({error:'This match has ended. Create a new room.'},409);
   if(r.guest_id&&r.guest_id!==id)return json({error:'This room already has two players.'},409);
   if(!r.guest_id){const saved=await savedBuild(id,body.pilot);if(!saved)return json({error:'Save this character before joining.'},409);
    const result=await env.DB.prepare("UPDATE friend_rooms SET guest_id=?,guest_build=?,guest_input=?,status=CASE WHEN status='waiting' THEN 'ready' ELSE status END WHERE code=? AND guest_id IS NULL AND status IN ('waiting','playing')").bind(id,JSON.stringify(saved.build),JSON.stringify({at:Date.now()}),code).run();if(!result.meta.changes)return json({error:'Room filled or ended before you joined.'},409);
   }return json(view((await getRoom(code))!,id));
  }
  if(!member(r,id))return json({error:'You are not in this room.'},403);
  if(body.action==='leave'){
   if(id===r.host_id)await env.DB.prepare("UPDATE friend_rooms SET status='closed',updated_at=? WHERE code=?").bind(Date.now(),code).run();
   else await env.DB.prepare('UPDATE friend_rooms SET guest_input=? WHERE code=?').bind(JSON.stringify({at:0}),code).run();
   return json({ok:true});
  }
  if(['closed','finished'].includes(r.status))return json({error:'This match has ended.'},409);
  if(body.action==='input'){
   if(id!==r.guest_id)return json({error:'Only the guest sends remote controls.'},403);
   const input=inputSchema.safeParse(body.input);if(!input.success)return json({error:'Invalid controls.'},400);
   await env.DB.prepare("UPDATE friend_rooms SET guest_input=? WHERE code=? AND status IN ('ready','playing')").bind(JSON.stringify({...input.data,at:Date.now()}),code).run();return json({ok:true});
  }
  if(body.action==='state'){
   if(id!==r.host_id)return json({error:'Only the host can run the simulation.'},403);
   const parsed=stateSchema.safeParse(body.state);if(!parsed.success)return json({error:'Invalid match state.'},400);
   const previous=r.state?JSON.parse(r.state):null,state=parsed.data;if(previous&&state.seq<=previous.seq)return json({error:'Stale match state.'},409);
   if(state.humanGuest&&!r.guest_id)return json({error:'No player has joined this room.'},409);
   const packed=JSON.stringify(state);if(packed.length>40000)return json({error:'Match state too large.'},413);
   const result=await env.DB.prepare("UPDATE friend_rooms SET state=?,status=?,updated_at=?,expires_at=? WHERE code=? AND status IN ('waiting','ready','playing') AND state IS ?").bind(packed,state.ended?'finished':'playing',Date.now(),Date.now()+lifetime,code,r.state).run();if(!result.meta.changes)return json({error:'Room changed. Retry.'},409);
   return json({ok:true});
  }
  return json({error:'Unknown room action.'},400);
 }catch(error){console.error('Multiplayer room error',error instanceof Error?error.message:'unknown');return json({error:'Room service failed. Retry.'},503);}
}
