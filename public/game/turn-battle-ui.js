'use strict';
(function(){
 const $=id=>document.getElementById(id),battle=$('battle');
 if(!battle)return;
 let current=null,pending=false,submenu='',chosenTier='regular',chosenDifficulty='veteran';
 const serverId=new URLSearchParams(location.search).get('server');
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const number=v=>Math.round(v||0).toLocaleString();
 const traitNames=window.IroncladItems.hiddenWeaponTraits;
 const root=document.createElement('section');root.id='turnBattle';root.setAttribute('aria-label','Turn-based battle');root.innerHTML=`
 <div class="tb-title"><span>⚔ BATTLE ARENA — TURN-BASED COMBAT</span><span class="tb-turn" id="tbTurn">NO ACTIVE BATTLE</span></div>
 <div class="tb-layout">
  <aside class="tb-panel tb-player"><div class="tb-panel-title">YOUR ROBOT</div><div id="tbPlayer"></div></aside>
  <section class="tb-center">
   <div class="tb-battle-head"><strong id="tbPhase">Ready for deployment</strong><span id="tbRound"></span></div>
   <div class="tb-log" id="tbLog" tabindex="0" role="log" aria-label="Turn-by-turn combat log" aria-live="polite"></div>
   <div class="tb-action-head" id="tbActionHead">CHOOSE AN ACTION</div>
   <div class="tb-actions" id="tbActions">
    <button data-tb-command="attack">⚔<span>Attack</span></button>
    <button data-tb-command="skill">✦<span>Skills</span></button>
    <button data-tb-command="item">⚗<span>Items</span></button>
    <button data-tb-command="run">↩<span>Run</span></button>
   </div>
   <div id="tbSubmenu" class="tb-submenu" aria-live="polite"></div>
   <div id="tbAlert" class="tb-alert" role="status" aria-live="polite"></div>
   <div id="tbRewards"></div>
  </section>
  <aside class="tb-panel tb-enemy"><div class="tb-panel-title">ENEMY ROBOT</div><div id="tbEnemy"></div></aside>
 </div>
 <div class="tb-setup"><label>ENEMY CLASS <select id="tbTier"><option value="regular">Regular</option><option value="elite">Elite</option><option value="enhanced">Enhanced</option><option value="boss">Boss</option><option value="uber">Uber Boss</option><option value="world">World Boss</option></select></label><label>DIFFICULTY <select id="tbDifficulty"><option value="rookie">Rookie</option><option value="veteran" selected>Veteran</option><option value="elite">Elite</option></select></label><button class="primary" id="tbStart">START NEW ENCOUNTER</button><button class="outline" id="tbBack">← GARAGE</button></div>`;
 battle.insertBefore(root,battle.querySelector('.hud'));
 const eventKinds={critical:'tb-critical',trait:'tb-trait',heal:'tb-heal',status:'tb-status',attack:'tb-attack',system:'tb-system',dodge:'tb-dodge',item:'tb-item',skill:'tb-skill'};
 const percent=(v,max)=>Math.max(0,Math.min(100,100*(v||0)/(max||1)));
 function panel(f){
  if(!f)return '<div class="tb-placeholder">Deploy a robot to begin combat.</div>';
  const status=(f.statuses||[]).map(x=>'<span class="tb-tag">'+esc(x.name)+' · '+x.remaining+' turns</span>').join('');
  const trait=f.hiddenTrait&&traitNames[f.hiddenTrait];
  return '<h2>'+esc(f.name)+'</h2><div class="tb-level">LEVEL '+f.level+' <span>BP '+number(f.bp)+'</span></div>'+
   '<canvas class="tb-robot-art" width="280" height="150" role="img" aria-label="Robot portrait"></canvas>'+
   '<div class="tb-meter-label">♥ HP <b>'+number(f.hp)+' / '+number(f.maxHp)+'</b></div><div class="tb-meter tb-hp"><i style="width:'+percent(f.hp,f.maxHp)+'%"></i></div>'+
   '<div class="tb-meter-label">ϟ ENERGY <b>'+number(f.energy)+' / '+number(f.maxEnergy)+'</b></div><div class="tb-meter tb-energy"><i style="width:'+percent(f.energy,f.maxEnergy)+'%"></i></div>'+
   '<div class="tb-character-stats"><p><span>Attack</span><b>'+number(f.damage)+'</b></p><p><span>Critical Chance</span><b>'+Math.round(f.critical*100)+'%</b></p><p><span>Critical Damage</span><b>+'+Math.round((f.critDamage-1)*100)+'%</b></p><p><span>Dodge Chance</span><b>'+Math.round(f.dodge*100)+'%</b></p></div>'+
   '<div class="tb-weapon"><small>EQUIPPED WEAPON</small><strong>'+esc(f.weapon)+'</strong>'+(trait?'<p class="tb-trait-name">☣ '+esc(trait.name)+'</p>':'')+'</div>'+
   '<div class="tb-effects"><small>ACTIVE STATUS EFFECTS</small><div>'+ (status||'<span class="tb-muted">None</span>')+'</div></div>';
 }
 function paintPortrait(panel,enemy){
  const canvas=panel.querySelector('.tb-robot-art');if(!canvas)return;
  const context=canvas.getContext('2d');if(!context)return;
  context.clearRect(0,0,canvas.width,canvas.height);
  const playerBuild=typeof builds!=='undefined'&&typeof pilot!=='undefined'?builds[pilot]:null;
  const model=enemy?{chassis:2,head:0,weapon:1,drive:2,gear:{shoulders:0,arms:0,hands:0,legs:0,reactor:0,module:0},color:'#4b4754',accent:'#f35b66'}:playerBuild;
  if(typeof robot==='function'&&model){try{robot(context,model,140,91,1.75,0,0,false);return;}catch{}}
  context.fillStyle=enemy?'#f35b66':'#a077ef';context.textAlign='center';context.font='74px serif';context.fillText('⬡',140,110);
 }
 function show(){
  const b=current;
  $('tbPlayer').innerHTML=panel(b?.player);$('tbEnemy').innerHTML=panel(b?.enemy);
  $('tbTurn').textContent=b?'TURN '+b.turn+' · '+b.tier.toUpperCase():'NO ACTIVE BATTLE';
  $('tbRound').textContent=b?'PVE · '+b.difficulty.toUpperCase():'';
  $('tbPhase').textContent=!b?'Choose an enemy and deploy':b.status==='active'?'YOUR TURN — CHOOSE AN ACTION':b.outcome==='victory'?'VICTORY':b.outcome==='defeat'?'DEFEAT':b.outcome==='escaped'?'ESCAPED':'BATTLE FINISHED';
  $('tbLog').innerHTML=(b?.log||[{type:'system',turn:0,text:'Select an enemy class to begin.'}]).map(e=>'<div class="tb-log-entry '+(eventKinds[e.type]||'')+'"><small>T'+e.turn+'</small>'+esc(e.text)+'</div>').join('');
  $('tbLog').scrollTop=$('tbLog').scrollHeight;
  paintPortrait($('tbPlayer'),false);paintPortrait($('tbEnemy'),true);
  const active=b?.status==='active';
  $('tbActions').querySelectorAll('button').forEach(x=>x.disabled=!active||pending);
  $('tbActionHead').textContent=active?'YOUR TURN — CHOOSE AN ACTION':'ENCOUNTER STATUS';
  $('tbStart').disabled=pending||(b?.status==='finished'&&b.outcome==='victory'&&!b.claimed);
  $('tbTier').disabled=pending;$('tbDifficulty').disabled=pending;
  $('tbRewards').innerHTML=b?.outcome==='victory'&&!b.claimed?'<button class="primary" id="tbClaim">CLAIM XP, CREDITS & EQUIPMENT</button>':b?.claimed?'<p class="tb-reward-complete">✓ Encounter rewards claimed.</p>':'';
  $('tbClaim')?.addEventListener('click',claim);
  showSubmenu();
 }
 function showSubmenu(){
  const el=$('tbSubmenu'),active=current?.status==='active';
  if(!active){el.innerHTML='';return;}
  if(submenu==='skill'){
   const technique=window.IroncladTurnCombat?.classTechniques?.[current.player.classId];
   const classButton=technique?'<button data-tb-choice="class-technique">✦ '+esc(technique.name)+' <small>'+technique.cost+' energy · '+esc(current.player.className)+'</small></button>':'';
   el.innerHTML=classButton+'<button data-tb-choice="shock-burst">⚡ Shock Burst <small>25 energy</small></button><button data-tb-choice="repair-pulse">✚ Repair Pulse <small>20 energy</small></button><button data-tb-choice="phase-drive">◇ Phase Drive <small>15 energy</small></button><button data-tb-choice="guard">⬡ Guard <small>Reduce next hit</small></button>';
  }
  else if(submenu==='item')el.innerHTML='<button data-tb-choice="repair"><img src="assets/repair-kit.svg?v=165" alt=""> Repair Kit <small>'+current.player.supplies.repair+' left</small></button><button data-tb-choice="energy"><img src="assets/energy-cell.svg?v=165" alt=""> Energy Cell <small>'+current.player.supplies.energy+' left</small></button>';
  else el.innerHTML='';
  el.querySelectorAll('button').forEach(x=>{const cost=x.dataset.tbChoice==='class-technique'?(window.IroncladTurnCombat?.classTechniques?.[current.player.classId]?.cost||0):({'shock-burst':25,'repair-pulse':20,'phase-drive':15})[x.dataset.tbChoice]||0;const supply=x.dataset.tbChoice==='repair'?current.player.supplies.repair:x.dataset.tbChoice==='energy'?current.player.supplies.energy:1;x.disabled=pending||current.player.energy<cost||supply<=0;});
 }
 function message(value){$('tbAlert').textContent=value||'';}
 async function call(payload){
  pending=true;show();message('');
  try{
   const response=await fetch('/api/turn-battle',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,...(serverId?{serverId}:{})})});
   const result=await response.json();if(!response.ok){if(response.status===409)await load();throw Error(result.error||'Combat command failed.');}
   current=result.battle;submenu='';return result;
  }catch(error){message(error.message);return null;}
  finally{pending=false;show();}
 }
 async function load(){
  try{const response=await fetch('/api/turn-battle'+(serverId?'?serverId='+encodeURIComponent(serverId):''),{credentials:'same-origin',cache:'no-store'});const result=await response.json();if(!response.ok)throw Error(result.error||'Could not load battle.');current=result.battle;}catch(error){current=null;message(error.message);}show();
 }
 async function deploy(){const chosenPilot=typeof pilot==='number'?pilot:0;const result=await call({action:'start',pilot:chosenPilot,tier:$('tbTier').value,difficulty:$('tbDifficulty').value});if(result?.resumed)message('Resumed your previous encounter.');}
 async function act(command,choice){if(!current||current.status!=='active'||pending)return;await call({action:'turn',battleId:current.id,version:current.version,command,choice});}
 async function claim(){if(!current||pending)return;const result=await call({action:'claim',battleId:current.id,version:current.version});if(result?.reward){if(typeof loadCloud==='function')await loadCloud();const item=result.reward.item;message('Claimed '+number(result.reward.xp)+' XP, '+number(result.reward.credits)+' Credits, and '+item.rarity+' '+item.name+' (iLvl '+item.itemLevel+').'+(item.hiddenTrait?' Hidden Trait found!':''));}}
 function open(){
  ['garage','explore','help'].forEach(id=>$(id)?.classList.add('hidden'));
  battle.classList.remove('hidden');battle.classList.add('turn-active');
  document.querySelectorAll('[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page==='battle'));
  root.hidden=false;load();
 }
 function leave(){battle.classList.remove('turn-active');root.hidden=true;}
 root.querySelector('#tbActions').addEventListener('click',e=>{const button=e.target.closest('[data-tb-command]');if(!button||button.disabled)return;const action=button.dataset.tbCommand;if(action==='attack'||action==='run'){if(action==='run'&&!confirm('Run from this PvE encounter? You will receive no rewards.'))return;act(action);}else{submenu=submenu===action?'':action;showSubmenu();}});
 root.querySelector('#tbSubmenu').addEventListener('click',e=>{const button=e.target.closest('[data-tb-choice]');if(!button||button.disabled)return;act(submenu,button.dataset.tbChoice);});
 $('tbStart').onclick=deploy;
 $('tbBack').onclick=()=>{leave();document.querySelector('[data-page="garage"]')?.click();};
 // Capture requests before the legacy real-time arena handlers run.
 document.addEventListener('click',event=>{
  const target=event.target.closest?.('[data-page="battle"],#start,#enemyHuntStart');
  if(!target)return;
  event.preventDefault();event.stopImmediatePropagation();event.stopPropagation();
  if(target.id==='enemyHuntStart'){const tier=$('enemyTier')?.value;if(tier)$('tbTier').value=tier;}
  open();
 },true);
 document.addEventListener('click',event=>{
  const target=event.target.closest?.('[data-page="garage"],[data-page="explore"],[data-page="help"],#back');
  if(target)leave();
 },true);
 root.hidden=true;
 for(const [id,label] of Object.entries({trainingStart:'TRAINING · COMING SOON',gauntletStart:'GAUNTLET · COMING SOON',controlNpc:'CONTROL · COMING SOON',battleRoyaleStart:'BATTLE ROYALE · COMING SOON'})){
  const button=$(id);if(button){button.disabled=true;button.textContent=label;button.title='This mode is not yet available in turn-based combat.';}
 }
})();
