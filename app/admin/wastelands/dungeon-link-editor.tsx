'use client';
import {useCallback,useEffect,useState} from 'react';

type Dungeon={id:string;name:string;serverId:string;visibility:string;kind:string;revealMode:string};
type Link={id:string;sourceLocationId:string;targetLocationId:string;serverId:string;sourceName:string;targetName:string;chanceBasisPoints:number|null;enabled:number|boolean;revision:number};
export default function DungeonLinkEditor({locations}:{locations:Dungeon[]}){
 const dungeons=locations.filter(location=>location.kind==='dungeon');
 const [links,setLinks]=useState<Link[]>([]),[sourceId,setSourceId]=useState(''),[targetId,setTargetId]=useState(''),[chance,setChance]=useState(''),[enabled,setEnabled]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const refresh=useCallback(async()=>{const response=await fetch('/api/admin/wastelands/dungeon-links',{cache:'no-store'});
  const body=await response.json() as {links?:Link[];error?:string};if(!response.ok)throw Error(body.error||'Dungeon links are unavailable.');setLinks(body.links||[]);},[]);
 useEffect(()=>{void refresh().catch(e=>setError(e.message));},[refresh]);
 function select(id:string){setSourceId(id);const existing=links.find(link=>link.sourceLocationId===id);
  setTargetId(existing?.targetLocationId||'');setChance(existing?.chanceBasisPoints===null||existing?.chanceBasisPoints===undefined?'':String(existing.chanceBasisPoints));
  setEnabled(Boolean(existing?.enabled));setError('');setMessage('');}
 async function save(){
  if(busy||!sourceId||!targetId)return;setBusy(true);setError('');setMessage('');
  const previous=links.find(link=>link.sourceLocationId===sourceId);
  try{const response=await fetch('/api/admin/wastelands/dungeon-links',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({sourceLocationId:sourceId,targetLocationId:targetId,chanceBasisPoints:chance===''?null:Number(chance),enabled,revision:previous?.revision??null})});
   const body=await response.json() as {error?:string};if(!response.ok)throw Error(body.error||'Unable to save dungeon link.');
   await refresh();setMessage(enabled?'Link enabled. Eligible guardian claims will roll its configured chance.':'Link saved disabled. No reveal rolls will occur.');
  }catch(e){setError(e instanceof Error?e.message:'Unable to save dungeon link.');}finally{setBusy(false);}
 }
 const source=dungeons.find(dungeon=>dungeon.id===sourceId);
 const targets=dungeons.filter(dungeon=>dungeon.id!==sourceId&&dungeon.serverId===source?.serverId&&dungeon.revealMode==='secret');
 const inputStyle={background:'#111b28',color:'#fff',padding:10,border:'1px solid #526178',borderRadius:5,width:'100%'} as const;
 return <section style={{display:'grid',gap:14,padding:22,background:'#162130',border:'1px solid #354559',borderRadius:10}}>
  <h2 style={{margin:0}}>Linked Dungeons</h2>
  <p style={{margin:0,color:'#adbcd0'}}>A guardian clear may reveal an optional entrance to another published dungeon in the same world. The destination uses its own standard room fights, replay window and rewards. Every link starts disabled.</p>
  {!dungeons.length?<p>Create dungeons before configuring a link.</p>:<>
   <label>Source dungeon<select style={inputStyle} value={sourceId} onChange={e=>select(e.target.value)}><option value="">Choose a dungeon</option>{dungeons.map(dungeon=><option key={dungeon.id} value={dungeon.id}>{dungeon.name} · {dungeon.serverId} · {dungeon.visibility}</option>)}</select></label>
   {sourceId&&<><label>Secret destination dungeon<select style={inputStyle} value={targetId} onChange={e=>setTargetId(e.target.value)}><option value="">Choose a different dungeon</option>{targets.map(dungeon=><option key={dungeon.id} value={dungeon.id}>{dungeon.name} · {dungeon.visibility}</option>)}</select></label>
    <label>Reveal chance (basis points: 1–9,999; never guaranteed)<input style={inputStyle} type="number" min={1} max={9999} value={chance} onChange={e=>setChance(e.target.value)} placeholder="Unset while disabled"/></label>
    <label style={{display:'flex',gap:9,alignItems:'center'}}><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)} disabled={!chance||!targetId}/> Enable this link</label>
    <button type="button" disabled={busy||!targetId||enabled&&!chance} onClick={()=>void save()}>{busy?'SAVING…':'SAVE DUNGEON LINK'}</button>
    <small>Publish both dungeons and review the chance before enabling. A reveal belongs only to the character who claimed the source guardian victory.</small></>}
  </>}
  {error&&<p role="alert" style={{color:'#ff9696'}}>{error}</p>}{message&&<p role="status" style={{color:'#9be6bc'}}>{message}</p>}
 </section>;
}
