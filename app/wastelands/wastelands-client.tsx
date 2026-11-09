'use client';
import { useCallback,useEffect,useState } from 'react';
type Discovered={id:string;name:string;kind:string;region:string;description:string;discoveredAt:string;firstCallsign?:string;firstCharacter?:string;firstAt?:string};
type First={locationId:string;name:string;region:string;kind:string;callsign:string;characterName:string;discoveredAt:string};
type Event={type:string;title:string;body:string;occurredAt:string};
type View={serverId:string;character:{name:string;level:number};discoveries:Discovered[];worldFirsts:First[];events:Event[];nextExploreAt:number};
type Outcome={outcome?:string;first?:boolean;message?:string;error?:string;announcement?:{title:string;body:string}|null;location?:Discovered;nextExploreAt?:number};
export default function WastelandsClient(){
 const [data,setData]=useState<View|null>(null),[result,setResult]=useState<Outcome|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const refresh=useCallback(async()=>{
  const response=await fetch('/api/wastelands',{cache:'no-store'});
  const body=await response.json() as View&{error?:string};
  if(!response.ok)throw Error(body.error||'Could not load Wastelands.');
  setData(body);
 },[]);
 useEffect(()=>{void refresh().catch(e=>setError(e.message)).finally(()=>setLoading(false));},[refresh]);
 async function explore(){
  if(busy)return;setBusy(true);setError('');setResult(null);
  try{
   const response=await fetch('/api/wastelands',{method:'POST',credentials:'same-origin',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'explore'})});
   const body=await response.json() as Outcome;
   if(!response.ok)throw Error(body.error||'Explore attempt failed.');
   setResult(body);await refresh();
  }catch(e){setError(e instanceof Error?e.message:'Exploration failed.');}
  finally{setBusy(false);}
 }
 return <div className="wl-grid">
  <section className="wl-panel">
   <div className="wl-panel-kicker">SCANNER / RANDOM EXPLORATION</div>
   <h2>Search the Wastes</h2>
   <p>Each scan may discover a hidden dungeon, raider camp, secret facility, world boss signal, or limited-time event. Discovery chances and minimum levels are controlled by world administrators.</p>
   <div className="wl-scanner">
    <span>ACTIVE PILOT</span><strong>{data?data.character.name:'Connecting…'}</strong>
    <small>{data?'LEVEL '+data.character.level+' · '+data.serverId.toUpperCase():'Loading server…'}</small>
   </div>
   <button className="wl-main-button" disabled={loading||busy||!data} onClick={()=>void explore()}>{busy?'SCANNING…':'SCAN FOR HIDDEN LOCATIONS →'}</button>
   <p className="wl-muted">Scanners recharge after each attempt. Discovery does not currently grant XP, items, or initiate combat.</p>
   {error&&<p role="alert" className="wl-error">{error}</p>}
   {result&&<div className="wl-result" role="status">
    {result.first&&<strong className="wl-first">WORLD FIRST DISCOVERY!</strong>}
    <h3>{result.location?.name||(result.outcome==='quiet'?'No Signal Detected':'Exploration Result')}</h3>
    <p>{result.location?.description||result.message}</p>
    {result.location&&<small>{result.location.kind.replaceAll('-',' ')} · {result.location.region.replaceAll('-',' ')}</small>}
    {result.announcement&&<p className="wl-notice">{result.announcement.title}: {result.announcement.body}</p>}
   </div>}
  </section>
  <section className="wl-panel">
   <div className="wl-panel-kicker">SERVER TRANSMISSIONS</div>
   <h2>World Events</h2>
   {!data?.events.length?<p className="wl-muted">No world-first transmissions yet. The first discovery will create a server announcement.</p>:
    <ul className="wl-list">{data.events.map((event,i)=><li key={i}><strong>{event.title}</strong><p>{event.body}</p><small>{new Date(event.occurredAt).toLocaleString()}</small></li>)}</ul>}
  </section>
  <section className="wl-panel">
   <div className="wl-panel-kicker">PILOT SURVEY LOG</div>
   <h2>Your Discoveries</h2>
   {!data?.discoveries.length?<p className="wl-muted">You have not discovered any hidden locations on this server.</p>:
    <ul className="wl-list">{data.discoveries.map(item=><li key={item.id}><strong>{item.name}</strong><p>{item.description}</p><small>{item.kind.replaceAll('-',' ')} · {new Date(item.discoveredAt).toLocaleString()}</small></li>)}</ul>}
  </section>
  <section className="wl-panel">
   <div className="wl-panel-kicker">SERVER HISTORY</div>
   <h2>First Discoverers</h2>
   {!data?.worldFirsts.length?<p className="wl-muted">No publicly recognized discoveries yet. Secret locations remain concealed.</p>:
    <ul className="wl-list">{data.worldFirsts.map(first=><li key={first.locationId}><strong>{first.name}</strong><p>{first.callsign} / {first.characterName}</p><small>First discovered {new Date(first.discoveredAt).toLocaleString()}</small></li>)}</ul>}
  </section>
 </div>;
}
