'use client';
import {useCallback,useEffect,useState} from 'react';

type Dungeon={id:string;name:string;serverId:string;visibility:string;kind:string};
type Requirement='none'|'conduit_clue'|'guardian_key';
type Branch={id:string;parentLocationId:string;parentName:string;serverId:string;name:string;chanceBasisPoints:number|null;accessRequirement:Requirement;enabled:number|boolean;revision:number;hasOutcomes:number};
export default function SecretBranchEditor({locations}:{locations:Dungeon[]}){
 const dungeons=locations.filter(location=>location.kind==='dungeon');
 const [branches,setBranches]=useState<Branch[]>([]),[parentId,setParentId]=useState(''),[name,setName]=useState(''),[chance,setChance]=useState(''),[requirement,setRequirement]=useState<Requirement>('none'),[enabled,setEnabled]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const refresh=useCallback(async()=>{const response=await fetch('/api/admin/wastelands/secret-branches',{cache:'no-store'});
  const body=await response.json() as {branches?:Branch[];error?:string};if(!response.ok)throw Error(body.error||'Secret branch records are unavailable.');setBranches(body.branches||[]);},[]);
 useEffect(()=>{void refresh().catch(e=>setError(e.message));},[refresh]);
 function select(id:string){setParentId(id);const existing=branches.find(branch=>branch.parentLocationId===id);
  setName(existing?.name||'Hidden Guardian');setChance(existing?.chanceBasisPoints===null||existing?.chanceBasisPoints===undefined?'':String(existing.chanceBasisPoints));setRequirement(existing?.accessRequirement||'none');setEnabled(Boolean(existing?.enabled));setError('');setMessage('');}
 async function save(){
  if(busy||!parentId)return;setBusy(true);setError('');setMessage('');
  const previous=branches.find(branch=>branch.parentLocationId===parentId);
  try{const response=await fetch('/api/admin/wastelands/secret-branches',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({parentLocationId:parentId,name,chanceBasisPoints:chance===''?null:Number(chance),accessRequirement:requirement,enabled,revision:previous?.revision??null})});
   const body=await response.json() as {error?:string};if(!response.ok)throw Error(body.error||'Unable to save secret boss.');
   await refresh();setMessage(enabled?'Secret boss enabled. Eligible room-one claims will roll its configured chance.':'Secret boss saved disabled. No discovery rolls will occur.');
  }catch(e){setError(e instanceof Error?e.message:'Unable to save secret boss.');}finally{setBusy(false);}
 }
 const inputStyle={background:'#111b28',color:'#fff',padding:10,border:'1px solid #526178',borderRadius:5,width:'100%'} as const;
 const selected=branches.find(branch=>branch.parentLocationId===parentId);
 return <section style={{display:'grid',gap:14,padding:22,background:'#162130',border:'1px solid #354559',borderRadius:10}}>
  <h2 style={{margin:0}}>Optional Secret Bosses</h2>
  <p style={{margin:0,color:'#adbcd0'}}>One optional boss per dungeon. A claimed room-one victory rolls the configured chance once for that robot and replay cycle. Disabled branches and unconfigured chances never roll. The hidden boss uses normal Boss combat rewards.</p>
  {!dungeons.length?<p>Create a dungeon before configuring a secret boss.</p>:<>
   <label>Dungeon<select style={inputStyle} value={parentId} onChange={e=>select(e.target.value)}><option value="">Choose a dungeon</option>{dungeons.map(dungeon=><option key={dungeon.id} value={dungeon.id}>{dungeon.name} · {dungeon.serverId} · {dungeon.visibility}</option>)}</select></label>
   {parentId&&<><label>Boss name<input style={inputStyle} value={name} maxLength={80} onChange={e=>setName(e.target.value)}/></label>
    <label>Discovery chance (basis points: 1–9,999; never guaranteed)<input style={inputStyle} type="number" min={1} max={9999} value={chance} onChange={e=>setChance(e.target.value)} placeholder="Unset while disabled"/></label>
    <label>Entry requirement<select style={inputStyle} value={requirement} disabled={Boolean(selected?.hasOutcomes)} onChange={e=>setRequirement(e.target.value as Requirement)}><option value="none">Revealed branch only</option><option value="conduit_clue">Conduit clue · claim room one on Conduit route</option><option value="guardian_key">Guardian key · claim the dungeon guardian</option></select>{selected?.hasOutcomes?<small>Existing player outcomes lock this access rule.</small>:null}</label>
    <label style={{display:'flex',gap:9,alignItems:'center'}}><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)} disabled={!chance}/> Enable this branch</label>
    <button type="button" disabled={busy||!name.trim()||enabled&&!chance} onClick={()=>void save()}>{busy?'SAVING…':'SAVE SECRET BOSS'}</button>
    <small>Chance and reward balance must be reviewed before enabling a branch on a live world. Hidden outcomes remain private until discovered.</small></>}
  </>}
  {error&&<p role="alert" style={{color:'#ff9696'}}>{error}</p>}{message&&<p role="status" style={{color:'#9be6bc'}}>{message}</p>}
 </section>;
}
