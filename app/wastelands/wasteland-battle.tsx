'use client';

import Link from 'next/link';
import {useCallback,useEffect,useRef,useState} from 'react';

type Fighter={
 name:string;level:number;hp:number;maxHp:number;energy:number;maxEnergy:number;
 classId:string;className:string;statuses:{name:string;remaining:number}[];
 classTechnique?:{name:string;cost:number}|null;
 supplies:{repair:number;energy:number};
};
type Battle={
 id:string;version:number;mode:string;region?:string;regionName?:string;locationId?:string;locationName?:string;campStage?:number;campStages?:number;dungeonStage?:number;dungeonRooms?:number;
 dungeonPath?:'perimeter'|'conduit';
 secretBoss?:boolean;secretBranchId?:string;
 dungeonHazard?:{kind:string;name:string;effect:'life'|'energy';amount:number};
 tier:string;difficulty:string;status:string;outcome:string|null;turn:number;
 claimed:boolean;player:Fighter;enemy:Fighter;log:{turn:number;type:string;text:string}[];
};
type Reward={xp:number;credits:number;levelsGained:number;item:{name:string;itemLevel:number;rarity:string;hiddenTrait:string|null}|null};
type Reply={battle?:Battle;reward?:Reward;secretBranch?:{id:string;name:string}|null;linkedDungeon?:{name:string}|null;secretCache?:{scrap:number;equipment:{name:string;itemLevel:number;rarity:string}|null}|null;objectiveEarned?:'conduit_clue'|'guardian_key'|null;resumed?:boolean;error?:string};
type Props={pilot:number;serverId:string;regionId:string;regionName:string;locked:boolean;site?:{id:string;name:string;kind:string;stageCleared:number;secretBranchId?:string;secretBranchName?:string}|null;onCancelSite:()=>void;onRewards:()=>void;onViewLocations:()=>void;onContinueExploring:()=>void};
function pct(v:number,max:number){return Math.max(0,Math.min(100,Math.round(v/(max||1)*100)));}
function meter(value:number,max:number,label:string,tone:string){
 return <div className="wl-fighter-meter"><div><span>{label}</span><strong>{Math.round(value).toLocaleString()} / {Math.round(max).toLocaleString()}</strong></div>
  <div className={'wl-fighter-bar '+tone}><span style={{width:pct(value,max)+'%'}}/></div></div>;
}
export default function WastelandBattle({pilot,serverId,regionId,regionName,locked,site,onCancelSite,onRewards,onViewLocations,onContinueExploring}:Props){
 const [battle,setBattle]=useState<Battle|null>(null),[loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[reward,setReward]=useState<Reward|null>(null);
 const [discoveredBranch,setDiscoveredBranch]=useState<string|null>(null);
 const [linkedDungeon,setLinkedDungeon]=useState<string|null>(null);
 const [cacheScrap,setCacheScrap]=useState(0);
 const [cacheEquipment,setCacheEquipment]=useState<Reply['secretCache']>(null);
 const [objectiveEarned,setObjectiveEarned]=useState<'conduit_clue'|'guardian_key'|null>(null);
 const [dungeonPath,setDungeonPath]=useState<'perimeter'|'conduit'>('perimeter');
 const claimAttempted=useRef<string|null>(null);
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
   if(result.reward){setReward(result.reward);setDiscoveredBranch(result.secretBranch?.name||null);setLinkedDungeon(result.linkedDungeon?.name||null);setCacheScrap(result.secretCache?.scrap||0);setCacheEquipment(result.secretCache||null);setObjectiveEarned(result.objectiveEarned||null);onRewards();}
   if(result.resumed&&result.battle?.mode!=='wastelands')
    setError('An Arena battle is already underway. Finish it in the Arena before starting a hunt.');
  }catch(e){setError(e instanceof Error?e.message:'Combat command failed.');}
  finally{setBusy(false);}
 }
 const start=()=>{setReward(null);setDiscoveredBranch(null);setLinkedDungeon(null);setCacheScrap(0);setCacheEquipment(null);setObjectiveEarned(null);void command({action:'start',source:'wastelands',region:regionId,pilot,...(site?{locationId:site.id}:{}),...(site?.secretBranchId?{secretBranchId:site.secretBranchId}:site?.kind==='dungeon'&&site.stageCleared===0?{dungeonPath}:{})});};
 const act=(action:'attack'|'skill'|'item'|'run',choice?:string)=>{
  if(!active||!battle||busy)return;
  if(action==='run'&&!window.confirm('Retreat from the Wastelands encounter? No rewards will be earned.'))return;
  void command({action:'turn',battleId:battle.id,version:battle.version,command:action,...(choice?{choice}:{})});
 };
 useEffect(()=>{
  if(!claimable||!battle||busy)return;
  const key=battle.id+':'+battle.version;
  if(claimAttempted.current===key)return;
  claimAttempted.current=key;
  void command({action:'claim',battleId:battle.id,version:battle.version});
 },[battle?.id,battle?.version,claimable,busy]);
 return <section className="wl-panel wl-hunt-panel" aria-label="Wastelands hunting and combat">
  <div className="wl-panel-heading"><span>FIELD OPERATIONS / TURN-BASED PvE</span><h2>Wastelands Hunt</h2></div>
  <p className="wl-hunt-intro">{site?(site.secretBranchId?`Challenge ${site.secretBranchName} in a hidden chamber beneath ${site.name}. This optional fight does not replace the main dungeon route.`:site.kind==='dungeon'?`Enter ${site.name}. Clear the sentinel room, then defeat the guardian to complete the dungeon.`:`Raid ${site.name}. Defeat the patrol, then its commander to secure the camp.`):`Patrol ${regionName} for rogue machines and raiders.`} Victory automatically claims experience, credits and any equipment drop through the protected reward ledger.</p>
  {site&&<div className="wl-camp-target"><span>{site.secretBranchId?'SECRET BOSS CHAMBER':site.stageCleared>=2?(site.kind==='dungeon'?'DUNGEON CLEARED':'CAMP SECURED'):`${site.kind==='dungeon'?'DUNGEON · ROOM':'RAIDER CAMP · STAGE'} ${site.stageCleared+1} OF 2`} · {site.name}</span><button type="button" onClick={onCancelSite}>RETURN TO RANDOM HUNTS</button></div>}
  {site?.kind==='dungeon'&&!site.secretBranchId&&site.stageCleared===0&&!active&&!claimable&&<label className="wl-region-select-label" htmlFor="wl-dungeon-path">ROOM ONE ROUTE<select className="wl-hunt-region-select" id="wl-dungeon-path" value={dungeonPath} onChange={event=>setDungeonPath(event.target.value as 'perimeter'|'conduit')}><option value="perimeter">Perimeter · Regular Sentinel</option><option value="conduit">Conduit · Enhanced Enforcer</option></select><small>The route follows your robot into the guardian room. Each fight uses its normal tier rewards.</small></label>}
  {error&&<p className="wl-error" role="alert">{error}</p>}
  {existing?<p className="wl-hunt-blocked">You have an unfinished Arena encounter. <Link href="/arena">Return to Arena</Link> to complete it before hunting.</p>:
   <>
    {(!battle||battle.mode!=='wastelands'||battle.status==='finished')&&<button className="wl-primary" disabled={loading||busy||locked||Boolean(claimable)||Boolean(site&&!site.secretBranchId&&site.stageCleared>=2)} onClick={start}>
     {loading?'LOADING ENCOUNTER…':locked?'REGION LOCKED':claimable?'SECURING REWARDS…':busy?'DEPLOYING…':site?.secretBranchId?'⚔ CHALLENGE SECRET BOSS':(site?.stageCleared||0)>=2?(site?.kind==='dungeon'?'DUNGEON CLEARED':'CAMP SECURED'):site?.kind==='dungeon'?(site.stageCleared?'⚔ CHALLENGE DUNGEON GUARDIAN':'⚔ ENTER DUNGEON'):site?.stageCleared===1?'⚔ CHALLENGE CAMP COMMANDER':site?'⚔ FIGHT CAMP PATROL':'⚔ HUNT RANDOM ENEMY'}
    </button>}
    {battle?.mode==='wastelands'&&<div className="wl-combat-area">
     <div className="wl-hunt-meta"><span>{battle.locationName?battle.secretBoss?`SECRET BOSS · ${battle.locationName}`:battle.dungeonStage?`DUNGEON · ${battle.locationName} · ${battle.dungeonPath?.toUpperCase()||'PERIMETER'} ROUTE · ROOM ${battle.dungeonStage}/${battle.dungeonRooms||2}`:`RAIDER CAMP · ${battle.locationName} · STAGE ${battle.campStage||1}/${battle.campStages||2}`:'REGION · '+(battle.regionName||regionName)}</span><span>{battle.tier.toUpperCase()} / TURN {battle.turn}</span></div>
     {battle.dungeonHazard&&<p className="wl-hunt-intro" role="status">⚠ {battle.dungeonHazard.name}: −{battle.dungeonHazard.amount.toLocaleString()} {battle.dungeonHazard.effect==='life'?'Life':'Energy'} on entry. This hazard is already reflected in your current meter.</p>}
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
      <button disabled={busy||battle.player.supplies?.repair<1} onClick={()=>act('item','repair')}><img src="/game/assets/repair-kit.svg?v=165" alt=""/> Repair Kit ({battle.player.supplies?.repair||0})</button>
      <button disabled={busy||battle.player.supplies?.energy<1} onClick={()=>act('item','energy')}><img src="/game/assets/energy-cell.svg?v=165" alt=""/> Energy Cell ({battle.player.supplies?.energy||0})</button>
      <button className="wl-run" disabled={busy} onClick={()=>act('run')}>↩ Retreat</button>
     </div>}
     {battle.status==='finished'&&<div className="wl-hunt-finished">
      <strong>{battle.outcome==='victory'?'VICTORY — ENEMY DEFEATED':battle.outcome==='defeat'?'ROBOT DISABLED':battle.outcome==='escaped'?'RETREATED SAFELY':'ENCOUNTER ENDED'}</strong>
      {claimable&&<><p>{busy||claimAttempted.current!==battle.id+':'+battle.version?'Securing XP, credits and any equipment drop…':'Rewards could not be claimed. Check your backpack and retry.'}</p>{!busy&&claimAttempted.current===battle.id+':'+battle.version&&<button className="wl-primary" onClick={()=>void command({action:'claim',battleId:battle.id,version:battle.version})}>RETRY REWARD CLAIM</button>}</>}
      {battle.claimed&&<><p>XP, credits and any equipment drop have been saved to your character.</p><div className="wl-victory-actions"><Link href="/garage" className="wl-primary">GARAGE</Link><button type="button" className="wl-primary" onClick={onContinueExploring}>CONTINUE EXPLORING</button></div></>}
      {battle.outcome!=='victory'&&<p>No rewards for this encounter. You can try another hunt.</p>}
     </div>}
    </div>}
    {reward&&<div className="wl-hunt-reward" role="status"><strong>REWARDS SECURED</strong>
     <p>+{reward.xp.toLocaleString()} XP · +{reward.credits.toLocaleString()} Credits · {reward.levelsGained} levels gained</p>
     {reward.item?<p>{reward.item.rarity} {reward.item.name} · Item Level {reward.item.itemLevel}{reward.item.hiddenTrait?' · Hidden trait discovered!':''}</p>:<p>No equipment dropped this encounter. Experience and credits were awarded.</p>}
     {discoveredBranch&&<p><strong>HIDDEN CHAMBER DISCOVERED · {discoveredBranch}</strong><br/><button type="button" className="wl-secondary-link" onClick={onViewLocations}>View the chamber in Discovered Locations →</button></p>}
     {linkedDungeon&&<p><strong>LINKED DUNGEON REVEALED · {linkedDungeon}</strong><br/><button type="button" className="wl-secondary-link" onClick={onViewLocations}>View its entrance in Discovered Locations →</button></p>}
     {cacheScrap>0&&<p><strong>SECRET CACHE FOUND · +{cacheScrap.toLocaleString()} Scrap</strong><br/>Saved to your shared material bank.</p>}
     {cacheEquipment?.equipment&&<p><strong>SECRET CACHE EQUIPMENT · {cacheEquipment.equipment.rarity} {cacheEquipment.equipment.name}</strong><br/>Item Level {cacheEquipment.equipment.itemLevel} · Saved to your backpack.</p>}
     {objectiveEarned&&<p><strong>{objectiveEarned==='conduit_clue'?'CONDUIT CLUE RECOVERED':'GUARDIAN KEY RECOVERED'}</strong><br/>Saved for this dungeon cycle. Revealed chambers may require it for entry.</p>}
    </div>}
   </>}
  <p className="wl-disclaimer">These encounters use the existing PvE combat and reward engine. Site clears follow each location’s configured replay window. Dungeon entry hazards and staff-controlled manual resets are active. Optional secret bosses require staff configuration; other hidden room types and world bosses are planned.</p>
 </section>;
}
