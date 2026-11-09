'use client';

import Link from 'next/link';
import {useCallback,useEffect,useState} from 'react';

type Fighter={
 name:string;level:number;hp:number;maxHp:number;energy:number;maxEnergy:number;
 classId:string;className:string;statuses:{name:string;remaining:number}[];
 classTechnique?:{name:string;cost:number}|null;
 supplies:{repair:number;energy:number};
};
type Battle={
 id:string;version:number;mode:string;region?:string;regionName?:string;locationId?:string;locationName?:string;campStage?:number;campStages?:number;
 tier:string;difficulty:string;status:string;outcome:string|null;turn:number;
 claimed:boolean;player:Fighter;enemy:Fighter;log:{turn:number;type:string;text:string}[];
};
type Reward={xp:number;credits:number;levelsGained:number;item:{name:string;itemLevel:number;rarity:string;hiddenTrait:string|null}|null};
type Reply={battle?:Battle;reward?:Reward;resumed?:boolean;error?:string};
type Props={pilot:number;serverId:string;regionId:string;regionName:string;locked:boolean;camp?:{id:string;name:string;stageCleared:number}|null;onCancelCamp:()=>void;onRewards:()=>void};
function pct(v:number,max:number){return Math.max(0,Math.min(100,Math.round(v/(max||1)*100)));}
function meter(value:number,max:number,label:string,tone:string){
 return <div className="wl-fighter-meter"><div><span>{label}</span><strong>{Math.round(value).toLocaleString()} / {Math.round(max).toLocaleString()}</strong></div>
  <div className={'wl-fighter-bar '+tone}><span style={{width:pct(value,max)+'%'}}/></div></div>;
}
export default function WastelandBattle({pilot,serverId,regionId,regionName,locked,camp,onCancelCamp,onRewards}:Props){
 const [battle,setBattle]=useState<Battle|null>(null),[loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[reward,setReward]=useState<Reward|null>(null);
 const read=useCallback(async()=>{
  const response=await fetch('/api/turn-battle?serverId='+encodeURIComponent(serverId),{cache:'no-store',credentials:'same-origin'});
  const result=await response.json() as Reply;
  if(!response.ok)throw Error(result.error||'Unable to load combat.');
  setBattle(result.battle||null);
 },[serverId]);
 useEffect(()=>{let mounted=true;void read().catch(e=>{if(mounted)setError(e instanceof Error?e.message:'Combat unavailable.');})
  .finally(()=>{if(mounted)setLoading(false);});return()=>{mounted=false;};},[read]);
 const existing=battle&&battle.mode!=='wastelands'&&(battle.status==='active'||(battle.outcome==='victory'&&!battle.claimed));
 const active=battle?.mode==='wastelands'&&battle.status==='active';
 const claimable=battle?.mode==='wastelands'&&battle.status==='finished'&&battle.outcome==='victory'&&!battle.claimed;
 async function command(input:Record<string,unknown>){
  if(busy)return;
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/turn-battle',{method:'POST',credentials:'same-origin',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({...input,serverId})});
   const result=await response.json() as Reply;
   if(!response.ok){
    if(response.status===409)await read().catch(()=>{});
    throw Error(result.error||'Combat command failed.');
   }
   if(result.battle)setBattle(result.battle);
   if(result.reward){setReward(result.reward);onRewards();}
   if(result.resumed&&result.battle?.mode!=='wastelands')
    setError('An Arena battle is already underway. Finish it in the Arena before starting a hunt.');
  }catch(e){setError(e instanceof Error?e.message:'Combat command failed.');}
  finally{setBusy(false);}
 }
 const start=()=>{setReward(null);void command({action:'start',source:'wastelands',region:regionId,pilot,...(camp?{locationId:camp.id}:{})});};
 const act=(action:'attack'|'skill'|'item'|'run',choice?:string)=>{
  if(!active||!battle||busy)return;
  if(action==='run'&&!window.confirm('Retreat from the Wastelands encounter? No rewards will be earned.'))return;
  void command({action:'turn',battleId:battle.id,version:battle.version,command:action,...(choice?{choice}:{})});
 };
 return <section className="wl-panel wl-hunt-panel" aria-label="Wastelands hunting and combat">
  <div className="wl-panel-heading"><span>FIELD OPERATIONS / TURN-BASED PvE</span><h2>Wastelands Hunt</h2></div>
  <p className="wl-hunt-intro">{camp?`Raid the discovered camp at ${camp.name}. Defeat the patrol, then its commander to secure the site.`:`Patrol ${regionName} for rogue machines and raiders.`} Combat awards experience, credits and equipment to your existing character, with the same server-side claim protections as Arena PvE.</p>
  {camp&&<div className="wl-camp-target"><span>{camp.stageCleared>=2?'CAMP SECURED':`RAIDER CAMP · STAGE ${camp.stageCleared+1} OF 2`} · {camp.name}</span><button type="button" onClick={onCancelCamp}>RETURN TO RANDOM HUNTS</button></div>}
  {error&&<p className="wl-error" role="alert">{error}</p>}
  {existing?<p className="wl-hunt-blocked">You have an unfinished Arena encounter. <Link href="/arena">Return to Arena</Link> to complete it before hunting.</p>:
   <>
    {(!battle||battle.mode!=='wastelands'||battle.status==='finished')&&<button className="wl-primary" disabled={loading||busy||locked||Boolean(claimable)||Boolean(camp&&camp.stageCleared>=2)} onClick={start}>
     {loading?'LOADING ENCOUNTER…':locked?'REGION LOCKED':claimable?'CLAIM REWARDS TO CONTINUE':busy?'DEPLOYING…':(camp?.stageCleared||0)>=2?'CAMP SECURED':camp?.stageCleared===1?'⚔ CHALLENGE CAMP COMMANDER':camp?'⚔ FIGHT CAMP PATROL':'⚔ HUNT RANDOM ENEMY'}
    </button>}
    {battle?.mode==='wastelands'&&<div className="wl-combat-area">
     <div className="wl-hunt-meta"><span>{battle.locationName?`RAIDER CAMP · ${battle.locationName} · STAGE ${battle.campStage||1}/${battle.campStages||2}`:'REGION · '+(battle.regionName||regionName)}</span><span>{battle.tier.toUpperCase()} / TURN {battle.turn}</span></div>
     <div className="wl-fighters">
      {[battle.player,battle.enemy].map((unit,index)=><article className={'wl-fighter '+(index?'is-enemy':'is-player')} key={index}>
       <div className="wl-fighter-symbol" aria-hidden="true">{index?'☠':'⬡'}</div>
       <div className="wl-fighter-detail"><span>{index?'HOSTILE UNIT':'YOUR ROBOT'}</span><strong>{unit.name}</strong><small>LV {unit.level} {index?'· '+battle.tier.toUpperCase():'· '+unit.className}</small></div>
       {meter(unit.hp,unit.maxHp,'HP','life')}
       {meter(unit.energy,unit.maxEnergy,'ENERGY','energy')}
       <div className="wl-status-line">{unit.statuses?.length?unit.statuses.map((st,i)=><span key={i}>{st.name} ({st.remaining}t)</span>):<span>No active effects</span>}</div>
      </article>)}
     </div>
     <div className="wl-combat-log" role="log" aria-label="Combat events" aria-live="polite">{(battle.log||[]).slice(-14).map((entry,index)=><p key={index}><span>T{entry.turn}</span>{entry.text}</p>)}</div>
     {active&&<div className="wl-combat-controls">
      <button disabled={busy} onClick={()=>act('attack')}>⚔ Attack</button>
      <button disabled={busy||Boolean(battle.player.classTechnique&&battle.player.energy<battle.player.classTechnique.cost)} onClick={()=>act('skill','class-technique')}>✦ {battle.player.classTechnique?.name||'Class Skill'}{battle.player.classTechnique?` · ${battle.player.classTechnique.cost} Energy`:''}</button>
      <button disabled={busy||battle.player.energy<25} onClick={()=>act('skill','shock-burst')}>ϟ Shock Burst</button>
      <button disabled={busy||battle.player.energy<20} onClick={()=>act('skill','repair-pulse')}>✚ Repair Pulse</button>
      <button disabled={busy||battle.player.energy<15} onClick={()=>act('skill','phase-drive')}>◇ Phase Drive</button>
      <button disabled={busy} onClick={()=>act('skill','guard')}>⬡ Guard</button>
      <button disabled={busy||battle.player.supplies?.repair<1} onClick={()=>act('item','repair')}>⚕ Repair Kit ({battle.player.supplies?.repair||0})</button>
      <button disabled={busy||battle.player.supplies?.energy<1} onClick={()=>act('item','energy')}>ϟ Energy Cell ({battle.player.supplies?.energy||0})</button>
      <button className="wl-run" disabled={busy} onClick={()=>act('run')}>↩ Retreat</button>
     </div>}
     {battle.status==='finished'&&<div className="wl-hunt-finished">
      <strong>{battle.outcome==='victory'?'VICTORY — ENEMY DEFEATED':battle.outcome==='defeat'?'ROBOT DISABLED':battle.outcome==='escaped'?'RETREATED SAFELY':'ENCOUNTER ENDED'}</strong>
      {claimable&&<button className="wl-primary" disabled={busy} onClick={()=>void command({action:'claim',battleId:battle.id,version:battle.version})}>{busy?'CLAIMING…':'CLAIM XP, CREDITS & EQUIPMENT'}</button>}
      {battle.claimed&&<p>Rewards claimed. You can begin another hunt.</p>}
      {battle.outcome!=='victory'&&<p>No rewards for this encounter. You can try another hunt.</p>}
     </div>}
    </div>}
    {reward&&<div className="wl-hunt-reward" role="status"><strong>REWARDS SECURED</strong>
     <p>+{reward.xp.toLocaleString()} XP · +{reward.credits.toLocaleString()} Credits · {reward.levelsGained} levels gained</p>
     {reward.item?<p>{reward.item.rarity} {reward.item.name} · Item Level {reward.item.itemLevel}{reward.item.hiddenTrait?' · Hidden trait discovered!':''}</p>:<p>No equipment dropped this encounter. Experience and credits were awarded.</p>}
     <Link href="/garage">Inspect your equipment in Garage →</Link>
    </div>}
   </>}
  <p className="wl-disclaimer">This hunt uses the existing PvE combat and equipment reward engine. Camp clears are one-time per character; scheduled resets, multi-room dungeons, and world bosses are upcoming features.</p>
 </section>;
}
