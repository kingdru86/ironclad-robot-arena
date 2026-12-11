import {env} from 'cloudflare:workers';
import {getServers} from '../../../../lib/servers';
import {advanceAgencyAi} from '../../../../lib/agency-ai';
import {advanceScheduledAi} from '../../../../lib/active-ai';
import {verifyAgencyCronRequest,verifyAgencyScheduleToken} from '../../../../lib/agency-schedule-auth';

export const dynamic='force-dynamic';

export async function POST(request:Request) {
  const bearer=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9._-]+)$/);
  const cronSecret=(env as Cloudflare.Env & {IRONCLAD_AGENCY_CRON_SECRET?:string}).IRONCLAD_AGENCY_CRON_SECRET;
  const authorized=await verifyAgencyCronRequest(request,cronSecret)||
    Boolean(bearer&&await verifyAgencyScheduleToken(bearer[1]));
  if(!authorized)return Response.json({error:'Unauthorized schedule.'},{status:401});
  if(!env.DB)return Response.json({error:'Game database unavailable.'},{status:503});
  try {
    const now=Date.now();
    const worlds=await getServers();
    let actions=0;
    // The external schedule can arrive late. Offer at most ten one-minute
    // opportunities, newest last. The D1 lease skips already-claimed minutes,
    // so an on-time five-minute run still advances only five turns.
    for(let minute=9;minute>=0;minute--)
      actions+=await advanceAgencyAi(env.DB,now-minute*60_000,worlds);
    for(const world of worlds)
      if(world.isOpen&&world.status==='online')actions+=await advanceScheduledAi(env.DB,world.id,now);
    return Response.json({actions,worlds:worlds.length,at:new Date(now).toISOString()},{headers:{'Cache-Control':'no-store'}});
  }catch(error){
    console.error('Agency schedule fallback failed',error);
    return Response.json({error:'Agency schedule unavailable.'},{status:503});
  }
}
