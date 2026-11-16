'use strict';
// Each category has its own 30-slot backpack. Stacks are saved item records.
(() => {
 const armory=$('armory');
 const tabs=document.createElement('nav');tabs.className='inventory-categories';tabs.setAttribute('aria-label','Inventory categories');
 tabs.innerHTML=['equipment','consumables','materials'].map(key=>'<button class="outline" type="button" data-inventory-category="'+key+'" aria-pressed="'+(key==='equipment')+'" aria-controls="'+(key==='equipment'?'choices':'inventorySupplies')+'">'+key[0].toUpperCase()+key.slice(1)+' <span data-category-count="'+key+'"></span></button>').join('');
 armory.querySelector('header').after(tabs);
 const panel=document.createElement('section');panel.id='inventorySupplies';panel.className='inventory-supplies';panel.hidden=true;armory.append(panel);
 let category='equipment';
 function renderCategories(){
  const b=builds[pilot],consumables=b.inventoryV2?.consumableItems||[],materials=sharedBank?.materialItems||[];
  armory.dataset.inventoryCategory=category;
  tabs.querySelectorAll('[data-inventory-category]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.inventoryCategory===category)));
  tabs.querySelector('[data-category-count="equipment"]').textContent='('+ (b.inventoryV2?.items.length||0)+')';
  tabs.querySelector('[data-category-count="consumables"]').textContent='('+consumables.length+'/'+Items.backpackCapacity+')';
  tabs.querySelector('[data-category-count="materials"]').textContent='('+materials.length+'/'+Items.backpackCapacity+')';
  panel.hidden=category==='equipment';
  if(panel.hidden)return;
  const card=(item)=>'<article class="supply-card"><span class="supply-icon" aria-hidden="true">'+(item.category==='materials'?'⚙':item.name==='Repair Kit'?'✚':'ϟ')+'</span><div><h3>'+GearUI.escape(item.name)+'</h3><strong>'+item.quantity.toLocaleString()+' <small>/ '+item.maxStack.toLocaleString()+' in stack</small></strong></div><p>'+GearUI.escape(item.description)+'</p><p class="supply-detail">Level '+item.itemLevel+' · '+Items.rarities[item.rarity].name+' · '+Object.entries(item.stats).map(([key,value])=>GearUI.escape(key.replace(/([A-Z])/g,' $1'))+' '+value).join(' · ')+'</p></article>';
  const bag=category==='consumables'?consumables:materials;
  const slots='<div class="supply-slots" aria-label="'+category+' bag, '+bag.length+' of '+Items.backpackCapacity+' slots used">'+Array.from({length:Items.backpackCapacity},(_,index)=>{const item=bag[index];return '<div class="supply-slot'+(item?' occupied':'')+'" aria-label="'+(item?GearUI.escape(item.name)+' × '+item.quantity:'Empty slot '+(index+1))+'">'+(item?'<b>'+GearUI.escape(item.name[0])+'</b><small>'+item.quantity.toLocaleString()+'</small>':'')+'</div>';}).join('')+'</div>';
  const ready=cloudReady?'':'<p role="status">Waiting for your account save. Balances may change when loading finishes.</p>';
  panel.innerHTML=ready+(category==='consumables'?
   '<h3>COMBAT SUPPLIES · '+GearUI.escape(b.name)+'</h3><p>'+bag.length+' of '+Items.backpackCapacity+' consumables bag slots used. Owned by this character.</p>'+slots+'<div class="supply-grid">'+(bag.map(card).join('')||'<p>No consumables in this bag.</p>')+
   '</div><p class="rules-note">Claiming rewards from a saved enemy victory replenishes one Repair Kit and one Energy Cell. Supplies are spent only after the server confirms the use.</p><a class="outline supply-link" href="/arena" data-district="arena-hub">GO TO ARENA →</a>':
   '<h3>SHARED MATERIALS</h3><p>'+bag.length+' of '+Items.backpackCapacity+' materials bag slots used. Shared by all three characters on this server.</p>'+slots+'<div class="supply-grid">'+(bag.map(card).join('')||'<p>No materials in this bag.</p>')+
   '</div><p class="rules-note">Salvage spare equipment at the Blacksmith and spend Scrap on recipes.</p><div class="supply-links"><a class="outline supply-link" href="/blacksmith" data-district="blacksmith">OPEN BLACKSMITH →</a><a class="outline supply-link" href="/bank" data-district="bank">OPEN SHARED BANK →</a></div>');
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
