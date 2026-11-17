import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {getSelectedServerSave} from '../../../lib/server-saves';
import {getPlayableServer} from '../../../lib/servers';
import {getPlayContext} from '../../../lib/play-context';
import {advanceActiveAi} from '../../../lib/active-ai';
import {agencyRivals,agencyRivalStartSlot} from '../../../lib/active-ai-engine.js';

export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){
 const user=await getChatGPTUser();
 if(!user)return json({error:'Sign in to challenge agency rivals.'},401);
 if(!env.DB)return json({error:'Rival records unavailable.'},503);
 try{
  const {serverId,save}=await getSelectedServerSave(user.userId);
  if(!serverId||!save||!await getPlayableServer(serverId))return json({error:'Select a playable world.'},409);
  const context=await getPlayContext(user.userId,serverId);
  if(!context)return json({error:'Select your character first.'},409);
  // Human presence is recorded by the normal presence heartbeat. This is a
  // bounded tick, not a separate NPC creation or rewards path.
  await advanceActiveAi(env.DB,serverId);
  const rows=(await env.DB.prepare("SELECT slot,state FROM active_ai_pilots WHERE server_id=? AND slot BETWEEN 10 AND 15 ORDER BY slot")
   .bind(serverId).all()).results??[];
  const bySlot=new Map(rows.map((row:any)=>[Number(row.slot),JSON.parse(String(row.state))]));
  const rivals=agencyRivals.map((rival,i)=>{
   const slot=agencyRivalStartSlot+i,pilot:any=bySlot.get(slot),build=pilot?.build;
   const bp=build?.inventoryV2 ? (globalThis as any).IroncladItems?.power(build)?.total : null;
   return {slot,name:rival.name,agency:rival.agency,targetBP:rival.targetBP,
    battlePower:bp??null,level:build?.progression?.level??null,
    wins:pilot?.wins??0,publicCharacterId:build?.publicCharacterId??null,
    ready:Boolean(build)};
  });
  return json({serverId,pilot:context.pilot,rivals});
 }catch(e){console.error('Agency rival roster error',e instanceof Error?e.message:'unknown');return json({error:'Unable to read agency rivals.'},503);}
}
