import { env } from 'cloudflare:workers';
import { saveSchema } from '../../../lib/build-schema';
import { characterPayload } from '../../../lib/character-payload';
import { getSelectedServerSave } from '../../../lib/server-saves';
import '../../../public/game/items-engine.js';
import { ensurePublicCharacterIds, syncCurrentHallOfFame } from '../../../lib/hall-of-fame';
const Items=(globalThis as any).IroncladItems;
export const dynamic = 'force-dynamic';
const headers = {'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id','Content-Type':'application/json'};
const json = (body:unknown,status=200) => Response.json(body,{status,headers});
function identity(request:Request){return request.headers.get('oai-authenticated-user-id');}
export async function GET(request:Request){
  const userId=identity(request);
  if(!userId)return json({error:'Sign in to load your robots.'},401);
  if(!env.DB)return json({error:'Save service is unavailable.'},503);
  try {
    const {serverId,save:row}=await getSelectedServerSave(userId);
    if(!serverId)return json({error:'Select a server before loading characters.'},409);
    const requestedServer=new URL(request.url).searchParams.get('serverId');
    if(requestedServer!==null&&requestedServer!==serverId)return json({error:'Your server changed in another tab. Return to server selection.'},409);
    if(!row)return json({builds:null,revision:0,updatedAt:null});
    const selected = new URL(request.url).searchParams.get('pilot');
    if (selected !== null) {
      if (!/^[0-2]$/.test(selected)) return json({error:'Invalid character.'},400);
      const builds = JSON.parse(row.payload);
      if (!builds[Number(selected)]) return json({error:'Select an existing character.'},404);
      return json({...characterPayload(builds, Number(selected)),revision:row.revision,updatedAt:row.updated_at});
    }
    return json({builds:JSON.parse(row.payload),revision:row.revision,updatedAt:row.updated_at});
  }catch(error){console.error('Load robot save failed',error instanceof Error?error.message:'unknown');return json({error:'Unable to load saved robots. Please retry.'},503);}
}
export async function PUT(request:Request){
  const userId=identity(request);
  if(!userId)return json({error:'Sign in to save your robots.'},401);
  // Same-origin JSON writes only. Never accept a user ID from the browser body.
  const origin=request.headers.get('Origin');
  if(origin&&origin!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
  if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
  if(!env.DB)return json({error:'Save service is unavailable.'},503);
  let raw:string;try{raw=await request.text();}catch{return json({error:'Invalid request.'},400);}
  if(raw.length>524288)return json({error:'Save is too large.'},413);
  let body:unknown;try{body=JSON.parse(raw);}catch{return json({error:'Invalid JSON.'},400);}
  const parsed=saveSchema.safeParse(body);
  if(!parsed.success)return json({error:'Invalid robot build.',details:parsed.error.issues.map(i=>({path:i.path.join('.'),message:i.message})).slice(0,10)},400);
  const {revision,pilot}=parsed.data;
  let builds=parsed.data.builds;
  const updatedAt=new Date().toISOString();
  try{
    const {serverId,save:previous}=await getSelectedServerSave(userId);
    if(!serverId)return json({error:'Select a server before saving characters.'},409);
    if(parsed.data.serverId!==undefined&&parsed.data.serverId!==serverId)return json({error:'Your server changed in another tab. Return to server selection.'},409);
    if(previous && pilot === undefined && JSON.parse(previous.payload).length !== builds.length)return json({error:'Character saves cannot add or remove roster slots.'},409);
    // A combat class is chosen once when the character is created. Never let a
    // normal or pilot-scoped save reassign it (even if the browser is modified).
    if(previous){
      const savedRoster=JSON.parse(previous.payload);
      const classChanged=pilot===undefined
        ?builds.some((candidate:any,index:number)=>candidate&&savedRoster[index]?.archetype!==candidate.archetype)
        :savedRoster[pilot]?.archetype!==builds[0]?.archetype;
      if(classChanged)return json({error:'Character class is permanent after creation.'},409);
    }
    if(pilot !== undefined){
      if(!previous || builds.length !== 1)return json({error:'Select an existing character.'},409);
      const stored=JSON.parse(previous.payload);
      if(!stored[pilot])return json({error:'Character not found.'},404);
      stored[pilot]={...builds[0],archetype:stored[pilot].archetype,progression:stored[pilot].progression,inventoryV2:stored[pilot].inventoryV2};
      builds=stored;
    }
    // Item records may only change through the equipment endpoint.
    // Consumable stock is also server-owned; normal saves may choose skills only.
    const supplySource=previous?JSON.parse(previous.payload):[];
    builds.forEach((b:any,i:number)=>{if(b.combat||supplySource[i]?.combat)b.combat={passive:b.combat?.passive||'assault-calibration',skill:b.combat?.skill||'shock-burst',consumables:supplySource[i]?.combat?.consumables||{repairKits:3,energyCells:3}};});
    if(previous){const stored=JSON.parse(previous.payload);builds.forEach((b:any,i:number)=>{b.progression=stored[i]?.progression||{level:1,rebirth:0,xp:0,lifetimeXp:0,cycle:'initial'};if(stored[i]?.createdAt)b.createdAt=stored[i].createdAt;else delete b.createdAt;if(stored[i]?.publicCharacterId)b.publicCharacterId=stored[i].publicCharacterId;else delete b.publicCharacterId;if(stored[i]?.inventoryV2){b.inventoryV2=stored[i].inventoryV2;Items.syncModels(b);}else delete b.inventoryV2;});}
    else builds.forEach((b:any)=>{delete b.publicCharacterId;delete b.inventoryV2;b.progression={level:1,rebirth:0,xp:0,lifetimeXp:0,cycle:'initial'};});
    ensurePublicCharacterIds(builds);
    // Revalidate after restoring server-owned progression so clients cannot forge a larger attribute budget.
    for (const build of builds) {
      if (build && !saveSchema.shape.builds.element.safeParse(build).success)
        return json({error:'Attributes exceed the saved character allocation budget.'},400);
    }
    const result=revision===0
      ? await env.DB.prepare('INSERT INTO server_robot_saves (user_id,server_id,payload,revision,updated_at) VALUES (?,?,?,1,?) ON CONFLICT(user_id,server_id) DO NOTHING').bind(userId,serverId,JSON.stringify(builds),updatedAt).run()
      : await env.DB.prepare('UPDATE server_robot_saves SET payload = ?, revision = revision + 1, updated_at = ? WHERE user_id = ? AND server_id = ? AND revision = ?').bind(JSON.stringify(builds),updatedAt,userId,serverId,revision).run();
    if(!result.meta.changes)return json({error:'Your robots changed on another device. Load the latest saved version before editing.'},409);
    await syncCurrentHallOfFame(env.DB,userId,serverId,builds,updatedAt);
    return json({revision:revision+1,updatedAt,...(pilot === undefined ? {progression:builds.map(b=>b.progression)} : {selectedProgression:builds[pilot].progression})});
  }catch(error){console.error('Save robot build failed',error instanceof Error?error.message:'unknown');return json({error:'Unable to save. Your changes remain on this page; retry saving.'},503);}
}
