'use client';
import {useCallback,useEffect,useState} from 'react';

type Dungeon={id:string;name:string;serverId:string;visibility:string;kind:string};
type Cache={id:string;locationId:string;locationName:string;serverId:string;chanceBasisPoints:number|null;scrapAmount:number|null;grantEquipment:number|boolean;enabled:number|boolean;revision:number};
export default function SecretCacheEditor({locations}:{locations:Dungeon[]}){
 const dungeons=locations.filter(location=>location.kind==='dungeon');
 const [caches,setCaches]=useState<Cache[]>([]),[locationId,setLocationId]=useState(''),[chance,setChance]=useState(''),[amount,setAmount]=useState(''),[grantEquipment,setGrantEquipment]=useState(false),[enabled,setEnabled]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const refresh=useCallback(async()=>{const response=await fetch('/api/admin/wastelands/secret-caches',{cache:'no-store'});
  const body=await response.json() as {caches?:Cache[];error?:string};if(!response.ok)throw Error(body.error||'Secret caches are unavailable.');setCaches(body.caches||[]);},[]);
 useEffect(()=>{void refresh().catch(e=>setError(e.message));},[refresh]);
 function select(id:string){setLocationId(id);const existing=caches.find(cache=>cache.locationId===id);
  setChance(existing?.chanceBasisPoints===null||existing?.chanceBasisPoints===undefined?'':String(existing.chanceBasisPoints));
  setAmount(existing?.scrapAmount===null||existing?.scrapAmount===undefined?'':String(existing.scrapAmount));
  setGrantEquipment(Boolean(existing?.grantEquipment));
  setEnabled(Boolean(existing?.enabled));setError('');setMessage('');}
 async function save(){
  if(busy||!locationId)return;setBusy(true);setError('');setMessage('');
  const previous=caches.find(cache=>cache.locationId===locationId);
  try{const response=await fetch('/api/admin/wastelands/secret-caches',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({locationId,chanceBasisPoints:chance===''?null:Number(chance),scrapAmount:amount===''?null:Number(amount),grantEquipment,enabled,revision:previous?.revision??null})});
   const body=await response.json() as {error?:string};if(!response.ok)throw Error(body.error||'Unable to save secret cache.');
   await refresh();setMessage(enabled?'Cache enabled. Eligible room-one claims will roll its configured chance.':'Cache saved disabled. It will not award rewards.');
  }catch(e){setError(e instanceof Error?e.message:'Unable to save secret cache.');}finally{setBusy(false);}
 }
 const inputStyle={background:'#111b28',color:'#fff',padding:10,border:'1px solid #526178',borderRadius:5,width:'100%'} as const;
 return <section style={{display:'grid',gap:14,padding:22,background:'#162130',border:'1px solid #354559',borderRadius:10}}>
  <h2 style={{margin:0}}>Secret Caches</h2>
  <p style={{margin:0,color:'#adbcd0'}}>A claimed room-one victory may uncover a cache. Scrap and optional equipment save with the normal battle reward. Caches start disabled with no chance or amount.</p>
  {!dungeons.length?<p>Create a dungeon before configuring a cache.</p>:<>
   <label>Dungeon<select style={inputStyle} value={locationId} onChange={e=>select(e.target.value)}><option value="">Choose a dungeon</option>{dungeons.map(dungeon=><option key={dungeon.id} value={dungeon.id}>{dungeon.name} · {dungeon.serverId} · {dungeon.visibility}</option>)}</select></label>
   {locationId&&<><label>Reveal chance (basis points: 1–9,999)<input style={inputStyle} type="number" min={1} max={9999} value={chance} onChange={e=>setChance(e.target.value)} placeholder="Unset while disabled"/></label>
    <label>Scrap award (1–1,000,000,000)<input style={inputStyle} type="number" min={1} max={1000000000} value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Unset while disabled"/></label>
    <label style={{display:'flex',gap:9,alignItems:'center'}}><input type="checkbox" checked={grantEquipment} onChange={e=>setGrantEquipment(e.target.checked)}/> Also grant one equipment item</label>
    <label style={{display:'flex',gap:9,alignItems:'center'}}><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)} disabled={!chance||!amount}/> Enable this cache</label>
    <button type="button" disabled={busy||enabled&&(!chance||!amount)} onClick={()=>void save()}>{busy?'SAVING…':'SAVE SECRET CACHE'}</button>
    <small>Equipment uses the existing item roll for the encounter tier and needs one free backpack slot after the normal drop. A full bank or backpack skips only that cache reward; ordinary battle rewards still apply. Cache outcomes cannot be rerolled.</small></>}
  </>}
  {error&&<p role="alert" style={{color:'#ff9696'}}>{error}</p>}{message&&<p role="status" style={{color:'#9be6bc'}}>{message}</p>}
 </section>;
}
