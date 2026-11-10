'use client';
import { useCallback,useEffect,useRef,useState,type FormEvent } from 'react';
import SecretBranchEditor from './secret-branch-editor';
import DungeonLinkEditor from './dungeon-link-editor';
import SecretCacheEditor from './secret-cache-editor';
type Location={id:string;serverId:string;name:string;description:string;region:string;kind:string;minimumLevel:number;discoveryChance:number;revealMode:string;resetMode:string;visibility:string;firstCallsign:string|null;firstCharacter:string|null};
const kinds=['dungeon','world-boss','raider-camp','hidden-facility','event'];
const regions=['outskirts','scrapyard','dead-highway','forbidden-wastes'];
const readJson=async(response:Response)=>{const body=await response.json() as {error?:string;locations?:Location[]};if(!response.ok)throw Error(body.error||'Request failed.');return body;};
export default function WastelandsEditor({servers}:{servers:{id:string;name:string}[]}){
 const [locations,setLocations]=useState<Location[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [backfillCursor,setBackfillCursor]=useState<string|undefined>();
 const resetRequests=useRef(new Map<string,string>());
 const [serverId,setServerId]=useState(servers[0]?.id||'');
 const [name,setName]=useState(''),[description,setDescription]=useState('');
 const [kind,setKind]=useState('dungeon'),[region,setRegion]=useState('scrapyard');
 const [minimumLevel,setMinimumLevel]=useState(1),[discoveryChance,setDiscoveryChance]=useState(100);
 const [revealMode,setRevealMode]=useState('rumor'),[resetMode,setResetMode]=useState('never');
 const refresh=useCallback(async()=>{const body=await readJson(await fetch('/api/admin/wastelands',{cache:'no-store'}));setLocations(body.locations||[]);},[]);
 useEffect(()=>{void refresh().catch(e=>setError(e.message));},[refresh]);
 async function create(e:FormEvent){
  e.preventDefault();if(busy)return;setBusy(true);setError('');setMessage('');
  try{await readJson(await fetch('/api/admin/wastelands',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({serverId,name,description,kind,region,minimumLevel,discoveryChance,revealMode,resetMode})}));
   setMessage('Draft location created. Review it below and publish when ready.');setName('');setDescription('');await refresh();
  }catch(e){setError(e instanceof Error?e.message:'Could not create location.');}finally{setBusy(false);}
 }
 async function update(id:string,visibility:string,mode?:string){
  if(busy)return;setBusy(true);setError('');setMessage('');
  try{await readJson(await fetch('/api/admin/wastelands',{method:'PATCH',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({id,visibility,revealMode:mode})}));
   setMessage('Location status updated.');await refresh();
  }catch(e){setError(e instanceof Error?e.message:'Could not update location.');}finally{setBusy(false);}
 }
 async function reconcileFirstClears(){
  if(busy)return;setBusy(true);setError('');setMessage('');
  try{
   let cursor:string|undefined=backfillCursor,processed=0,recorded=0,done=false;
   for(let batch=0;batch<40&&!done;batch++){
    const response=await fetch('/api/admin/wastelands/first-clears',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cursor})});
    const result=await response.json() as {error?:string;processed?:number;recorded?:number;done?:boolean;nextCursor?:string|null};
    if(!response.ok)throw Error(result.error||'Could not reconcile first clears.');
    processed+=result.processed||0;recorded+=result.recorded||0;done=Boolean(result.done);cursor=result.nextCursor||undefined;
   }
   setBackfillCursor(done?undefined:cursor);
   setMessage(`Checked ${processed} public camp and dungeon locations; ${recorded} historical first-clear records added or corrected.${done?'':' Run again to continue.'}`);
  }catch(e){setError(e instanceof Error?e.message:'Could not reconcile first clears.');}finally{setBusy(false);}
 }
 async function resetLocation(loc:Location){
  if(busy||!window.confirm(`Open a new manual clear cycle for ${loc.name}? Previous battles, rewards and first-clear records will be preserved.`))return;
  setBusy(true);setError('');setMessage('');
  const requestId=resetRequests.current.get(loc.id)||crypto.randomUUID();
  resetRequests.current.set(loc.id,requestId);
  try{
   const response=await fetch('/api/admin/wastelands/reset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({locationId:loc.id,requestId,confirmed:true})});
   const result=await response.json() as {error?:string;applied?:boolean};
   if(!response.ok)throw Error(result.error||'Manual reset failed.');
   resetRequests.current.delete(loc.id);
   setMessage(result.applied?`${loc.name} is open for a new clear cycle.`:`${loc.name} was already reset by this request.`);
  }catch(e){setError(e instanceof Error?e.message:'Manual reset failed. Retry the same action.');}finally{setBusy(false);}
 }
 const labelStyle={display:'grid',gap:5,fontSize:12,fontWeight:700,color:'#aebed1'} as const;
 const inputStyle={background:'#111b28',color:'#fff',padding:10,border:'1px solid #526178',borderRadius:5,width:'100%'} as const;
 return <section style={{display:'grid',gap:24,padding:'20px 0'}}>
  <section style={{display:'flex',alignItems:'center',gap:14,flexWrap:'wrap',padding:18,background:'#162130',border:'1px solid #354559',borderRadius:10}}><div><h2 style={{margin:'0 0 5px'}}>Historical First Clears</h2><p style={{margin:0,color:'#adbcd0'}}>Find the earliest claimed commander and guardian victories. Existing saves and rewards stay untouched.</p></div><button type="button" disabled={busy} onClick={()=>void reconcileFirstClears()}>{busy?'CHECKING…':'RECONCILE FIRST CLEARS'}</button></section>
  <SecretBranchEditor locations={locations}/>
  <DungeonLinkEditor locations={locations}/>
  <SecretCacheEditor locations={locations}/>
  <form onSubmit={e=>void create(e)} style={{display:'grid',gap:16,background:'#162130',padding:22,border:'1px solid #354559',borderRadius:10}}>
   <h2 style={{margin:0}}>Create Hidden Location</h2>
   <p style={{margin:0,color:'#adbcd0'}}>New locations remain invisible until an administrator publishes them. Discovery chance is measured in basis points (100 = 1% per selected scan).</p>
   <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:14}}>
    <label style={labelStyle}>World<select style={inputStyle} value={serverId} onChange={e=>setServerId(e.target.value)}>{servers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    <label style={labelStyle}>Content Type<select style={inputStyle} value={kind} onChange={e=>setKind(e.target.value)}>{kinds.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
    <label style={labelStyle}>Region<select style={inputStyle} value={region} onChange={e=>setRegion(e.target.value)}>{regions.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
    <label style={labelStyle}>Minimum Level<input style={inputStyle} type="number" min={1} max={70} value={minimumLevel} onChange={e=>setMinimumLevel(Number(e.target.value))}/></label>
    <label style={labelStyle}>Discovery Chance (1–10,000)<input style={inputStyle} type="number" min={1} max={10000} value={discoveryChance} onChange={e=>setDiscoveryChance(Number(e.target.value))}/></label>
    <label style={labelStyle}>Announcement Privacy<select style={inputStyle} value={revealMode} onChange={e=>setRevealMode(e.target.value)}><option value="rumor">Rumor (no exact location)</option><option value="global">Reveal Location Name</option><option value="secret">Completely Secret</option></select></label>
    <label style={labelStyle}>Camp / Dungeon Replay<select style={inputStyle} value={resetMode} onChange={e=>setResetMode(e.target.value)}><option value="never">Never</option><option value="daily">Daily (00:00 UTC)</option><option value="weekly">Weekly (Monday 00:00 UTC)</option><option value="manual">Manual (staff reset)</option></select></label>
   </div>
   <label style={labelStyle}>Name<input style={inputStyle} required minLength={3} maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder="The Abyssal Forge"/></label>
   <label style={labelStyle}>Description<textarea style={inputStyle} required minLength={5} maxLength={600} rows={3} value={description} onChange={e=>setDescription(e.target.value)} placeholder="An ancient mechanical gate lies buried in the ruins."/></label>
   <button disabled={busy||!serverId} className="portal-primary" type="submit">{busy?'SAVING…':'CREATE DRAFT LOCATION'}</button>
  </form>
  {error&&<p role="alert" style={{color:'#ff9696'}}>{error}</p>}
  {message&&<p role="status" style={{color:'#9be6bc'}}>{message}</p>}
  <section style={{display:'grid',gap:12}}><h2>Managed Locations</h2>
   {!locations.length&&<p>No custom locations yet.</p>}
   {locations.map(loc=><article key={loc.id} style={{padding:18,border:'1px solid #43506a',borderRadius:8,display:'grid',gap:10,background:'#152031'}}>
    <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><strong>{loc.name}</strong><span>{loc.visibility.toUpperCase()}</span></div>
    <p style={{margin:0}}>{loc.description}</p>
    <small>{loc.serverId} / {loc.region} / {loc.kind} / Level {loc.minimumLevel}+ / {loc.discoveryChance/100}% selected-scan chance / Reveal: {loc.revealMode}</small>
    {loc.firstCallsign&&<small>WORLD FIRST: {loc.firstCallsign} ({loc.firstCharacter})</small>}
    <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
     {loc.visibility!=='published'&&<button disabled={busy} onClick={()=>void update(loc.id,'published')} type="button">PUBLISH</button>}
     {loc.visibility!=='disabled'&&<button disabled={busy} onClick={()=>void update(loc.id,'disabled')} type="button">DISABLE</button>}
     {loc.visibility!=='draft'&&<button disabled={busy} onClick={()=>void update(loc.id,'draft')} type="button">SET DRAFT</button>}
     {loc.revealMode!=='global'&&<button disabled={busy} onClick={()=>void update(loc.id,loc.visibility,'global')} type="button">PUBLICLY REVEAL</button>}
     {loc.resetMode==='manual'&&loc.visibility==='published'&&['raider-camp','dungeon'].includes(loc.kind)&&<button disabled={busy} onClick={()=>void resetLocation(loc)} type="button">OPEN NEW CLEAR CYCLE</button>}
    </div>
   </article>)}
  </section>
 </section>;
}
