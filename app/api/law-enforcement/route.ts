import {env} from 'cloudflare:workers';
import {getSelectedServerSave} from '../../../lib/server-saves';
import {getPlayContext} from '../../../lib/play-context';
import {getPlayableServer} from '../../../lib/servers';
import {initialLawState,normalizeLawState,jailRemainingMs,lawRisk,resolvePatrol} from '../../../lib/law-enforcement';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const random=()=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]/4294967296;};
async function context(request:Request){
  const userId=request.headers.get('oai-authenticated-user-id');
  if(!userId)throw Object.assign(Error('Sign in to access law enforcement records.'),{status:401});
  if(!env.DB)throw Object.assign(Error('Law enforcement records are unavailable.'),{status:503});
  const {serverId,save}=await getSelectedServerSave(userId);
  if(!serverId||!save||!await getPlayableServer(serverId))throw Object.assign(Error('Select a playable world.'),{status:409});
  const selected=await getPlayContext(userId,serverId);
  if(!selected)throw Object.assign(Error('Select your character.'),{status:409});
  const builds=JSON.parse(save.payload),build=builds[selected.pilot];
  if(!build?.publicCharacterId||!build?.inventoryV2)throw Object.assign(Error('Character inventory unavailable.'),{status:409});
  return {userId,serverId,save,selected,build,builds};
}
const present=(build:any,now:number)=>{
  const state=normalizeLawState(build.lawEnforcement??initialLawState());
  return {state,risk:lawRisk(state),jailed:jailRemainingMs(state,now)>0,jailRemainingMs:jailRemainingMs(state,now),
    carriedCredits:Math.max(0,Math.trunc(build.inventoryV2.silver||0))};
};
export async function GET(request:Request){
 try{
  const {build,serverId}=await context(request);
  return json({serverId,...present(build,Date.now())});
 }catch(error){return json({error:error instanceof Error?error.message:'Law records unavailable.'},(error as any)?.status||503);}
}
export async function POST(request:Request){
 if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required.'},415);
 let body:any;
 try{const raw=await request.text();if(raw.length>256)return json({error:'Request too large.'},413);body=JSON.parse(raw);}
 catch{return json({error:'Invalid patrol request.'},400);}
 if(!body||Object.keys(body).length!==1||body.action!=='patrol')return json({error:'Only a patrol check is available.'},400);
 try{
  const {userId,serverId,save,selected,build,builds}=await context(request);
  const now=Date.now(),id=crypto.randomUUID(),credits=build.inventoryV2.silver||0;
  const result=resolvePatrol(build.lawEnforcement,credits,now,[random(),random(),random()],id);
  build.lawEnforcement=result.state;
  build.inventoryV2.silver=result.creditsAfter;
  const updatedAt=new Date(now).toISOString(),next=JSON.stringify(builds);
  const saved=await env.DB!.prepare(`UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=?
    WHERE user_id=? AND server_id=? AND revision=? AND EXISTS(
      SELECT 1 FROM player_play_context WHERE user_id=? AND server_id=? AND pilot=?)`)
   .bind(next,updatedAt,userId,serverId,save.revision,userId,serverId,selected.pilot).run();
  if(!saved.meta.changes)return json({error:'Character changed during patrol. Reload before retrying.'},409);
  // Audit uses the same incident ID; no client request can award a payout.
  await env.DB!.prepare(`INSERT INTO player_activity(id,user_id,category,title,detail,amount,server_id,pilot,occurred_at)
    VALUES(?,?,'law_enforcement',?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`)
   .bind(id,userId,result.event.type.replaceAll('_',' ').toUpperCase(),JSON.stringify(result.event),
    -result.event.seizedCredits,serverId,selected.pilot,updatedAt).run();
  return json({serverId,event:result.event,...present(build,now)});
 }catch(error){return json({error:error instanceof Error?error.message:'Patrol failed.'},(error as any)?.status||409);}
}
