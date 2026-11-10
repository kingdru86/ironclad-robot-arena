import { env } from 'cloudflare:workers';
import Link from 'next/link';
import PublicSiteHeader from '../../public-site-header';
import { getServers } from '../../../lib/servers';
import '../../portal.css';
import '../../welcome.css';
import '../hall-of-fame.css';

export const dynamic='force-dynamic';
export default async function DiscoveryHall({searchParams}:{searchParams:Promise<{world?:string;record?:string}>}){
 const worlds=await getServers();
 const params=await searchParams,chosen=params.world,clears=params.record==='clears';
 const server=worlds.find(s=>s.id===chosen)||worlds.find(s=>s.mode==='seasonal')||worlds[0];
 let rows:{locationId:string;locationName:string;kind:string;region:string;callsign:string;characterName:string;discoveredAt:string}[]=[];
 let unavailable=false;
 if(server&&env.DB){
  try{
   const result=await env.DB.prepare(clears?`SELECT e.location_id AS locationId,
    CASE WHEN l.reveal_mode='global' THEN l.name ELSE 'Uncharted anomaly' END AS locationName,
    l.kind,l.region,'' AS callsign,e.body AS characterName,e.occurred_at AS discoveredAt
    FROM wasteland_world_events e JOIN wasteland_locations l ON l.id=e.location_id
    WHERE e.server_id=? AND e.event_type='first_clear' AND l.reveal_mode!='secret'
    ORDER BY e.occurred_at ASC,e.location_id LIMIT 100`:`SELECT d.location_id AS locationId,
    CASE WHEN l.reveal_mode='global' THEN l.name ELSE 'Uncharted anomaly' END AS locationName,
    l.kind,l.region,d.callsign,d.character_name AS characterName,d.discovered_at AS discoveredAt
    FROM wasteland_discoveries d JOIN wasteland_locations l ON l.id=d.location_id
    WHERE d.server_id=? AND l.reveal_mode!='secret'
    ORDER BY d.discovered_at DESC,d.location_id LIMIT 100`).bind(server.id).all<any>();
   rows=result.results;
  }catch{unavailable=true;}
 }
 return <div className="portal-shell hof-shell">
  <PublicSiteHeader current="hall"/>
  <main className="hof-main">
   <div className="portal-eyebrow">IRONCLAD / WASTELANDS / FIRSTS</div>
   <h1>WORLD <em>{clears?'FIRST CLEARS.':'DISCOVERERS.'}</em></h1>
   <p className="hof-intro">{clears?'The first claimed Raider Camp and dungeon victories in each world. Combat rewards follow the normal victory claim rules.':'The pilots who first uncovered hidden gates, raider camps, dungeons, and unknown structures on their world. Records are server-owned and permanent.'}</p>
   <nav style={{display:'flex',gap:14,flexWrap:'wrap',margin:'25px 0'}}><Link href="/hall-of-fame">← BATTLE POWER HALL</Link><Link href={'/hall-of-fame/discoveries?world='+encodeURIComponent(server?.id||'')}>DISCOVERIES</Link><Link href={'/hall-of-fame/discoveries?record=clears&world='+encodeURIComponent(server?.id||'')}>FIRST CLEARS</Link>{worlds.map(w=><Link key={w.id} href={'/hall-of-fame/discoveries?'+(clears?'record=clears&':'')+'world='+encodeURIComponent(w.id)} style={{fontWeight:w.id===server?.id?800:400}}>{w.name}</Link>)}</nav>
   <section style={{display:'grid',gap:12}}>
    {unavailable?<p>Discovery records are unavailable. Migration 0029 may still be pending.</p>:
     !rows.length?<p>No public {clears?'first clears':'world-first discoveries'} have been recorded in this world yet.</p>:
     rows.map((item,i)=><article key={item.locationId} style={{padding:20,border:'1px solid #39475c',borderRadius:8}}>
      <small>{clears?'FIRST CLEAR':'DISCOVERY'} {String(i+1).padStart(3,'0')} / {item.kind.toUpperCase().replaceAll('-',' ')}</small>
      <h2 style={{margin:'8px 0'}}>{item.locationName}</h2>
      <p><strong>{item.characterName}</strong>{!clears&&' · Pilot '+item.callsign}</p>
      <small>{item.region.replaceAll('-',' ')} · {new Date(item.discoveredAt).toLocaleString()}</small>
     </article>)}
   </section>
  </main>
 </div>;
}
