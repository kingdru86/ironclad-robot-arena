'use strict';
// Read existing saved supplies and the shared vault without manufacturing items.
(() => {
 const armory=$('armory');
 const tabs=document.createElement('nav');tabs.className='inventory-categories';tabs.setAttribute('aria-label','Inventory categories');
 tabs.innerHTML=['equipment','consumables','materials'].map(key=>'<button class="outline" type="button" data-inventory-category="'+key+'" aria-pressed="'+(key==='equipment')+'" aria-controls="'+(key==='equipment'?'choices':'inventorySupplies')+'">'+key[0].toUpperCase()+key.slice(1)+' <span data-category-count="'+key+'"></span></button>').join('');
 armory.querySelector('header').after(tabs);
 const panel=document.createElement('section');panel.id='inventorySupplies';panel.className='inventory-supplies';panel.hidden=true;armory.append(panel);
 let category='equipment';
 function renderCategories(){
  const b=builds[pilot],c=combatFor(b).consumables,s=stats(b),scrap=sharedBank?.materials?.scrap||0;
  armory.dataset.inventoryCategory=category;
  tabs.querySelectorAll('[data-inventory-category]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.inventoryCategory===category)));
  tabs.querySelector('[data-category-count="equipment"]').textContent='('+ (b.inventoryV2?.items.length||0)+')';
  tabs.querySelector('[data-category-count="consumables"]').textContent='('+(c.repairKits+c.energyCells)+')';
  tabs.querySelector('[data-category-count="materials"]').textContent='('+scrap.toLocaleString()+')';
  panel.hidden=category==='equipment';
  if(panel.hidden)return;
  const card=(icon,title,count,description,detail)=>'<article class="supply-card'+(count===0?' supply-empty':'')+'"><span class="supply-icon" aria-hidden="true">'+icon+'</span><div><h3>'+title+'</h3><strong>'+count.toLocaleString()+' <small>available</small></strong></div><p>'+description+'</p><p class="supply-detail">'+detail+'</p></article>';
  const ready=cloudReady?'':'<p role="status">Waiting for your account save. Balances may change when loading finishes.</p>';
  panel.innerHTML=ready+(category==='consumables'?
   '<h3>COMBAT SUPPLIES · '+GearUI.escape(b.name)+'</h3><p>Owned by this character. Stacked supplies do not use equipment slots.</p><div class="supply-grid">'+
   card('✚','Repair Kit',c.repairKits,'Restores up to '+Math.round(s.hp*.35*s.heal).toLocaleString()+' life with this build, capped at maximum life.','Use R or KIT during arena combat. Healing scales with maximum life and healing bonuses.')+
   card('ϟ','Energy Cell',c.energyCells,'Restores up to '+Math.round(60+s.attributes.intelligence*.4).toLocaleString()+' energy with this build, capped at maximum energy.','Use E or CELL during arena combat. Recovery scales with Intelligence.')+
   '</div><p class="rules-note">Claiming rewards from a saved enemy victory replenishes one Repair Kit and one Energy Cell. Supplies are spent only after the server confirms the use. Friendly multiplayer uses practice copies. Supplies cannot be used from the inventory.</p><a class="outline supply-link" href="/arena" data-district="arena-hub">GO TO ARENA →</a>':
   '<h3>SHARED MATERIALS</h3><p>Shared by all three characters on this server. Other servers keep separate balances.</p><div class="supply-grid">'+
   card('⚙','Scrap',scrap,'Salvage spare equipment at the Blacksmith and spend Scrap on starter equipment recipes.','Common recipes cost 5 Scrap, Uncommon 10, and Rare 20. Materials do not use equipment or bank slots.')+
   '</div><p class="rules-note">Alloy, Core Shards and Data Keys are not available yet.</p><div class="supply-links"><a class="outline supply-link" href="/blacksmith" data-district="blacksmith">OPEN BLACKSMITH →</a><a class="outline supply-link" href="/bank" data-district="bank">OPEN SHARED BANK →</a></div>');
 }
 function choose(next){category=next;document.dispatchEvent(new Event('ironclad:inventory-category'));renderCategories();}
 tabs.addEventListener('click',event=>{const button=event.target.closest('[data-inventory-category]');if(button)choose(button.dataset.inventoryCategory);});
 // Buttons remain native keyboard controls; arrow keys also move and activate.
 tabs.addEventListener('keydown',event=>{const buttons=[...tabs.querySelectorAll('button')],index=buttons.indexOf(event.target);if(index<0)return;let next;if(event.key==='ArrowRight')next=(index+1)%buttons.length;else if(event.key==='ArrowLeft')next=(index+buttons.length-1)%buttons.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=buttons.length-1;else return;event.preventDefault();buttons[next].focus();choose(buttons[next].dataset.inventoryCategory);});
 const previousRender=renderEquipment;renderEquipment=function(){previousRender();renderCategories();};
 const previousPage=setPage;setPage=function(next){if(next!=='garage')category='equipment';previousPage(next);renderCategories();};
 // Slot-picker inventory shortcuts must always reveal the equipment grid.
 document.addEventListener('click',event=>{if(event.target.closest('[href="#armory"], [data-open-armory]'))choose('equipment');},true);
 renderCategories();
})();
