'use client';
import Link from 'next/link';
import WastelandBattle from './wasteland-battle';
import { useCallback,useEffect,useState } from 'react';
import exploreNav from '../../public/game/explore-nav.json';

type Discovered={id:string;name:string;kind:string;region:string;description:string;visibility?:string;minimumLevel?:number;patrolsCleared?:number;campStageCleared?:number;dungeonRoomsCleared?:number;resetMode?:string;nextCampResetAt?:string|null;lastPatrolAt?:string|null;firstCampClearAt?:string|null;firstDungeonClearAt?:string|null;discoveredAt:string;linked?:boolean;firstCallsign?:string;firstCharacter?:string;firstAt?:string};
type First={locationId:string;name:string;region:string;kind:string;callsign:string;characterName:string;discoveredAt:string};
type Event={type:string;title:string;body:string;occurredAt:string};
type ScanLog={title:string;region:string;kind:string;category:string;message:string;occurredAt:string};
type SecretBranch={id:string;parentLocationId:string;name:string;accessRequirement:'none'|'conduit_clue'|'guardian_key';entryReady:number;clearedAt:string|null};
type DungeonObjective={locationId:string;objective:'conduit_clue'|'guardian_key';earnedAt:string};
type LinkedDungeon={id:string;sourceLocationId:string;targetLocationId:string;targetName:string;targetRegion:string;targetDescription:string;minimumLevel:number;revealedAt:string;dungeonRoomsCleared:number};
type SecretCache={locationId:string;scrapAwarded:number;equipmentName:string|null;recoveredAt:string};
type Region={id:string;name:string;level:number;range:string;description:string;tone:string};
type View={serverId:string;pilot:number;character:{name:string;level:number};regions:Region[];discoveries:Discovered[];worldFirsts:First[];events:Event[];scanLog:ScanLog[];secretBranches:SecretBranch[];linkedDungeons:LinkedDungeon[];secretCaches:SecretCache[];dungeonObjectives:DungeonObjective[];nextExploreAt:number};
type Outcome={outcome?:string;first?:boolean;message?:string;error?:string;announcement?:{title:string;body:string}|null;location?:Discovered;report?:{category:string;title:string;message:string}|null;reward?:{scrap:number};nextExploreAt?:number};
type Tab='scan'|'hunt'|'locations'|'intel'|'events'|'firsts';
const fallbackRegions:Region[]=[
 {id:'outskirts',name:'Rustbelt Outskirts',range:'1–15',level:1,description:'The broken factory perimeter.',tone:'low'},
 {id:'scrapyard',name:'Scrapyard Expanse',range:'10–25',level:10,description:'Lost machinery and scavenger nests.',tone:'medium'},
 {id:'dead-highway',name:'Dead Highway',range:'20–40',level:20,description:'Raiders prowl the abandoned routes.',tone:'high'},
 {id:'forbidden-wastes',name:'Forbidden Wastes',range:'35–70',level:35,description:'Unstable gates and ancient war machines.',tone:'extreme'},
];
const fmt=(value:string)=>new Date(value).toLocaleString();
const titleCase=(s:string)=>s.replaceAll('-',' ').replace(/\b\w/g,x=>x.toUpperCase());
const tiles:{tab:Tab;icon:string;label:string;sub:string}[]=[
 {tab:'scan',icon:'◎',label:'Explore',sub:'Search for hidden locations'},
 {tab:'hunt',icon:'⚔',label:'Hunt',sub:'Enemies, XP & equipment'},
 {tab:'locations',icon:'⌖',label:'Locations',sub:'Your discovered sites'},
 {tab:'intel',icon:'▤',label:'Intel',sub:'Regions & transmissions'},
 {tab:'events',icon:'♧',label:'World Events',sub:'Server-wide discoveries'},
 {tab:'firsts',icon:'★',label:'Hall of Firsts',sub:'Recorded world firsts'},
];

