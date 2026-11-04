'use strict';
(() => {
 const scene=$('rebirth');
 const panel=document.createElement('section');panel.className='rebirth-panel panel';scene.append(panel);
 let reviewing=false;
 function render(){
  const b=builds[pilot],p=Items.progression.state(b),ready=p.level===Items.progression.rules.levelCap&&p.rebirth<Items.progression.rules.rebirthCap;
  const preview=structuredClone(b);if(ready)Items.progression.rebirth(preview,'preview');
  const before=stats(b),after=stats(preview);
  panel.innerHTML='<div class="eyebrow">'+GearUI.escape(b.name)+' / CYCLE '+(p.rebirth+1)+'</div><h2>'+p.rebirth+' <small>/ '+Items.progression.rules.rebirthCap+' REBIRTHS</small></h2><div class="rebirth-summary"><div><span>Level</span><b>'+p.level+' / '+Items.progression.rules.levelCap+'</b></div><div><span>Permanent life & damage</span><b>+'+p.rebirth+'%</b></div><div><span>Permanent BP</span><b>+'+p.rebirth*5+'</b></div></div><p>At level '+Items.progression.rules.levelCap+', rebirth resets your level to 15 and your current XP to 0. Every rebirth adds a permanent +1% maximum life, +1% damage, and +5 Battle Power. These bonuses add together, up to +'+Items.progression.rules.rebirthCap+'% life and damage and +'+(Items.progression.rules.rebirthCap*Items.progression.rules.bpPerRebirth)+' BP.</p><p>Your items, enhancements, gems, loadouts, bank, credits, skills, appearance, and allocated attributes carry over. Level-based power is rebuilt by leveling again. Claim outstanding match rewards before rebirth.</p>'+(ready?'<table class="rebirth-preview"><thead><tr><th>After rebirth</th><th>Current</th><th>Next cycle</th></tr></thead><tbody><tr><td>Level</td><td>'+Items.progression.rules.levelCap+'</td><td>15</td></tr><tr><td>Battle Power</td><td>'+battlePower(b).total+'</td><td>'+battlePower(preview).total+'</td></tr><tr><td>Maximum Life</td><td>'+before.hp+'</td><td>'+after.hp+'</td></tr><tr><td>Attack Damage</td><td>'+before.damage+'</td><td>'+after.damage+'</td></tr></tbody></table>':'')+'<p class="rebirth-message" role="status" id="rebirthMessage">'+(p.rebirth===Items.progression.rules.rebirthCap?'Rebirth limit reached. You can still level to '+Items.progression.rules.levelCap+' and improve equipment.':ready?'Ready for rebirth. Review the next-cycle stats above.':'Gain '+(Items.progression.rules.levelCap-p.level)+' more levels to unlock rebirth.')+'</p><button class="primary" data-rebirth '+(!ready||itemBusy||!cloudReady?'disabled':'')+'>'+(reviewing?'CONFIRM REBIRTH · RESET TO LEVEL 15':'REVIEW REBIRTH')+'</button>'+(reviewing?'<button class="outline" data-rebirth-cancel>CANCEL</button>':'');
 }
 panel.onclick=async event=>{
  if(event.target.closest('[data-rebirth-cancel]')){reviewing=false;render();return;}
  if(!event.target.closest('[data-rebirth]'))return;
  if(!reviewing){reviewing=true;render();return;}
  reviewing=false;const selected=pilot;const ok=await equipmentAction('rebirth');render();
  $('rebirthMessage').textContent=ok?builds[selected].name+' has been reborn. Level 15 · Rebirth '+builds[selected].progression.rebirth+'.':$('itemMessage').textContent;
 };
 const originalGarage=renderGarage;renderGarage=function(){originalGarage();reviewing=false;render();};
 const originalPage=setPage;setPage=function(next){originalPage(next);reviewing=false;render();};
 render();
})();
