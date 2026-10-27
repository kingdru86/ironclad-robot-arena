'use strict';
(() => {
 const panel=document.createElement('section');panel.id='craftingPanel';panel.className='panel salvage-panel';$('blacksmith').append(panel);
 let recipeId='common-equipment',slot='head',model=0,weaponKind='pulse',review=null,message='';
 function renderCrafting(){
  const build=builds[pilot],bank=builds[0].inventoryV2,quote=Items.craftQuote(build,bank,recipeId,slot,model,weaponKind);
  if(review&&(review.pilot!==pilot||review.revision!==cloudRevision))review=null;
  const recipe=Items.recipes[recipeId],scrap=bank?.materials?.scrap||0;
  panel.innerHTML='<div class="section-label">BLACKSMITH / CRAFTING</div><h2>FORGE YOUR NEXT COMPONENT.</h2><p>Spend shared Scrap to create one item for '+GearUI.escape(build.name)+'. Rolls are saved once; refreshing never rerolls them.</p><div class="craft-selectors">'+
   '<label>Recipe<select id="craftRecipe">'+Object.entries(Items.recipes).map(([id,r])=>'<option value="'+id+'">'+r.name+' · '+r.scrap+' Scrap</option>').join('')+'</select></label>'+
   '<label>Equipment slot<select id="craftSlot">'+Object.entries(Items.slots).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')+'</select></label>'+
   (slot==='weapon'?'<label>Weapon type<select id="craftWeapon">'+Object.entries(Items.weaponKinds).map(([id,w])=>'<option value="'+id+'">'+w.name+' · '+w.category+'</option>').join('')+'</select></label>':'<label>Component model<select id="craftModel">'+defs[slot].map((d,index)=>'<option value="'+index+'">'+GearUI.escape(d[0])+'</option>').join('')+'</select></label>')+'</div>'+
   '<p>Shared Scrap: <strong>'+scrap+'</strong> · Cost: <strong>'+recipe.scrap+'</strong> · Balance after craft: <strong>'+(scrap>=recipe.scrap?scrap-recipe.scrap:'insufficient')+'</strong></p>'+
   '<p>'+Items.rarities[recipe.rarity].name+' · '+Items.rarityBaseline[recipe.rarity].affixes+' natural affixes · '+Items.rarities[recipe.rarity].bp+' BP before upgrades · Crafted origin · 1 inventory slot</p>'+
   (review?'<p class="salvage-warning">Confirm spending '+recipe.scrap+' Scrap for one new item. Affix types and rolls are randomized within the existing rarity limits.</p>':'')+
   '<button class="primary" data-craft '+(!quote.allowed||itemBusy||!cloudReady?'disabled':'')+'>'+(review?'CONFIRM CRAFT':'REVIEW RECIPE')+'</button>'+
   (review?'<button class="outline" data-craft-cancel>CANCEL CRAFT</button>':'')+
   '<p role="status" id="craftMessage">'+GearUI.escape(message||quote.reason)+'</p><p class="rules-note">Legendary/Mythic equipment and gem recipes are not available yet.</p>';
  $('craftRecipe').value=recipeId;$('craftSlot').value=slot;
  if(slot==='weapon')$('craftWeapon').value=weaponKind;else $('craftModel').value=String(model);
 }
 panel.onchange=e=>{
  const id=e.target.id;
  if(id==='craftRecipe')recipeId=e.target.value;
  if(id==='craftSlot'){slot=e.target.value;model=0;weaponKind='pulse';}
  if(id==='craftModel')model=Number(e.target.value);
  if(id==='craftWeapon'){weaponKind=e.target.value;model=Math.max(0,['pulse','rail','scatter'].indexOf(weaponKind));}
  review=null;message='';renderCrafting();
 };
 panel.onclick=async e=>{
  if(e.target.closest('[data-craft-cancel]')){review=null;message='';renderCrafting();return;}
  const button=e.target.closest('[data-craft]');if(!button||button.disabled)return;
  if(!review){review={pilot,revision:cloudRevision};message='';renderCrafting();return;}
  if(review.pilot!==pilot||review.revision!==cloudRevision){review=null;renderCrafting();return;}
  button.disabled=true;const cost=Items.recipes[recipeId].scrap;
  const ok=await equipmentAction('craft',{recipeId,slot,model,weaponKind:slot==='weapon'?weaponKind:undefined,confirmed:true});
  review=null;message=ok?'Craft saved. Spent '+cost+' Scrap. Your new equipment is in the inventory above.':$('itemMessage').textContent;renderCrafting();
 };
 const previous=renderEquipment;renderEquipment=function(){previous();renderCrafting();};renderCrafting();
})();
