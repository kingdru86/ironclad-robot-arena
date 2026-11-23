import {env} from 'cloudflare:workers';
import {getServers} from '../../../../lib/servers';
import {advanceAgencyAi} from '../../../../lib/agency-ai';
import {verifyAgencyScheduleToken} from '../../../../lib/agency-schedule-auth';

export const dynamic='force-dynamic';

export async function POST(request:Request) {
  const bearer=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9._-]+)$/);
  if(!bearer||!await verifyAgencyScheduleToken(bearer[1]))return Response.json({error:'Unauthorized schedule.'},{status:401});
  if(!env.DB)return Response.json({error:'Game database unavailable.'},{status:503});
  try {
    const now=Date.now();
    const worlds=await getServers();
    let actions=0;
    // GitHub Actions runs every five minutes. Replay five ordinary turns at
    // their scheduled times; the same D1 lease prevents duplicates if native
    // Worker cron also runs.
    for(let minute=4;minute>=0;minute--)
      actions+=await advanceAgencyAi(env.DB,now-minute*60_000,worlds);
    return Response.json({actions,worlds:worlds.length,at:new Date(now).toISOString()},{headers:{'Cache-Control':'no-store'}});
  }catch(error){
    console.error('Agency schedule fallback failed',error);
    return Response.json({error:'Agency schedule unavailable.'},{status:503});
  }
}
