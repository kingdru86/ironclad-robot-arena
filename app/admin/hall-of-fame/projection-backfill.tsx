'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Cursor = { userId: string; worldId: string };
type WorldStatus = { server_id:string; name:string; mode:string; is_active:number; entries:number; updated_at:string|null };
type ProjectionStatus = { sourceSaves:number; projectedCharacters:number; lastCalculatedAt:string|null; worlds:WorldStatus[] };
type BatchResult = { processed:number; projected:number; skipped:number; done:boolean; nextCursor:Cursor|null; error?:string };

const formatTime = (value:string|null) => value ? new Date(value).toLocaleString() : 'Not calculated';

export default function HallOfFameBackfill() {
  const [status,setStatus]=useState<ProjectionStatus|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [progress,setProgress]=useState({saves:0,characters:0,skipped:0,batches:0});
  const cancelRequested=useRef(false);

  const refresh=useCallback(async()=>{
    const response=await fetch('/api/admin/hall-of-fame/backfill',{credentials:'same-origin',cache:'no-store'});
    const result=await response.json() as ProjectionStatus&{error?:string};
    if(!response.ok)throw new Error(result.error||'Could not load projection status.');
    setStatus(result);
  },[]);

  useEffect(()=>{refresh().catch(error=>setMessage(error instanceof Error?error.message:'Could not load projection status.'));},[refresh]);

  async function reconcile() {
    if(busy)return;
    setBusy(true);setMessage('Reconciliation started. Keep this page open.');setProgress({saves:0,characters:0,skipped:0,batches:0});cancelRequested.current=false;
    let cursor:Cursor|undefined;
    let totals={saves:0,characters:0,skipped:0,batches:0};
    try {
      for(let batch=0;batch<10000&&!cancelRequested.current;batch++) {
        const response=await fetch('/api/admin/hall-of-fame/backfill',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({limit:50,...(cursor?{cursor}:{})})});
        const result=await response.json() as BatchResult;
        if(!response.ok)throw new Error(result.error||'Reconciliation could not continue.');
        totals={saves:totals.saves+result.processed,characters:totals.characters+result.projected,skipped:totals.skipped+result.skipped,batches:totals.batches+1};
        setProgress(totals);
        if(result.done){setMessage(`Reconciliation complete. ${totals.saves} saves inspected and ${totals.characters} characters projected${totals.skipped?`; ${totals.skipped} malformed or conflicting saves skipped`:''}.`);break;}
        if(!result.nextCursor||JSON.stringify(result.nextCursor)===JSON.stringify(cursor))throw new Error('Reconciliation stopped because the server cursor did not advance.');
        cursor=result.nextCursor;
        if(batch===9999)throw new Error('Reconciliation reached its safety batch limit. Run it again to continue.');
      }
      if(cancelRequested.current)setMessage(`Reconciliation paused after ${totals.saves} saves. Running it again safely restarts the idempotent scan.`);
      await refresh();
    } catch(error) { setMessage(error instanceof Error?error.message:'Reconciliation failed.'); }
    finally { setBusy(false); }
  }

  return <section className="admin-hof-operation" aria-labelledby="hof-projection-title">
    <div className="admin-hof-title"><div><span>08.2 / PROJECTION RECONCILIATION</span><h2 id="hof-projection-title">RANKING INDEX STATUS</h2></div><a className="portal-secondary" href="/hall-of-fame">OPEN PUBLIC RANKINGS</a></div>
    <p>Existing saves remain authoritative. This operation reads each world save, assigns missing public character identities with revision protection, and idempotently updates the public ranking projection.</p>
    <div className="admin-hof-metrics"><div><span>SOURCE SAVES</span><strong>{status?.sourceSaves??'—'}</strong></div><div><span>PROJECTED CHARACTERS</span><strong>{status?.projectedCharacters??'—'}</strong></div><div><span>LAST CALCULATED</span><strong>{status?formatTime(status.lastCalculatedAt):'—'}</strong></div></div>
    {status?.worlds?.length ? <div className="admin-hof-worlds">{status.worlds.map(world=><div key={world.server_id}><span>{world.mode.toUpperCase()} · {world.is_active?'ACTIVE':'ARCHIVED'}</span><strong>{world.name}</strong><small>{Number(world.entries)||0} ranked characters · {formatTime(world.updated_at)}</small></div>)}</div> : null}
    {busy&&<div className="admin-hof-progress" aria-label="Reconciliation progress"><span>SAVES {progress.saves}</span><span>CHARACTERS {progress.characters}</span><span>SKIPPED {progress.skipped}</span><span>BATCHES {progress.batches}</span></div>}
    <div className="admin-hof-actions"><button className="portal-primary" type="button" disabled={busy} onClick={reconcile}>{busy?'RECONCILING…':'RECONCILE ALL SAVES'}</button>{busy&&<button className="portal-secondary" type="button" onClick={()=>{cancelRequested.current=true;}}>PAUSE AFTER THIS BATCH</button>}<button className="portal-secondary" type="button" disabled={busy} onClick={()=>refresh().catch(error=>setMessage(error instanceof Error?error.message:'Could not refresh status.'))}>REFRESH STATUS</button></div>
    <p className="admin-hof-message" role="status" aria-live="polite">{message}</p>
  </section>;
}
