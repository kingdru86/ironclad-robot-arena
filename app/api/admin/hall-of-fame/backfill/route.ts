import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../../lib/admin';
import { buildSchema } from '../../../../../lib/build-schema';
import { ensurePublicCharacterIds, syncHallOfFame } from '../../../../../lib/hall-of-fame';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control':'private, no-store', 'Vary':'oai-authenticated-user-id' };
const json = (body:unknown,status=200) => Response.json(body,{status,headers});

async function authorize(request: Request) {
  const user=await getChatGPTUser();
  if(!user)return { response:json({error:'Sign in required.'},401) };
  if(!hasAdminPermission(user.userId,'manage_hall'))return { response:json({error:'Hall-management permission required.'},403) };
  if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return { response:json({error:'Origin mismatch.'},403) };
  if(!env.DB)return { response:json({error:'Ranking storage is unavailable.'},503) };
  return { user, db:env.DB };
}

export async function GET(request:Request) {
  const authorization=await authorize(request);
  if('response' in authorization)return authorization.response;
  const db=authorization.db;
  try {
    const [saves,entries,worlds]=await Promise.all([
      db.prepare(`SELECT COUNT(*) AS count FROM server_robot_saves r JOIN server_settings s ON s.server_id=r.server_id WHERE s.mode IN ('seasonal','blitz','eternal')`).first<{count:number}>(),
      db.prepare('SELECT COUNT(*) AS count,MAX(calculated_at) AS updated_at FROM hall_of_fame_entries WHERE eligible=1').first<{count:number;updated_at:string|null}>(),
      db.prepare(`SELECT s.server_id,s.name,s.mode,s.is_active,COUNT(h.public_character_id) AS entries,MAX(h.calculated_at) AS updated_at
        FROM server_settings s LEFT JOIN hall_of_fame_entries h ON h.world_id=s.server_id AND h.eligible=1
        WHERE s.mode IN ('seasonal','blitz','eternal')
        GROUP BY s.server_id,s.name,s.mode,s.is_active ORDER BY s.is_active DESC,s.mode,s.cycle_started_at DESC`).all<any>(),
    ]);
    return json({sourceSaves:Number(saves?.count)||0,projectedCharacters:Number(entries?.count)||0,lastCalculatedAt:entries?.updated_at??null,worlds:worlds.results??[]});
  } catch(error) {
    console.error('Hall of Fame status failed',error instanceof Error?error.message:'unknown');
    return json({error:'Projection status is unavailable.'},503);
  }
}

export async function POST(request:Request) {
  const authorization=await authorize(request);
  if('response' in authorization)return authorization.response;
  const db=authorization.db;
  let body:any={};try{const raw=await request.text();if(raw.length>2048)return json({error:'Request too large.'},413);body=raw?JSON.parse(raw):{};}catch{return json({error:'Invalid request.'},400);}
  const limit=body.limit===undefined?50:Number(body.limit);
  if(!Number.isSafeInteger(limit)||limit<1||limit>100)return json({error:'Limit must be between 1 and 100.'},400);
  const cursorUser=typeof body.cursor?.userId==='string'?body.cursor.userId:'';
  const cursorWorld=typeof body.cursor?.worldId==='string'?body.cursor.worldId:'';
  if(cursorUser.length>200||cursorWorld.length>80)return json({error:'Invalid cursor.'},400);
  try{
    const rows=(await db.prepare(`SELECT r.user_id,r.server_id,r.payload,r.revision,s.mode,
      (SELECT COUNT(*) FROM server_settings h WHERE h.mode=s.mode AND h.cycle_started_at<=s.cycle_started_at) AS round_number
      FROM server_robot_saves r JOIN server_settings s ON s.server_id=r.server_id
      WHERE s.mode IN ('seasonal','blitz','eternal') AND NOT EXISTS(SELECT 1 FROM hall_of_fame_archives a WHERE a.world_id=r.server_id)
      AND (r.user_id>? OR (r.user_id=? AND r.server_id>?))
      ORDER BY r.user_id,r.server_id LIMIT ?`).bind(cursorUser,cursorUser,cursorWorld,limit).all<any>()).results??[];
    let projected=0,skipped=0;
    for(const row of rows){
      try{
        const builds=JSON.parse(row.payload);
        if(!Array.isArray(builds)||builds.length>3||builds.some((build:any)=>build!==null&&!buildSchema.safeParse(build).success)){skipped++;continue;}
        const changed=ensurePublicCharacterIds(builds);
        if(changed){
          const result=await db.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND server_id=? AND revision=?').bind(JSON.stringify(builds),new Date().toISOString(),row.user_id,row.server_id,row.revision).run();
          if(!result.meta.changes){skipped++;continue;}
        }
        await syncHallOfFame(db,row.user_id,{id:row.server_id,mode:row.mode,roundNumber:Math.max(1,Number(row.round_number)||1)},builds);
        projected+=builds.filter(Boolean).length;
      }catch(error){skipped++;console.error('Hall of Fame backfill skipped save',row.server_id,error instanceof Error?error.message:'unknown');}
    }
    const last=rows.at(-1);
    return json({processed:rows.length,projected,skipped,done:rows.length<limit,nextCursor:last?{userId:last.user_id,worldId:last.server_id}:null});
  }catch(error){console.error('Hall of Fame backfill failed',error instanceof Error?error.message:'unknown');return json({error:'Backfill could not continue. Retry with the same cursor.'},503);}
}
