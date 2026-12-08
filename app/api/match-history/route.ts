import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {getPlayableServer as getServer} from '../../../lib/servers';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const robot=z.object({name:z.string().min(1).max(18),chassis:z.number().int().min(0).max(2),head:z.number().int().min(0).max(2),weapon:z.number().int().min(0).max(2),drive:z.number().int().min(0).max(2),color:z.string().regex(/^#[\da-f]{6}$/i),accent:z.string().regex(/^#[\da-f]{6}$/i),gear:z.object({shoulders:z.number().int().min(-1).max(2),arms:z.number().int().min(-1).max(2),hands:z.number().int().min(-1).max(2),legs:z.number().int().min(-1).max(2),reactor:z.number().int().min(-1).max(2),module:z.number().int().min(-1).max(2)}).strict(),maxHp:z.number().finite().positive().max(10000000),bp:z.number().finite().min(0).max(10000000)}).strict();
const stat=z.number().finite().min(0).max(10000000);
const report=z.object({shots:stat,hits:stat,damage:stat,crit:stat,lightning:stat,physical:stat,fire:stat.optional().default(0),cold:stat.optional().default(0),poison:stat.optional().default(0),shadow:stat.optional().default(0),statusDamage:stat.optional().default(0),statusesApplied:stat.optional().default(0),healing:stat,ability:stat,hazard:stat,coreDamage:stat,shieldBlocked:stat,energyRestored:stat,voidMarks:stat}).strict();
const summary=z.object({pilot:z.number().int().min(0).max(2),difficulty:z.enum(['rookie','veteran','elite']).optional(),mode:z.enum(['duel','npc','friend','gauntlet','control','training','hunt']),enemyTier:z.enum(['regular','elite','enhanced','boss','uber','world']).optional(),arena:z.enum(['foundry','crossfire','reactor','range']),robots:z.tuple([robot,robot]),report:z.tuple([report,report]),score:z.tuple([stat,stat]),winner:z.number().int().min(-1).max(1),duration:stat}).strict();
const frame=z.tuple([stat,stat,stat,stat,stat,stat,z.number().finite().min(-10).max(10),stat,stat,stat,z.number().finite().min(-10).max(10),stat]);
const payload=z.object({summary,replay:z.array(frame).max(3600),serverId:z.string().min(1).max(80).optional()}).strict();
const encounterMode=z.enum(['npc','gauntlet','control','training','hunt']);
const encounterStart=z.object({pilot:z.number().int().min(0).max(2),mode:encounterMode,difficulty:z.enum(['rookie','veteran','elite']),enemyTier:z.enum(['regular','elite','enhanced','boss','uber','world']).optional(),serverId:z.string().min(1).max(80).optional()}).strict();
const completedPayload=payload.extend({encounterId:z.string().uuid()});
export async function PUT(request:Request){
 const id=request.headers.get('oai-authenticated-user-id');if(!id)return json({error:'Sign in to enter combat.'},401);
 if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required.'},415);
 if(!env.DB)return json({error:'Combat authorization unavailable.'},503);
 try{const raw=await request.text();if(raw.length>2048)return json({error:'Invalid encounter request.'},413);const parsed=encounterStart.safeParse(JSON.parse(raw));if(!parsed.success)return json({error:'Invalid encounter configuration.'},400);
  const account=await env.DB.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').bind(id).first<{server_id:string|null}>(),server=await getServer(account?.server_id);if(!server)return json({error:'Select a server before fighting.'},409);if(parsed.data.serverId!==undefined&&parsed.data.serverId!==server.id)return json({error:'Your server changed in another tab.'},409);
  const save=await env.DB.prepare('SELECT payload,revision FROM server_robot_saves WHERE user_id=? AND server_id=?').bind(id,server.id).first<{payload:string;revision:number}>(),build=save?JSON.parse(save.payload)[parsed.data.pilot]:null;if(!build)return json({error:'Select an existing character before fighting.'},409);
  if(parsed.data.mode==='hunt'&&!parsed.data.enemyTier)return json({error:'Select an enemy tier.'},400);if(parsed.data.mode!=='hunt'&&parsed.data.enemyTier)return json({error:'Enemy tiers apply only to hunts.'},400);
  const encounterId=crypto.randomUUID(),startedAt=Date.now(),expiresAt=startedAt+30*60*1000;
  await env.DB.batch([env.DB.prepare('DELETE FROM combat_encounters WHERE user_id=? AND server_id=? AND completed_at IS NULL AND expires_at<?').bind(id,server.id,startedAt),env.DB.prepare('INSERT INTO combat_encounters(id,user_id,server_id,pilot,mode,difficulty,enemy_tier,character_name,save_revision,started_at,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(encounterId,id,server.id,parsed.data.pilot,parsed.data.mode,parsed.data.difficulty,parsed.data.enemyTier??null,String(build.name),save!.revision,startedAt,expiresAt)]);
  return json({encounterId,startedAt,expiresAt});
 }catch{return json({error:'Unable to authorize combat.'},503);}
}
export async function GET(request:Request){
 const id=request.headers.get('oai-authenticated-user-id');if(!id)return json({error:'Sign in to view match history.'},401);
 if(!env.DB)return json({error:'Match history unavailable.'},503);
 try{const account=await env.DB.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').bind(id).first<{server_id:string|null}>();const server=await getServer(account?.server_id);if(!server)return json({error:'Select a server before viewing match history.'},409);const requestedServer=new URL(request.url).searchParams.get('serverId');if(requestedServer!==null&&requestedServer!==server.id)return json({error:'Your server changed. Return to server selection.'},409);const matchId=new URL(request.url).searchParams.get('id');if(matchId){if(!/^[\da-f-]{36}$/i.test(matchId))return json({error:'Invalid match ID.'},400);const row=await env.DB.prepare('SELECT id,server_id,summary,replay,created_at,loot_claimed_at FROM match_history WHERE id=? AND user_id=? AND server_id=?').bind(matchId,id,server.id).first<{id:string;server_id:string|null;summary:string;replay:string;created_at:string;loot_claimed_at:string|null}>();if(!row)return json({error:'Match not found.'},404);return json({id:row.id,serverId:row.server_id,summary:JSON.parse(row.summary),replay:JSON.parse(row.replay),createdAt:row.created_at,lootClaimedAt:row.loot_claimed_at});}
  const pilotValue=new URL(request.url).searchParams.get('pilot'),pilot=pilotValue===null?null:Number(pilotValue);if(pilot!==null&&(!Number.isInteger(pilot)||pilot<0||pilot>2))return json({error:'Invalid character slot.'},400);
  const rows=await env.DB.prepare(`SELECT id,server_id,summary,created_at,loot_claimed_at FROM match_history WHERE user_id=? AND server_id=? ${pilot===null?'':'AND json_extract(summary,\'$.pilot\')=?'} ORDER BY created_at DESC LIMIT 20`).bind(id,server.id,...(pilot===null?[]:[pilot])).all<{id:string;server_id:string|null;summary:string;created_at:string;loot_claimed_at:string|null}>();
  const record=pilot===null?null:await env.DB.prepare('SELECT encounters,wins,losses,draws,regular_kills,elite_kills,enhanced_kills,boss_kills,uber_kills,world_kills,total_damage,fastest_victory,updated_at FROM character_combat_records WHERE user_id=? AND server_id=? AND pilot=?').bind(id,server.id,pilot).first<any>();
  return json({matches:(rows.results||[]).map(row=>({id:row.id,serverId:row.server_id,summary:JSON.parse(row.summary),createdAt:row.created_at,lootClaimedAt:row.loot_claimed_at})),record:record?{encounters:record.encounters,wins:record.wins,losses:record.losses,draws:record.draws,totalDamage:record.total_damage,fastestVictory:record.fastest_victory,tierKills:{regular:record.regular_kills,elite:record.elite_kills,enhanced:record.enhanced_kills,boss:record.boss_kills,uber:record.uber_kills,world:record.world_kills},updatedAt:record.updated_at}:{encounters:0,wins:0,losses:0,draws:0,totalDamage:0,fastestVictory:null,tierKills:{regular:0,elite:0,enhanced:0,boss:0,uber:0,world:0},updatedAt:null}});
 }catch{return json({error:'Unable to load match history.'},503);}
}
export async function POST(request:Request){
 const id=request.headers.get('oai-authenticated-user-id');if(!id)return json({error:'Sign in to save a match.'},401);
 if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required.'},415);
 if(!env.DB)return json({error:'Match history unavailable.'},503);
 try{const raw=await request.text();if(raw.length>600000)return json({error:'Replay is too large.'},413);const parsed=completedPayload.safeParse(JSON.parse(raw));if(!parsed.success)return json({error:'Invalid match record.'},400);if(['duel','friend'].includes(parsed.data.summary.mode))return json({error:'Only enemy encounters can be recorded.'},400);
  const account=await env.DB.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').bind(id).first<{server_id:string|null}>();
  const server=await getServer(account?.server_id);
  if(!server)return json({error:'Select a server before fighting.'},409);
  if(parsed.data.serverId!==undefined&&parsed.data.serverId!==server.id)return json({error:'Your server changed in another tab. This encounter was not saved.'},409);
  const now=Date.now(),encounter=await env.DB.prepare('SELECT pilot,mode,difficulty,enemy_tier,character_name,started_at,expires_at,completed_at FROM combat_encounters WHERE id=? AND user_id=? AND server_id=?').bind(parsed.data.encounterId,id,server.id).first<{pilot:number;mode:string;difficulty:string;enemy_tier:string|null;character_name:string;started_at:number;expires_at:number;completed_at:string|null}>();
  if(!encounter||encounter.completed_at)return json({error:'Combat authorization is missing or already used.'},409);if(encounter.expires_at<now)return json({error:'Combat authorization expired. Start a new encounter.'},409);
  const summary=parsed.data.summary;if(summary.pilot!==encounter.pilot||summary.mode!==encounter.mode||(summary.difficulty??'veteran')!==encounter.difficulty||(summary.enemyTier??null)!==encounter.enemy_tier||summary.robots[0].name!==encounter.character_name)return json({error:'Combat result does not match its authorized encounter.'},409);
  if(summary.duration<1||summary.duration>(now-encounter.started_at)/1000+5)return json({error:'Combat duration is invalid.'},400);if(parsed.data.replay.length<2||Math.abs(parsed.data.replay.at(-1)![0]-summary.duration)>1)return json({error:'Combat replay does not match the result.'},400);
  const savedSummary:any={...parsed.data.summary};
  if(savedSummary.pilot!==undefined){
   const save=await env.DB.prepare('SELECT payload FROM server_robot_saves WHERE user_id=? AND server_id=?').bind(id,server.id).first<{payload:string}>();
   const build=save?JSON.parse(save.payload)[savedSummary.pilot]:null;
   if(!build||build.name!==savedSummary.robots[0].name)return json({error:'Character save does not match this encounter.'},409);
   savedSummary.progressionSnapshot={level:build.progression.level,rebirth:build.progression.rebirth||0,cycle:build.progression.cycle||'legacy'};
   if(typeof build.publicCharacterId==='string')savedSummary.characterId=build.publicCharacterId;
  }
  const matchId=crypto.randomUUID(),createdAt=new Date().toISOString();
  const statements=[
   env.DB.prepare('UPDATE combat_encounters SET completed_at=? WHERE id=? AND user_id=? AND server_id=? AND completed_at IS NULL AND expires_at>=?').bind(createdAt,parsed.data.encounterId,id,server.id,now),
   env.DB.prepare('INSERT INTO match_history (id,user_id,server_id,summary,replay,created_at) SELECT ?,?,?,?,?,? WHERE changes()>0').bind(matchId,id,server.id,JSON.stringify(savedSummary),JSON.stringify(parsed.data.replay),createdAt),
   env.DB.prepare('INSERT INTO server_results (match_id,user_id,server_id,mode,winner_index,created_at) SELECT ?,?,?,?,?,? WHERE changes()>0').bind(matchId,id,server.id,parsed.data.summary.mode,parsed.data.summary.winner,createdAt),
  ];
  if(summary.mode!=='training'){
   const tier=summary.mode==='hunt'?(summary.enemyTier??'regular'):summary.mode==='gauntlet'?'boss':'regular',win=summary.winner===0?1:0,loss=summary.winner===1?1:0,draw=summary.winner<0?1:0,kills=['regular','elite','enhanced','boss','uber','world'].map(value=>win&&tier===value?1:0),damage=Math.max(0,summary.report[0].damage),fastest=win?summary.duration:null;
   statements.push(env.DB.prepare(`INSERT INTO character_combat_records(user_id,server_id,pilot,encounters,wins,losses,draws,regular_kills,elite_kills,enhanced_kills,boss_kills,uber_kills,world_kills,total_damage,fastest_victory,updated_at)
    SELECT ?,?,?,1,?,?,?,?,?,?,?,?,?,?,?,? WHERE changes()>0
    ON CONFLICT(user_id,server_id,pilot) DO UPDATE SET encounters=encounters+1,wins=wins+excluded.wins,losses=losses+excluded.losses,draws=draws+excluded.draws,regular_kills=regular_kills+excluded.regular_kills,elite_kills=elite_kills+excluded.elite_kills,enhanced_kills=enhanced_kills+excluded.enhanced_kills,boss_kills=boss_kills+excluded.boss_kills,uber_kills=uber_kills+excluded.uber_kills,world_kills=world_kills+excluded.world_kills,total_damage=total_damage+excluded.total_damage,fastest_victory=CASE WHEN excluded.fastest_victory IS NULL THEN fastest_victory WHEN fastest_victory IS NULL OR excluded.fastest_victory<fastest_victory THEN excluded.fastest_victory ELSE fastest_victory END,updated_at=excluded.updated_at`).bind(id,server.id,summary.pilot,win,loss,draw,...kills,damage,fastest,createdAt));
  }
  const results=await env.DB.batch(statements);if(!results[1].meta.changes)return json({error:'Combat authorization was already completed.'},409);
  await env.DB.prepare('DELETE FROM match_history WHERE user_id=? AND server_id=? AND id NOT IN (SELECT id FROM (SELECT id FROM match_history WHERE user_id=? AND server_id=? ORDER BY created_at DESC LIMIT 20) AS recent_matches)').bind(id,server.id,id,server.id).run();return json({id:matchId,serverId:server.id,createdAt});
 }catch{return json({error:'Unable to save match history.'},503);}
}
