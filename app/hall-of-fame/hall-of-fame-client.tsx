'use client';
import { useCallback, useEffect, useState } from 'react';

type World = { id: string; name: string; type: 'seasonal' | 'blitz' | 'eternal'; round: number | null; archived?:boolean };
type Archive = World & { type:'seasonal'|'blitz';round:number;startedAt:number|null;endedAt:number|null };
type Entry = { rank:number; publicCharacterId:string; name:string; archetype:string; frame:string; level:number; rebirth:number; battlePower:number; isAi:boolean; world:World };
type Data = { world:World;worlds:World[];archives:Archive[];updatedAt:string|null;pagination:{page:number;pageSize:number;total:number;totalPages:number;maxEntries:number};entries:Entry[] };

const modeLabel = (world: World) => world.type === 'eternal' ? 'ETERNAL' : `${world.type === 'seasonal' ? 'SEASONAL' : 'BLITZ'} · ROUND ${world.round}`;
const archetypeNames:Record<string,string>={strength:'Juggernaut',trojan:'Ravager',dexterity:'Railgunner',assassin:'Phantom',ninja:'Specter',monk:'Lifeforge',pirate:'Bombardier',dragon_warrior:'Drakon',windwalker:'Zephyr',willpower:'Aegis',intelligence:'Pyrocore',thunderstriker:'Voltstriker'};
const archetypeLabel = (value:string) => (archetypeNames[value]??value.replaceAll('_',' ')).toUpperCase();

export default function HallOfFameClient({ worlds,initialWorldId }:{ worlds:World[];initialWorldId?:string }) {
  const [worldId,setWorldId]=useState(initialWorldId??worlds.find(world=>world.type==='seasonal')?.id??worlds[0]?.id??'');
  const [page,setPage]=useState(1),[search,setSearch]=useState(''),[query,setQuery]=useState('');
  const [data,setData]=useState<Data|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const load=useCallback(async()=>{
    if(!worldId){setError('Rankings are temporarily unavailable.');setLoading(false);return;}
    setLoading(true);setError('');
    try{
      const params=new URLSearchParams({world:worldId,category:'battle_power',page:String(page),pageSize:'25'});if(query)params.set('search',query);
      const response=await fetch(`/api/hall-of-fame?${params}`,{cache:'no-store'});const body=await response.json() as Data&{error?:string};
      if(!response.ok)throw Error(body.error||'Unable to load rankings.');setData(body);
    }catch(cause){setError(cause instanceof Error?cause.message:'Unable to load rankings.');}
    finally{setLoading(false);}
  },[worldId,page,query]);
  useEffect(()=>{void load();},[load]);
  const chooseWorld=(id:string)=>{setWorldId(id);setPage(1);setSearch('');setQuery('');};
  const archives=data?.archives??[];
  return <section className="hof-board" aria-label="Battle Power rankings">
    <div className="hof-tabs" role="tablist" aria-label="World leaderboard">{worlds.map(world=><button key={world.id} type="button" role="tab" aria-selected={world.id===worldId} onClick={()=>chooseWorld(world.id)}><strong>{world.type.toUpperCase()}</strong><span>{world.type==='eternal'?'ALL-TIME':`ROUND ${world.round}`}</span></button>)}</div>
    <div className="hof-toolbar"><div><span>RANKING CATEGORY</span><strong>BATTLE POWER</strong>{archives.length>0&&<label className="hof-archive-picker">COMPLETED ROUND<select value={data?.world.archived?worldId:''} onChange={event=>event.target.value&&chooseWorld(event.target.value)}><option value="">SELECT ARCHIVE</option>{archives.map(world=><option key={world.id} value={world.id}>{world.type.toUpperCase()} · ROUND {world.round} · {world.name}</option>)}</select></label>}</div><form onSubmit={event=>{event.preventDefault();setPage(1);setQuery(search.trim());}}><label htmlFor="hof-search">ROBOT LOOKUP</label><div><input id="hof-search" value={search} onChange={event=>setSearch(event.target.value.slice(0,18))} placeholder="SEARCH ROBOT NAME"/><button type="submit">SEARCH</button>{query&&<button type="button" className="hof-clear" onClick={()=>{setSearch('');setQuery('');setPage(1);}}>CLEAR</button>}</div></form></div>
    {data&&<div className="hof-meta"><span>{data.world.archived?'ARCHIVE / ':''}{modeLabel(data.world)} / {data.world.name.toUpperCase()}</span><span>{data.updatedAt?`${data.world.archived?'FINAL DATA':'UPDATED'} ${new Date(data.updatedAt).toLocaleString()}`:'AWAITING FIRST RANKED ROBOT'}</span></div>}
    {error?<div className="hof-state hof-error"><strong>RANKING LINK OFFLINE</strong><span>{error}</span><button type="button" onClick={()=>void load()}>RETRY</button></div>:loading&&!data?<div className="hof-state">CALCULATING ARENA STANDINGS…</div>:data&&<>
      <div className="hof-table-wrap"><table><thead><tr><th>RANK</th><th>ROBOT</th><th>ARCHETYPE</th><th>LEVEL</th><th>REBIRTH</th><th>WORLD</th><th>BP</th></tr></thead><tbody>{data.entries.map(entry=><tr key={entry.publicCharacterId} className={`${entry.rank<=3?`hof-place-${entry.rank}`:''} ${entry.isAi?'hof-ai':''}`}><td data-label="RANK"><b className="hof-rank">#{entry.rank}</b></td><td data-label="ROBOT"><a className="hof-robot-link" href={`/robots/${entry.publicCharacterId}`}><strong>{entry.name}{entry.isAi&&<em className="hof-ai-tag">AI</em>}</strong><small>{entry.frame}</small></a></td><td data-label="ARCHETYPE">{archetypeLabel(entry.archetype)}</td><td data-label="LEVEL">{entry.level}</td><td data-label="REBIRTH">{entry.rebirth}</td><td data-label="WORLD">{entry.world.type.toUpperCase()}</td><td data-label="BP"><b className="hof-bp">{entry.battlePower.toLocaleString()}</b></td></tr>)}</tbody></table></div>
      {!data.entries.length&&<div className="hof-state"><strong>NO RANKED ROBOTS FOUND.</strong><span>{query?'Try another robot name or world.':'Eligible robots will appear after their server save is synchronized.'}</span></div>}
      <div className="hof-pagination"><span>{data.pagination.total?`${(data.pagination.page-1)*data.pagination.pageSize+1}–${Math.min(data.pagination.page*data.pagination.pageSize,data.pagination.total)} OF ${data.pagination.total}`:'0 RANKED ROBOTS'}</span><div><button disabled={page<=1||loading} onClick={()=>setPage(value=>value-1)}>← PREVIOUS</button><b>PAGE {page} / {data.pagination.totalPages}</b><button disabled={page>=data.pagination.totalPages||loading} onClick={()=>setPage(value=>value+1)}>NEXT →</button></div></div>
    </>}
  </section>;
}
