import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {getSelectedServerSave} from '../../../lib/server-saves';
import {getPlayableServer} from '../../../lib/servers';
import {getPlayContext} from '../../../lib/play-context';
import {agencyRivals,agencyRivalStartSlot} from '../../../lib/active-ai-engine.js';
import {ensureAgencyRivals} from '../../../lib/agency-ai';

export const dynamic='force-dynamic';
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){
 const user=await getChatGPTUser();
 if(!user)return json({error:'Sign in to challenge agency rivals.'},401);
 if(!env.DB)return json({error:'Rival records unavailable.'},503);
 try{
  const {serverId,save}=await getSelectedServerSave(user.userId);
  const world=serverId?await getPlayableServer(serverId):null;
  if(!serverId||!save||!world)return json({error:'Select a playable world.'},409);
  const context=await getPlayContext(user.userId,serverId);
  if(!context)return json({error:'Select your character first.'},409);
  await ensureAgencyRivals(env.DB,world);
  const rows=(await env.DB.prepare("SELECT slot,state FROM active_ai_pilots WHERE server_id=? AND slot BETWEEN 10 AND 15 ORDER BY slot")
   .bind(serverId).all()).results??[];
  const results=(await env.DB.prepare(`SELECT ai_slot,
    SUM(CASE WHEN agency_outcome='win' THEN 1 ELSE 0 END) AS wins,
    SUM(CASE WHEN agency_outcome='loss' THEN 1 ELSE 0 END) AS losses,
    SUM(CASE WHEN agency_outcome='draw' THEN 1 ELSE 0 END) AS draws,
    SUM(CASE WHEN agency_outcome='escape' THEN 1 ELSE 0 END) AS escapes
    FROM agency_challenge_results WHERE server_id=? GROUP BY ai_slot`).bind(serverId).all()).results??[];
  const bySlot=new Map(rows.map((row:any)=>[Number(row.slot),JSON.parse(String(row.state))]));
  const byResult=new Map(results.map((row:any)=>[Number(row.ai_slot),row]));
  const rivals=agencyRivals.map((rival,i)=>{
   const slot=agencyRivalStartSlot+i,pilot:any=bySlot.get(slot),build=pilot?.build;
   const record:any=byResult.get(slot);
   const bp=build?.inventoryV2 ? (globalThis as any).IroncladItems?.power(build)?.total : null;
   return {slot,name:rival.name,agency:rival.agency,targetBP:rival.targetBP,
    battlePower:bp??null,level:build?.progression?.level??null,
    wins:pilot?.wins??0,losses:pilot?.losses??0,
    challengeWins:Number(record?.wins)||0,challengeLosses:Number(record?.losses)||0,
    challengeDraws:Number(record?.draws)||0,challengeEscapes:Number(record?.escapes)||0,
    publicCharacterId:build?.publicCharacterId??null,
    ready:Boolean(build)};
  });
  return json({serverId,pilot:context.pilot,rivals});
 }catch(e){console.error('Agency rival roster error',e instanceof Error?e.message:'unknown');return json({error:'Unable to read agency rivals.'},503);}
}