export default function WastelandsClient({serverId}:{serverId:string}){
 const [data,setData]=useState<View|null>(null),[result,setResult]=useState<Outcome|null>(null);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [tab,setTab]=useState<Tab>('scan'),[regionId,setRegionId]=useState('outskirts');
 const [navOpen,setNavOpen]=useState(false);
 const [site,setSite]=useState<{id:string;name:string;kind:string;secretBranchId?:string;secretBranchName?:string}|null>(null);
 const [now,setNow]=useState(Date.now());
 const refresh=useCallback(async()=>{
  const response=await fetch('/api/wastelands?serverId='+encodeURIComponent(serverId),{cache:'no-store',credentials:'same-origin'});
  const body=await response.json() as View&{error?:string};
  if(!response.ok)throw Error(body.error||'Could not load Wastelands.');
  setData(body);
 },[serverId]);
 useEffect(()=>{void refresh().catch(e=>setError(e.message)).finally(()=>setLoading(false));},[refresh]);
 useEffect(()=>{const t=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(t);},[]);
 useEffect(()=>{const t=window.setInterval(()=>void refresh().catch(()=>{}),45000);return()=>window.clearInterval(t);},[refresh]);
 const regions=data?.regions||fallbackRegions;
 const selected=regions.find(r=>r.id===regionId)||regions[0];
 const selectedSite=site?data?.discoveries.find(location=>location.id===site.id):null;
 const selectedLink=site?data?.linkedDungeons?.find(link=>link.targetLocationId===site.id):null;
 const level=data?.character.level||1;
 const locked=level<selected.level;
 const seconds=Math.max(0,Math.ceil(((data?.nextExploreAt||0)-now)/1000));
 async function explore(){
  if(busy||locked||seconds>0)return;
  setBusy(true);setError('');setResult(null);
  try{
   const response=await fetch('/api/wastelands',{method:'POST',credentials:'same-origin',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'explore',region:regionId,serverId})});
   const body=await response.json() as Outcome;
   if(!response.ok)throw Error(body.error||'Explore attempt failed.');
   setResult(body);await refresh();
  }catch(e){setError(e instanceof Error?e.message:'Exploration failed.');void refresh().catch(()=>{});}
  finally{setBusy(false);}
 }
 function enterSite(location:Discovered){setRegionId(location.region);setSite({id:location.id,name:location.name,kind:location.kind});setTab('hunt');}
 function enterLinked(link:LinkedDungeon){setRegionId(link.targetRegion);setSite({id:link.targetLocationId,name:link.targetName,kind:'dungeon'});setTab('hunt');}
 function enterSecret(location:Discovered,branch:SecretBranch){setRegionId(location.region);setSite({id:location.id,name:location.name,kind:location.kind,secretBranchId:branch.id,secretBranchName:branch.name});setTab('hunt');}
 const latest=data?.events?.[0];
 return <div className="wl-dashboard">
  <aside className={'wl-town-nav'+(navOpen?' is-open':'')}>
   <div className="wl-aside-heading">EXPLORE / DISTRICTS</div>
   <button type="button" className="wl-menu-toggle" aria-expanded={navOpen} aria-controls="wl-district-links" onClick={()=>setNavOpen(!navOpen)}>DESTINATIONS <span aria-hidden="true">▾</span></button>
   <nav id="wl-district-links" aria-label="Explore destinations">
    {exploreNav.map((entry,index)=><div key={entry.id}>
     {(index===0||exploreNav[index-1].group!==entry.group)&&<span className="wl-nav-group">{({hub:'CITY HUB',field:'FIELD OPERATIONS',services:'CITY SERVICES',combat:'COMBAT',character:'YOUR ROBOT'} as Record<string,string>)[entry.group]||entry.group}</span>}
     {entry.id==='wastelands'?<div className="wl-town-link is-active" aria-current="page"><span aria-hidden="true">{entry.icon}</span><div><strong>{entry.label}</strong><small>{entry.description}</small></div></div>:<Link href={entry.href} className="wl-town-link"><span aria-hidden="true">{entry.icon}</span><div><strong>{entry.label}</strong><small>{entry.description}</small></div></Link>}
    </div>)}
   </nav>
  </aside>

  <div className="wl-center-column">
   {latest&&<section className="wl-announcement" role="region" aria-label="Latest server announcement">
    <div className="wl-announcement-tag">◉ WORLD SYSTEM / SERVER TRANSMISSION</div>
    <div className="wl-announcement-content"><div><strong>{latest.title}</strong><p>{latest.body}</p></div><span>WORLD FIRST</span></div>
   </section>}
   <section className="wl-landscape" aria-labelledby="wasteland-title">
    <div className="wl-hero-content">
     <span className="wl-kicker">IRONCLAD / OUTSIDE THE WALLS</span>
     <h1 id="wasteland-title">THE WASTELANDS</h1>
     <p>A lawless expanse of ruined industry, rogue machines, secret facilities and undiscovered threats.</p>
    </div>
   </section>
   <nav className="wl-tabs" aria-label="Wastelands sections">
    {tiles.map(tile=><button key={tile.tab} type="button" onClick={()=>setTab(tile.tab)} className={tab===tile.tab?'is-active':''} aria-current={tab===tile.tab?'page':undefined}>
     <span className="wl-tab-icon">{tile.icon}</span><strong>{tile.label}</strong><small>{tile.sub}</small>
    </button>)}
   </nav>
   {error&&<div className="wl-error" role="alert">{error}</div>}
   {tab==='scan'&&<><div className="wl-main-grid">
    <section className="wl-panel wl-expedition">
     <div className="wl-panel-heading"><span>EXPLORATION / FIELD OPS</span><h2>Explore the Wastelands</h2></div>
     <div className="wl-pilot"><div className="wl-pilot-glyph" aria-hidden="true">◈</div><div><small>ACTIVE ROBOT</small><strong>{data?.character.name||'Connecting...'}</strong><span>LV. {level} · {data?.serverId?.toUpperCase()||'—'}</span></div></div>
     <p>Choose a region and scan for hidden dungeons, raider camps, world-boss signals, and lost installations. First discoverers become part of server history.</p>
     <label className="wl-region-select-label" htmlFor="wl-region-select">SELECT EXPEDITION REGION</label>
     <select id="wl-region-select" value={regionId} onChange={e=>{setRegionId(e.target.value);setSite(null);setResult(null);}}>
      {regions.map(r=><option key={r.id} value={r.id}>{r.name} · Lv {r.range}</option>)}
     </select>
     <div className="wl-region-brief"><span>{selected.description}</span><strong className={locked?'wl-high-threat':''}>{locked?'LOCKED · LEVEL '+selected.level+' REQUIRED':'REGION ACCESS GRANTED'}</strong></div>
     <button className="wl-primary" onClick={()=>void explore()} disabled={loading||busy||!data||locked||seconds>0}>
      {busy?'SCANNING REGION…':locked?'REGION LOCKED':seconds?'SCANNER RECHARGING · '+seconds+'s':'◎ BEGIN EXPLORATION'}
     </button>
     <p className="wl-disclaimer">Scans can reveal hidden sites. On an unsuccessful scan: 10% ambush, 25% recover 1 shared Scrap, 65% field report. The scanner recharges for 15 seconds. Ambush rewards come only from a claimed victory.</p>
     <button className="wl-secondary-link wl-hunt-switch" onClick={()=>setTab('hunt')}>⚔ HUNT ENEMIES FOR XP & LOOT →</button>
     {result&&<div className="wl-result" role="status">{result.first&&<span className="wl-first">★ WORLD FIRST DISCOVERY ★</span>}
      <h3>{result.location?.name||result.report?.title||(result.outcome==='quiet'?'NO SIGNAL DETECTED':'EXPLORATION COMPLETE')}</h3>
      <p>{result.location?.description||result.report?.message||result.message}</p>
      {result.report&&<small>{result.report.category} · {result.message} {result.reward?'Reward: +1 Scrap.':'No rewards were awarded.'}</small>}
      {result.outcome==='ambush'&&<button type="button" className="wl-secondary-link" onClick={()=>setTab('hunt')}>⚔ CONTINUE AMBUSH →</button>}
      {result.location&&<small>{titleCase(result.location.kind)} · {titleCase(result.location.region)}</small>}
      {['raider-camp','dungeon'].includes(result.location?.kind||'')&&<button type="button" className="wl-secondary-link" onClick={()=>enterSite(result.location!)}>⚔ {result.location?.kind==='dungeon'?'ENTER THIS DUNGEON':'PATROL THIS RAIDER CAMP'} →</button>}
      {result.announcement&&<p className="wl-notice">{result.announcement.body}</p>}
     </div>}
    </section>
    <section className="wl-panel wl-regions">
     <div className="wl-panel-heading"><span>THREAT / SCOUTING</span><h2>Region Overview</h2></div>
     {regions.map(r=><button type="button" key={r.id} onClick={()=>{setRegionId(r.id);setSite(null);setResult(null);}} className={'wl-region-row '+(regionId===r.id?'is-selected':'')}>
      <span className={'wl-region-icon region-'+r.id} aria-hidden="true">◆</span>
      <span className="wl-region-details"><strong>{r.name}</strong><small>Level {r.range}</small></span>
      <span className={'wl-region-status '+(level<r.level?'locked':'unlocked')}>{level<r.level?'⊘ LOCKED':'✓ OPEN'}</span>
     </button>)}
    </section>
   </div><section className="wl-panel wl-scan-history" aria-label="Recent field reports">
    <div className="wl-panel-heading"><span>CHARACTER / FIELD LOG</span><h2>Recent Scans</h2></div>
    {!data?.scanLog.length?<p className="wl-empty">No scans recorded for this robot yet.</p>:<ul className="wl-event-list">{data.scanLog.map((entry,index)=><li key={entry.occurredAt+'-'+index}>
     <span>{entry.category} · {titleCase(entry.region)}</span><h3>{entry.title}</h3><p>{entry.message}</p><small>{fmt(entry.occurredAt)} · {entry.kind==='discovery'?'Location discovered':entry.kind==='scavenge'?'+1 Scrap':entry.kind==='ambush'?'Fight in Hunt':'No rewards awarded'}</small>
    </li>)}</ul>}
   </section></>}
   {tab==='hunt'&&<div className="wl-hunt-wrapper">
    <section className="wl-panel">
     <div className="wl-panel-heading"><span>FIELD DEPLOYMENT / REGION</span><h2>Choose Hunting Grounds</h2></div>
     <label className="wl-region-select-label" htmlFor="wl-hunt-region">WASTELANDS REGION</label>
     <select className="wl-hunt-region-select" id="wl-hunt-region" value={regionId} onChange={event=>{setRegionId(event.target.value);setSite(null);}}>
      {regions.map(r=><option key={r.id} value={r.id}>{r.name} · Levels {r.range}{level<r.level?' (Locked)':''}</option>)}
     </select>
     <p className="wl-hunt-intro">{selected.description} {locked?'Your robot must reach Level '+selected.level+' to enter.':'Your robot meets the minimum level requirement.'}</p>
    </section>
    {data&&<WastelandBattle pilot={data.pilot} serverId={data.serverId} regionId={regionId} regionName={selected.name} locked={locked} site={site?{...site,stageCleared:site.kind==='dungeon'?(selectedSite?.dungeonRoomsCleared||selectedLink?.dungeonRoomsCleared||0):(selectedSite?.campStageCleared||0)}:null} onCancelSite={()=>setSite(null)} onRewards={()=>{if(site?.secretBranchId)setSite(null);void refresh().catch(()=>{});}} onViewLocations={()=>setTab('locations')} onContinueExploring={()=>{setSite(null);setTab('scan');void refresh().catch(()=>{});}}/>}
   </div>}
   {tab==='locations'&&<section className="wl-panel"><div className="wl-panel-heading"><span>PERSONAL EXPLORATION LOG</span><h2>Discovered Locations</h2></div>
    {!data?.discoveries.length?<p className="wl-empty">You have not discovered any hidden locations on this server.</p>:
     <div className="wl-record-grid">{data.discoveries.map(loc=>{
      const playable=['raider-camp','dungeon'].includes(loc.kind);
      const cleared=loc.kind==='dungeon'?(loc.dungeonRoomsCleared||0):(loc.campStageCleared||0);
      return <article className="wl-record" key={loc.id}><span>{titleCase(loc.kind)} / {titleCase(loc.region)}</span><h3>{loc.name}</h3><p>{loc.description}</p><small>{loc.linked?'Linked entrance revealed':'Discovered'} {fmt(loc.discoveredAt)}</small>
       {playable&&<div className="wl-camp-progress"><strong>{cleared>=2?(loc.kind==='dungeon'?'DUNGEON CLEARED':'CAMP SECURED'):`${loc.kind==='dungeon'?'ROOM':'STAGE'} ${cleared+1} OF 2`}</strong><small>{loc.patrolsCleared||0} lifetime claimed victories{loc.lastPatrolAt?` · Last ${fmt(loc.lastPatrolAt)}`:''}</small>{(loc.kind==='dungeon'?loc.firstDungeonClearAt:loc.firstCampClearAt)&&<small>First {loc.kind==='dungeon'?'cleared':'secured'} {fmt((loc.kind==='dungeon'?loc.firstDungeonClearAt:loc.firstCampClearAt)!)}</small>}<small>{loc.nextCampResetAt?`${titleCase(loc.resetMode||'')} replay resets ${fmt(loc.nextCampResetAt)}`:loc.resetMode==='manual'?'Reopens when staff starts a new cycle':'One-time clear'}</small></div>}
       {playable&&loc.visibility==='published'&&level>=(loc.minimumLevel||1)&&cleared<2&&<button type="button" className="wl-secondary-link" onClick={()=>enterSite(loc)}>⚔ {loc.kind==='dungeon'?(cleared?'CHALLENGE GUARDIAN':'ENTER DUNGEON'):(cleared?'CHALLENGE COMMANDER':'FIGHT CAMP PATROL')} →</button>}
      {(data.dungeonObjectives||[]).filter(objective=>objective.locationId===loc.id).map(objective=><div key={objective.objective} className="wl-camp-progress"><strong>{objective.objective==='conduit_clue'?'CONDUIT CLUE RECOVERED':'GUARDIAN KEY RECOVERED'}</strong><small>Claimed {fmt(objective.earnedAt)} for this dungeon cycle.</small></div>)}
      {(data.secretBranches||[]).filter(branch=>branch.parentLocationId===loc.id).map(branch=><div key={branch.id} className="wl-camp-progress"><strong>HIDDEN CHAMBER DISCOVERED · {branch.name}</strong>{branch.clearedAt?<small>Secret boss cleared {fmt(branch.clearedAt)}</small>:branch.entryReady?<button type="button" className="wl-secondary-link" onClick={()=>enterSecret(loc,branch)}>⚔ ENTER SECRET BOSS CHAMBER →</button>:<small>Entry sealed · {branch.accessRequirement==='guardian_key'?'Claim the guardian key.':'Recover the clue by clearing room one on the Conduit route.'}</small>}</div>)}
      {(data.linkedDungeons||[]).filter(link=>link.sourceLocationId===loc.id).map(link=><div key={link.id} className="wl-camp-progress"><strong>LINKED DUNGEON REVEALED · {link.targetName}</strong><small>{link.targetDescription} · Level {link.minimumLevel}+ · {titleCase(link.targetRegion)}</small><small>Revealed {fmt(link.revealedAt)}</small>{link.dungeonRoomsCleared>=2?<small>Linked dungeon cleared in its current cycle.</small>:level<link.minimumLevel?<small>Reach Level {link.minimumLevel} to enter.</small>:<button type="button" className="wl-secondary-link" onClick={()=>enterLinked(link)}>⚔ ENTER LINKED DUNGEON →</button>}</div>)}
      {(data.secretCaches||[]).filter(cache=>cache.locationId===loc.id).map(cache=><div key={cache.recoveredAt} className="wl-camp-progress"><strong>SECRET CACHE RECOVERED</strong>{cache.scrapAwarded>0&&<small>+{cache.scrapAwarded.toLocaleString()} Scrap saved to the shared material bank.</small>}{cache.equipmentName&&<small>{cache.equipmentName} added to this robot’s backpack.</small>}<small>Claimed {fmt(cache.recoveredAt)}</small></div>)}
      </article>;})}</div>}
   </section>}
   {tab==='intel'&&<section className="wl-panel"><div className="wl-panel-heading"><span>REGIONAL INTELLIGENCE</span><h2>Wasteland Threat Briefing</h2></div>
    <div className="wl-record-grid">{regions.map(r=><article className="wl-record" key={r.id}><span>THREAT LEVEL / {r.tone.toUpperCase()}</span><h3>{r.name}</h3><p>{r.description}</p><small>Recommended access: Level {r.level}+</small></article>)}</div>
    <p className="wl-disclaimer">Intel reports are region guides, not proof that a dungeon or boss has spawned.</p>
   </section>}
   {tab==='events'&&<section className="wl-panel"><div className="wl-panel-heading"><span>LIVE WORLD TRANSMISSIONS</span><h2>Server Events</h2></div>
    {!data?.events.length?<p className="wl-empty">No public world-first transmissions on this server yet.</p>:<ul className="wl-event-list">{data.events.map((e,i)=><li key={i}><span>◉ SYSTEM ANNOUNCEMENT</span><h3>{e.title}</h3><p>{e.body}</p><small>{fmt(e.occurredAt)}</small></li>)}</ul>}
   </section>}
   {tab==='firsts'&&<section className="wl-panel"><div className="wl-panel-heading"><span>PERMANENT WORLD HISTORY</span><h2>Hall of First Discoverers</h2></div>
    {!data?.worldFirsts.length?<p className="wl-empty">No publicly recognized world-first discoveries yet. Secret findings remain concealed.</p>:<ul className="wl-event-list">{data.worldFirsts.map(first=><li key={first.locationId}><span>★ FIRST DISCOVERY · {titleCase(first.kind)}</span><h3>{first.name}</h3><p>{first.characterName} · Pilot {first.callsign}</p><small>{fmt(first.discoveredAt)}</small></li>)}</ul>}
    <Link className="wl-secondary-link" href="/hall-of-fame/discoveries">OPEN PUBLIC HALL OF FIRSTS →</Link><Link className="wl-secondary-link" href="/hall-of-fame/discoveries?record=clears">VIEW FIRST CLEARS →</Link>
   </section>}
  </div>

  <aside className="wl-news-column">
   <section className="wl-panel wl-side-panel"><div className="wl-panel-heading"><span>SERVER / LIVE INTEL</span><h2>Active World Events</h2></div>
    {!data?.events.length?<p className="wl-empty">No active discovery announcements. Be the first to reveal a hidden location.</p>:
     data.events.slice(0,3).map((e,i)=><article className="wl-alert" key={i}><span className="wl-alert-icon">◉</span><div><strong>{e.title}</strong><p>{e.body}</p><small>{fmt(e.occurredAt)}</small></div></article>)}
    <p className="wl-disclaimer">Countdowns and server-wide boss encounters are upcoming gameplay features.</p>
   </section>
   <section className="wl-panel wl-side-panel"><div className="wl-panel-heading"><span>LEGENDARY HISTORY</span><h2>Recent Discoveries</h2></div>
    {!data?.worldFirsts.length?<p className="wl-empty">No world firsts recorded yet.</p>:data.worldFirsts.slice(0,4).map(first=><article className="wl-first-row" key={first.locationId}><span className="wl-first-symbol">★</span><div><strong>{first.name}</strong><p>{titleCase(first.kind)} / {first.region.replaceAll('-',' ')}</p><small>{first.callsign} · {fmt(first.discoveredAt)}</small></div></article>)}
    <Link className="wl-secondary-link" href="/hall-of-fame/discoveries">VIEW ALL FIRSTS →</Link>
   </section>
  </aside>
 </div>;
}
