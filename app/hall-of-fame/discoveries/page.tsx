import { env } from 'cloudflare:workers';
import Link from 'next/link';
import PublicSiteHeader from '../../public-site-header';
import { getServers } from '../../../lib/servers';
import '../../portal.css';
import '../../welcome.css';
import '../hall-of-fame.css';

export const dynamic='force-dynamic';
export default async function DiscoveryHall({searchParams}:{searchParams:Promise<{world?:string}>}){
 const worlds=await getServers();
 const chosen=(await searchParams).world;
 const server=worlds.find(s=>s.id===chosen)||worlds.find(s=>s.mode==='seasonal')||worlds[0];
 let rows:{locationId:string;locationName:string;kind:string;region:string;callsign:string;characterName:string;discoveredAt:string}[]=[];
 let unavailable=false;
 if(server&&env.DB){
  try{
   const result=await env.DB.prepare(`SELECT d.location_id AS locationId,
    CASE WHEN l.reveal_mode='global' THEN l.name ELSE 'Uncharted anomaly' END AS locationName,
    l.kind,l.region,d.callsign,d.character_name AS characterName,d.discovered_at AS discoveredAt
    FROM wasteland_discoveries d JOIN wasteland_locations l ON l.id=d.location_id
    WHERE d.server_id=? AND l.visibility='published' AND l.reveal_mode!='secret'
    ORDER BY d.discovered_at DESC,d.location_id LIMIT 100`).bind(server.id).all<any>();
   rows=result.results;
  }catch{unavailable=true;}
 }
 return <div className="portal-shell hof-shell">
  <PublicSiteHeader current="hall"/>
  <main className="hof-main">
   <div className="portal-eyebrow">IRONCLAD / WASTELANDS / FIRSTS</div>
   <h1>WORLD <em>DISCOVERERS.</em></h1>
   <p className="hof-intro">The pilots who first uncovered hidden gates, raider camps, dungeons, and unknown structures on their world. Records are server-owned and permanent.</p>
   <nav style={{display:'flex',gap:14,flexWrap:'wrap',margin:'25px 0'}}><Link href="/hall-of-fame">← BATTLE POWER HALL</Link>{worlds.map(w=><Link key={w.id} href={'/hall-of-fame/discoveries?world='+encodeURIComponent(w.id)} style={{fontWeight:w.id===server?.id?800:400}}>{w.name}</Link>)}</nav>
   <section style={{display:'grid',gap:12}}>
    {unavailable?<p>Discovery records are unavailable. Migration 0029 may still be pending.</p>:
     !rows.length?<p>No world-first discoveries have been publicly recorded in this world yet.</p>:
     rows.map((item,i)=><article key={item.locationId} style={{padding:20,border:'1px solid #39475c',borderRadius:8}}>
      <small>DISCOVERY {String(i+1).padStart(3,'0')} / {item.kind.toUpperCase().replaceAll('-',' ')}</small>
      <h2 style={{margin:'8px 0'}}>{item.locationName}</h2>
      <p><strong>{item.characterName}</strong> · Pilot {item.callsign}</p>
      <small>{item.region.replaceAll('-',' ')} · {new Date(item.discoveredAt).toLocaleString()}</small>
     </article>)}
   </section>
  </main>
 </div>;
}
