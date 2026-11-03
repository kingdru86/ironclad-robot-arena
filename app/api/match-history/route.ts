import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {getPlayableServer as getServer} from '../../../lib/servers';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const robot=z.object({name:z.string().min(1).max(18),chassis:z.number().int().min(0).max(2),head:z.number().int().min(0).max(2),weapon:z.number().int().min(0).max(2),drive:z.number().int().min(0).max(2),color:z.string().regex(/^#[\da-f]{6}$/i),accent:z.string().regex(/^#[\da-f]{6}$/i),gear:z.object({shoulders:z.number().int().min(-1).max(2),arms:z.number().int().min(-1).max(2),hands:z.number().int().min(-1).max(2),legs:z.number().int().min(-1).max(2),reactor:z.number().int().min(-1).max(2),module:z.number().int().min(-1).max(2)}).strict(),maxHp:z.number().finite().positive().max(10000000),bp:z.number().finite().min(0).max(10000000)}).strict();
const stat=z.number().finite().min(0).max(10000000);
const report=z.object({shots:stat,hits:stat,damage:stat,crit:stat,lightning:stat,physical:stat,healing:stat,ability:stat,hazard:stat,coreDamage:stat,shieldBlocked:stat,energyRestored:stat,voidMarks:stat}).strict();
const summary=z.object({pilot:z.number().int().min(0).max(2).optional(),difficulty:z.enum(['rookie','veteran','elite']).optional(),mode:z.enum(['duel','npc','friend','gauntlet','control','training','hunt']),enemyTier:z.enum(['regular','elite','enhanced','boss','uber','world']).optional(),arena:z.enum(['foundry','crossfire','reactor','range']),robots:z.tuple([robot,robot]),report:z.tuple([report,report]),score:z.tuple([stat,stat]),winner:z.number().int().min(-1).max(1),duration:stat}).strict();
const frame=z.tuple([stat,stat,stat,stat,stat,stat,z.number().finite().min(-10).max(10),stat,stat,stat,z.number().finite().min(-10).max(10),stat]);
const payload=z.object({summary,replay:z.array(frame).max(3600),serverId:z.string().min(1).max(80).optional()}).strict();
export async function GET(request:Request){
 const id=request.headers.get('oai-authenticated-user-id');if(!id)return json({error:'Sign in to view match history.'},401);
 if(!env.DB)return json({error:'Match history unavailable.'},503);
 try{const account=await env.DB.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').bind(id).first<{server_id:string|null}>();const server=await getServer(account?.server_id);if(!server)return json({error:'Select a server before viewing match history.'},409);const requestedServer=new URL(request.url).searchParams.get('serverId');if(requestedServer!==null&&requestedServer!==server.id)return json({error:'Your server changed. Return to server selection.'},409);const matchId=new URL(request.url).searchParams.get('id');if(matchId){if(!/^[\da-f-]{36}$/i.test(matchId))return json({error:'Invalid match ID.'},400);const row=await env.DB.prepare('SELECT id,server_id,summary,replay,created_at,loot_claimed_at FROM match_history WHERE id=? AND user_id=? AND server_id=?').bind(matchId,id,server.id).first<{id:string;server_id:string|null;summary:string;replay:string;created_at:string;loot_claimed_at:string|null}>();if(!row)return json({error:'Match not found.'},404);return json({id:row.id,serverId:row.server_id,summary:JSON.parse(row.summary),replay:JSON.parse(row.replay),createdAt:row.created_at,lootClaimedAt:row.loot_claimed_at});}
  const rows=await env.DB.prepare('SELECT id,server_id,summary,created_at,loot_claimed_at FROM match_history WHERE user_id=? AND server_id=? ORDER BY created_at DESC LIMIT 20').bind(id,server.id).all<{id:string;server_id:string|null;summary:string;created_at:string;loot_claimed_at:string|null}>();return json({matches:(rows.results||[]).map(row=>({id:row.id,serverId:row.server_id,summary:JSON.parse(row.summary),createdAt:row.created_at,lootClaimedAt:row.loot_claimed_at}))});
 }catch{return json({error:'Unable to load match history.'},503);}
}
export async function POST(request:Request){
 const id=request.headers.get('oai-authenticated-user-id');if(!id)return json({error:'Sign in to save a match.'},401);
 if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required.'},415);
 if(!env.DB)return json({error:'Match history unavailable.'},503);
 try{const raw=await request.text();if(raw.length>600000)return json({error:'Replay is too large.'},413);const parsed=payload.safeParse(JSON.parse(raw));if(!parsed.success)return json({error:'Invalid match record.'},400);if(['duel','friend'].includes(parsed.data.summary.mode))return json({error:'Only enemy encounters can be recorded.'},400);
  const account=await env.DB.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').bind(id).first<{server_id:string|null}>();
  const server=await getServer(account?.server_id);
  if(!server)return json({error:'Select a server before fighting.'},409);
  if(parsed.data.serverId!==undefined&&parsed.data.serverId!==server.id)return json({error:'Your server changed in another tab. This encounter was not saved.'},409);
  const savedSummary:any={...parsed.data.summary};
  if(savedSummary.pilot!==undefined){
   const save=await env.DB.prepare('SELECT payload FROM server_robot_saves WHERE user_id=? AND server_id=?').bind(id,server.id).first<{payload:string}>();
   const build=save?JSON.parse(save.payload)[savedSummary.pilot]:null;
   if(!build||build.name!==savedSummary.robots[0].name)return json({error:'Character save does not match this encounter.'},409);
   savedSummary.progressionSnapshot={level:build.progression.level,rebirth:build.progression.rebirth||0,cycle:build.progression.cycle||'legacy'};
  }
  const matchId=crypto.randomUUID(),createdAt=new Date().toISOString();
  await env.DB.batch([
   env.DB.prepare('INSERT INTO match_history (id,user_id,server_id,summary,replay,created_at) VALUES (?,?,?,?,?,?)').bind(matchId,id,server.id,JSON.stringify(savedSummary),JSON.stringify(parsed.data.replay),createdAt),
   env.DB.prepare('INSERT INTO server_results (match_id,user_id,server_id,mode,winner_index,created_at) VALUES (?,?,?,?,?,?)').bind(matchId,id,server.id,parsed.data.summary.mode,parsed.data.summary.winner,createdAt),
  ]);
  await env.DB.prepare('DELETE FROM match_history WHERE user_id=? AND server_id=? AND id NOT IN (SELECT id FROM match_history WHERE user_id=? AND server_id=? ORDER BY created_at DESC LIMIT 20)').bind(id,server.id,id,server.id).run();return json({id:matchId,serverId:server.id,createdAt});
 }catch{return json({error:'Unable to save match history.'},503);}
}
