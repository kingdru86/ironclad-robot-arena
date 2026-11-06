'use strict';
(() => {
 $('inventoryType').onchange=e=>{inventoryTypeValue=e.target.value;renderEquipment();};
 $('clearInventoryFilters').onclick=()=>{inventoryTypeValue='all';inventoryFilterValue='all';inventoryRarityValue='all';inventorySearchValue='';renderEquipment();};
 const faqLink=document.createElement('button');faqLink.textContent='FAQ';faqLink.dataset.district='faq';faqLink.dataset.page='faq';document.querySelector('[data-page="help"]').after(faqLink);
 const questions=[
 ['How do I craft equipment?','Explore → Blacksmith → Crafting. Choose a recipe, slot and model or weapon type, then review the Scrap cost before confirming. The new item occupies one of your 30 backpack slots. Shared Scrap is deducted once and the randomized item is saved to your selected character. Common costs 5, Uncommon 10 and Rare 20 Scrap. Legendary, Mythic and gem recipes are not available yet.'],
 ['How do I salvage equipment?','Explore → Blacksmith. Select an item, choose Review Salvage, then confirm. Common through Mythic return 1–5 Scrap. Salvage permanently consumes the item and upgrades. Unequip it, remove it from loadouts, and remove gems first. Scrap is shared by all three characters on this server and shown at the Bank and on your character sheet. Common, Uncommon and Rare equipment recipes cost 5, 10 and 20 Scrap at the Blacksmith. Higher-tier recipes remain pending.'],
 ['How do I equip items?','Open Garage and tap an item for its full card, stat comparison and Equip/Unequip action. On desktop, hover to preview; select an item for the same detail dialog. Close it to use the rest of the inventory actions.'],
 ['Why is my backpack full?','The backpack holds 30 items in three rows of ten. Equipped items also occupy backpack slots. Bank or discard unused equipment before claiming loot. Older overfilled backpacks are moved to the server vault without deleting gear.'],
 ['What do rarities mean?','Common: base stats and 0 natural affixes. Uncommon: 1. Rare: 2. Legendary: 3. Mythic: 5. Matching affix ranges and component base stats increase with rarity at equal upgrades. Rarity BP is 1, 2, 3, 4 and 5 respectively.'],
 ['What weapons can I find?','Ranged: Pulse cannon, Rail driver and Scattergun. Close quarters: Arc sword, Impact bat and Siege hammer. Weapons drop from claimed enemy victories. Melee attacks require you to close the distance; armor, dodge, block, critical hits and recovery still apply.'],
 ['What are purple stars and sockets?','Each filled purple star represents one actual Greater Affix, worth 2 BP. Equipment supports at most five Greater Affixes and two sockets. Gems have ten ranks; Rank 10 gives 15 BP. Intermediate gem effects and some workshop odds are still pending.'],
 ['Where are upgrades and the bank?','Open Explore for Blacksmith, Gemworks, Bank and other services. Each server has three separate characters, sharing that server’s bank. Crafted Mythics are limited to two equipped; Found Mythics use normal slot limits.'],
 ['How does the Text Arena work?','Explore → Text Arena. Start an encounter, then Attack, Guard, Recover or Retreat. It uses a snapshot of your equipped stats. This practice mode has no XP, loot or currency rewards. Leaving the page keeps the fight until you reload.'],
 ['My equipment or save is missing. What should I do?','Check the selected server and character. Wait for Saved to account. If a save conflict appears, reload the cloud version before trying again. Do not overwrite another device’s changes.'],
 ['Why can’t I upgrade or claim rewards?','Locked items cannot be modified except repairs. Some workshop values are pending balance rules. Rewards require an eligible enemy victory, the character who fought it, an unclaimed record, and free backpack space.'],
 ['How do leveling and rebirth work?','Maximum level is 140. At level 140, Explore → Rebirth Chamber resets you to level 15 while keeping gear and currencies. Each rebirth adds 1% life, 1% damage and 5 BP, up to 5 rebirths.']
 ];
 const faq=document.createElement('section');faq.className='faq-list';
 document.querySelectorAll('#help p,.bp-panel p').forEach(element=>{
  element.innerHTML=element.innerHTML
   .replace('level up to 70','level up to 140')
   .replace('Level is capped at 70. At level 70','Level is capped at 140. At level 140')
   .replace('up to 100 rebirths','up to 5 rebirths');
 });
 faq.innerHTML=questions.map(([q,a])=>'<details><summary>'+GearUI.escape(q)+'</summary><p>'+GearUI.escape(a)+'</p></details>').join('');
 $('faq').append(faq);
 const arena=document.createElement('section');arena.className='text-arena-panel panel';
 arena.innerHTML='<p>Practice encounter · equipped stats · no rewards</p><button id="textStart" class="primary">START ENCOUNTER</button><div id="textVitals"></div><div class="text-actions"><button data-text-action="attack">ATTACK</button><button data-text-action="guard">GUARD</button><button data-text-action="recover">RECOVER ENERGY</button><button data-text-action="retreat">RETREAT</button></div><ol id="textLog" role="log" aria-live="polite"></ol>';
 $('text-arena').append(arena);
 let fight=null;
 const log=text=>{const li=document.createElement('li');li.textContent=text;$('textLog').append(li);li.scrollIntoView({block:'nearest'});};
 const render=()=>{const active=fight&&!fight.ended;document.querySelectorAll('[data-text-action]').forEach(b=>b.disabled=!active);$('textStart').disabled=!!active;if(fight)$('textVitals').textContent=fight.fighters.map(f=>f.b.name+' · HP '+Math.max(0,Math.ceil(f.hp))+' / '+f.s.hp+' · ENERGY '+Math.floor(f.energy)+' / '+f.s.maxEnergy).join('   |   ');};
 function strike(a,b,report,guard=false){
  if(a.energy<a.s.energyCost){a.energy=Math.min(a.s.maxEnergy,a.energy+a.s.regen);log(a.b.name+' recharges instead of attacking.');return;}
  a.energy-=a.s.energyCost;report.shots++;
  if(Math.random()<b.s.dodge){log(b.b.name+' evades '+a.b.name+'’s attack.');return;}
  const critical=Math.random()<a.s.crit,profile=Items.weaponProfile(a.b),pellets=profile.category==='ranged'&&a.b.weapon===2?5:1;
  const amount=applyDirectDamage(a,b,a.s.damage*pellets*(critical?a.s.critDamage:1)*(guard?.5:1),profile.type,report);report.hits++;
  log(a.b.name+' '+(profile.category==='melee'?'strikes with '+profile.name:'fires '+profile.name)+' for '+Math.round(amount)+' damage'+(critical?' — critical hit!':'.'));
 }
 $('textStart').onclick=()=>{
  if(!cloudReady)return;
  const selected=structuredClone(builds[pilot]),enemy=npcBuild(npcSettings());
  fight={fighters:[selected,enemy].map(b=>{const s=stats(b);return{b,s,hp:s.hp,energy:s.maxEnergy,shield:0,bp:battlePower(b).total};}),reports:[freshReport(),freshReport()],round:0,ended:false};
  $('textLog').replaceChildren();log(selected.name+' challenges '+enemy.name+'. Your current equipment and stats are locked for this encounter.');render();
 };
 arena.addEventListener('click',e=>{
  const action=e.target.closest('[data-text-action]')?.dataset.textAction;if(!action||!fight||fight.ended)return;
  const [player,enemy]=fight.fighters;fight.round++;log('Turn '+fight.round);
  if(action==='retreat'){fight.ended=true;log('You retreat. No rewards or penalties.');render();return;}
  if(action==='attack')strike(player,enemy,fight.reports[0]);
  if(action==='guard')log('You brace for impact. Incoming damage is halved this turn.');
  if(action==='recover'){player.energy=Math.min(player.s.maxEnergy,player.energy+player.s.regen*2);log('You divert reactor power into energy recovery.');}
  if(enemy.hp>0&&player.hp>0)strike(enemy,player,fight.reports[1],action==='guard');
  for(const f of fight.fighters)f.energy=Math.min(f.s.maxEnergy,f.energy+f.s.regen*.5);
  if(player.hp<=0||enemy.hp<=0||fight.round>=200){fight.ended=true;log(player.hp<=0?'Defeat. Reconfigure your equipment and try again.':enemy.hp<=0?'Victory! Practice encounter completed.':'Draw — turn limit reached.');}
  render();
 });render();renderEquipment();
})();
