'use strict';
(() => {
 const panel=document.createElement('section');panel.className='panel salvage-panel';panel.id='salvagePanel';$('blacksmith').append(panel);
 const bankPanel=document.createElement('section');bankPanel.className='panel';bankPanel.id='materialVault';$('bank').append(bankPanel);
 let review=null,message='';
 function renderSalvage(){
  const b=builds[pilot],item=inspectedItem(),quote=Items.salvageQuote(b,item),scrap=builds[0].inventoryV2?.materials?.scrap||0;
  if(review&&(review.id!==item?.id||review.pilot!==pilot||review.revision!==cloudRevision))review=null;
  const disabled=!quote.allowed||!cloudReady||itemBusy||scrap+quote.scrap>Items.materialCap;
  bankPanel.innerHTML='<div class="section-label">SHARED MATERIAL VAULT</div><h2>'+scrap.toLocaleString()+' SCRAP</h2><p>Shared by your three characters on this server. Materials do not occupy equipment slots.</p><a href="/blacksmith" data-district="blacksmith">SALVAGE EQUIPMENT →</a>';
  panel.innerHTML='<div class="section-label">BLACKSMITH / SALVAGE</div><h2>RECOVER YOUR MATERIALS.</h2><p>Choose equipment in the inventory above. Common / Uncommon / Rare / Legendary / Mythic return 1 / 2 / 3 / 4 / 5 Scrap.</p><p>Shared Scrap: <strong>'+scrap.toLocaleString()+'</strong></p>'+
   (item?'<h3>'+GearUI.escape(item.name)+' +'+item.enhancement+'</h3><p>You receive <strong>'+quote.scrap+' Scrap</strong> · shared balance after salvage: '+(scrap+quote.scrap).toLocaleString()+'</p>':'')+
   '<p>'+GearUI.escape(quote.reason)+'</p>'+(review?'<p class="salvage-warning">This permanently destroys '+GearUI.escape(item.name)+' and all its upgrades. No enhancement materials or currency are refunded.</p>':'')+
   '<button class="primary" data-salvage '+(disabled?'disabled':'')+'>'+(review?'CONFIRM SALVAGE':'REVIEW SALVAGE')+'</button>'+(review?'<button class="outline" data-salvage-cancel>CANCEL</button>':'')+
   '<p role="status" class="salvage-result">'+GearUI.escape(message)+'</p><p class="rules-note">Use Scrap in the Blacksmith crafting recipes. Higher-tier recipes are still pending.</p>';
 }
 panel.onclick=async e=>{
  if(e.target.closest('[data-salvage-cancel]')){review=null;message='';renderSalvage();return;}
  const button=e.target.closest('[data-salvage]');if(!button||button.disabled)return;
  const item=inspectedItem();if(!item)return;
  if(!review){review={id:item.id,pilot,revision:cloudRevision};message='';renderSalvage();return;}
  if(review.id!==item.id||review.pilot!==pilot||review.revision!==cloudRevision){review=null;renderSalvage();return;}
  const earned=Items.salvageQuote(builds[pilot],item).scrap;
  button.disabled=true;const ok=await equipmentAction('salvage',{itemId:review.id,confirmed:true});
  review=null;message=ok?'Salvage saved. +'+earned+' Scrap added to your shared material vault.':$('itemMessage').textContent;renderSalvage();
 };
 const previous=renderEquipment;renderEquipment=function(){previous();renderSalvage();};
 renderSalvage();
})();
