'use client';
import Link from 'next/link';
import {useCallback,useEffect,useState} from 'react';

type Rival={slot:number;name:string;agency:string;targetBP:number;battlePower:number|null;level:number|null;wins:number;losses:number;challengeWins:number;challengeLosses:number;challengeDraws:number;challengeEscapes:number;publicCharacterId:string|null;ready:boolean};
type Fighter={name:string;hp:number;maxHp:number;energy:number;maxEnergy:number;classTechnique?:{name:string;cost:number}|null;supplies:{repair:number;energy:number}};
type Battle={id:string;version:number;mode:string;aiSlot?:number;status:string;outcome:string|null;turn:number;claimed:boolean;player:Fighter;enemy:Fighter;log:{turn:number;text:string}[]};
type Reply={battle?:Battle;reward?:{xp:number;credits:number;levelsGained:number};error?:string};
export default function AgencyRivalsClient({serverId,pilot}:{serverId:string;pilot:number}){
 const [rivals,setRivals]=useState<Rival[]>([]),[battle,setBattle]=useState<Battle|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[reward,setReward]=useState<Reply['reward']>(undefined);
 const load=useCallback(async()=>{
  const [roster,active]=await Promise.all([
   fetch('/api/agency-rivals',{credentials:'same-origin',cache:'no-store'}),
   fetch('/api/turn-battle?serverId='+encodeURIComponent(serverId),{credentials:'same-origin',cache:'no-store'})
  ]);
  const data=await roster.json() as {rivals?:Rival[];error?:string},current=await active.json() as Reply;
  if(!roster.ok)throw Error(data.error||'Unable to load agency rivals.');
  if(!active.ok)throw Error(current.error||'Unable to load battle.');
  setRivals(data.rivals||[]);setBattle(current.battle||null);
 },[serverId]);
 useEffect(()=>{void load().catch(e=>setError(e instanceof Error?e.message:'Unable to load rivals.'));},[load]);
 async function command(input:Record<string,unknown>){
  if(busy)return;setBusy(true);setError('');
  try{
   const response=await fetch('/api/turn-battle',{method:'POST',credentials:'same-origin',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({...input,serverId})});
   const data=await response.json() as Reply;
   if(!response.ok){if(response.status===409)await load().catch(()=>{});throw Error(data.error||'Rival challenge failed.');}
   if(data.battle)setBattle(data.battle);
   if(data.reward){setReward(data.reward);await load();}
  }catch(e){setError(e instanceof Error?e.message:'Rival challenge failed.');}finally{setBusy(false);}
 }
 const blocked=Boolean(battle&&battle.mode!=='agency-rival'&&(battle.status==='active'||battle.outcome==='victory'&&!battle.claimed));
 const claimable=Boolean(battle?.mode==='agency-rival'&&battle.status==='finished'&&battle.outcome==='victory'&&!battle.claimed);
 const fighting=Boolean(battle?.mode==='agency-rival'&&battle.status==='active');
 return <section className="wl-dashboard" aria-label="Agency rivals">
  <div className="wl-panel"><div className="wl-panel-heading"><span>ARENA / AGENCY ADVERSARIES</span><h2>Agency Rivals</h2></div>
   <p>Six persistent NPC competitors from the NSA, CIA and FBI train in each world. They use saved equipment and calculated Battle Power, and players can challenge them. Agency-exclusive equipment does not drop from challenges.</p>
   <p><Link href="/hall-of-fame">View Hall of Fame</Link> · <Link href="/wastelands">Return to Wastelands</Link></p>
   {error&&<p className="wl-error" role="alert">{error}</p>}
   {blocked&&<p className="wl-error">You have another active battle or unclaimed victory. Finish it before challenging a rival.</p>}
   <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:12,marginTop:18}}>
    {rivals.map(r=><article key={r.slot} className="wl-panel" style={{padding:16}}>
     <small>{r.agency} · {r.name.includes('Headquarters')?'HEADQUARTERS':'FIELD OPERATIVE'}</small>
     <h3 style={{margin:'8px 0'}}>{r.name}</h3>
     <p style={{margin:'8px 0'}}>Battle Power: <strong>{r.battlePower?.toLocaleString()??'Deploying...'}</strong></p>
     <p style={{margin:'8px 0'}}>Level {r.level??'—'} · PvE {r.wins} wins / {r.losses} losses</p>
     <p style={{margin:'8px 0'}}>Player challenges: {r.challengeWins} wins / {r.challengeLosses} losses{r.challengeDraws?` / ${r.challengeDraws} draws`:''}</p>
     {r.publicCharacterId&&<p><Link href={'/robots/'+encodeURIComponent(r.publicCharacterId)}>Inspect equipment</Link></p>}
     <button className="wl-primary" disabled={!r.ready||busy||blocked||fighting||claimable} onClick={()=>{setReward(undefined);void command({action:'start',source:'agency-rival',aiSlot:r.slot,pilot});}}>
      {busy?'PREPARING…':'CHALLENGE '+r.agency}
     </button>
    </article>)}
   </div>
  </div>
  {battle?.mode==='agency-rival'&&<div className="wl-panel" style={{marginTop:18}}>
   <div className="wl-panel-heading"><span>LIVE TURN-BASED CHALLENGE</span><h2>{battle.player.name} vs {battle.enemy.name}</h2></div>
   <p>Turn {battle.turn} · {battle.status.toUpperCase()}</p>
   <div className="wl-fighters">{[battle.player,battle.enemy].map((unit,i)=><article className={'wl-fighter '+(i?'is-enemy':'is-player')} key={i}>
    <strong>{unit.name}</strong>
    <p>HP: {Math.round(unit.hp).toLocaleString()} / {Math.round(unit.maxHp).toLocaleString()}</p>
    <progress value={unit.hp} max={unit.maxHp} style={{width:'100%'}}/>
    <p>Energy: {unit.energy} / {unit.maxEnergy}</p>
   </article>)}</div>
   <div className="wl-combat-log" role="log" aria-live="polite">{battle.log.slice(-12).map((event,i)=><p key={i}><span>T{event.turn}</span> {event.text}</p>)}</div>
   {fighting&&<div className="wl-combat-controls">
    <button disabled={busy} onClick={()=>void command({action:'turn',battleId:battle.id,version:battle.version,command:'attack'})}>Attack</button>
    <button disabled={busy||!battle.player.classTechnique||battle.player.energy<battle.player.classTechnique.cost} onClick={()=>void command({action:'turn',battleId:battle.id,version:battle.version,command:'skill',choice:'class-technique'})}>Class Skill</button>
    <button disabled={busy||battle.player.energy<25} onClick={()=>void command({action:'turn',battleId:battle.id,version:battle.version,command:'skill',choice:'shock-burst'})}>Shock Burst</button>
    <button disabled={busy||battle.player.energy<20} onClick={()=>void command({action:'turn',battleId:battle.id,version:battle.version,command:'skill',choice:'repair-pulse'})}>Repair</button>
    <button disabled={busy||battle.player.energy<15} onClick={()=>void command({action:'turn',battleId:battle.id,version:battle.version,command:'skill',choice:'phase-drive'})}>Phase Drive</button>
    <button disabled={busy} onClick={()=>void command({action:'turn',battleId:battle.id,version:battle.version,command:'skill',choice:'guard'})}>Guard</button>
    <button disabled={busy||battle.player.supplies.repair<1} onClick={()=>void command({action:'turn',battleId:battle.id,version:battle.version,command:'item',choice:'repair'})}>Repair Kit ({battle.player.supplies.repair})</button>
    <button disabled={busy||battle.player.supplies.energy<1} onClick={()=>void command({action:'turn',battleId:battle.id,version:battle.version,command:'item',choice:'energy'})}>Energy Cell ({battle.player.supplies.energy})</button>
    <button disabled={busy} onClick={()=>void command({action:'turn',battleId:battle.id,version:battle.version,command:'run'})}>Retreat</button>
   </div>}
   {claimable&&<button className="wl-primary" disabled={busy} onClick={()=>void command({action:'claim',battleId:battle.id,version:battle.version})}>Claim XP & Credits</button>}
   {battle.status==='finished'&&!claimable&&<p>{battle.outcome==='victory'?'Victory!':battle.outcome==='defeat'?'Defeat.':'Encounter concluded.'} You may challenge another rival.</p>}
   {reward&&<p role="status">+{reward.xp.toLocaleString()} XP · +{reward.credits.toLocaleString()} Credits · {reward.levelsGained} levels</p>}
  </div>}
 </section>;
}
