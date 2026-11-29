'use strict';
(function(root){
 const slots={head:'Head',chassis:'Chest armor',shoulders:'Shoulders',arms:'Arms',hands:'Hands',legs:'Legs',drive:'Feet / drive',reactor:'Reactor',module:'Utility module',weapon:'Weapon'};
 const rarities=[{name:'Common',color:'#f0f0f0',bp:1},{name:'Uncommon',color:'#a3eb91',bp:2},{name:'Rare',color:'#66b6ff',bp:3},{name:'Legendary',color:'#ff5358',bp:4},{name:'Mythic',color:'#da7cff',bp:5}];
 // Preserved card values serve as top-tier anchors; rarity bands below set actual rolls.
 const affixes={life:{name:'Maximum Life',icon:'♥',min:900,max:1800,unit:'',key:'hp'},reduction:{name:'Damage Reduction',icon:'⬡',min:7,max:14,unit:'%',key:'damageReduction',slots:['chassis','shoulders','legs','drive','reactor']},critical:{name:'Critical Strike Damage',icon:'✦',min:20,max:50,unit:'%',key:'critDamage',slots:['weapon','head','arms','hands','module']},fire:{name:'Fire Resistance',icon:'♨',min:40,max:80,unit:'',key:'fireResistance'},lightning:{name:'Lightning Resistance',icon:'ϟ',min:20,max:80,unit:'',key:'lightningResistance'}};
 // IRONCLAD combat-affix baseline. Top-tier anchors; rarity bands govern generated and migrated items.
 const combatAffixes={
  plating:['Armor','armor',30,90,'',['chassis','shoulders','legs','head']],
  force:['Attack Damage','damage',5,15,'',['weapon','arms','hands']],
  precision:['Critical Strike Chance','crit',1,3,'%',['head','hands','module']],
  haste:['Attack Speed','attackSpeed',3,7,'%',['weapon','arms','hands']],
  evasion:['Dodge Chance','dodge',1,3,'%',['drive','legs','module']],
  block:['Block Chance','blockChance',3,8,'%',['chassis','shoulders','arms']],
  cooldown:['Cooldown Reduction','cooldownReduction',2,5,'%',['head','reactor','module']],
  capacity:['Maximum Energy','maxEnergy',5,15,'',['head','reactor','module']],
  efficiency:['Energy Cost Reduction','resourceCostReduction',3,7,'%',['weapon','hands','reactor']],
  generation:['Energy Generation','resourceGeneration',4,10,'%',['reactor','module']],
  recovery:['Life on Hit','lifeOnHit',2,8,'',['weapon','hands']],
  scavenging:['Life on Kill','lifeOnKill',30,90,'',['weapon','reactor','module']],
  retaliation:['Thorns','thorns',5,18,'',['chassis','shoulders','legs']],
  fortune:['Lucky Hit Bonus','luckyHit',3,8,'%',['head','hands','module']],
  exposure:['Vulnerable Damage Bonus','vulnerable',3,8,'%',['weapon','arms','module']],
  physicalWard:['Physical Resistance','physicalResistance',20,80,'',['chassis','shoulders','legs','drive']],
  mobility:['Movement Speed','speed',3,8,'',['legs','drive']],
  repairBoost:['Healing Bonus','heal',3,8,'%',['chassis','reactor','module']],
 };
 for(const [type,[name,key,min,max,unit,eligible]] of Object.entries(combatAffixes))affixes[type]={name,key,min,max,unit,slots:eligible,icon:'◆'};
 const gems={legacy:{name:'Legacy Super Gem',color:'#aab4c8',cut:'diamond'},core:{name:'Offense Pearl Core',color:'#ff3b5f',cut:'pear'},matrix:{name:'Defense Trillion Matrix',color:'#31c9ff',cut:'trillion'},circuit:{name:'Utility Rose Circuit',color:'#73e896',cut:'rose'}};

 const legacyAffixData={
  strength:['Strength','strength',''],intelligence:['Intelligence','intelligence',''],willpower:['Willpower','willpower',''],dexterity:['Dexterity','dexterity',''],
  hp:['Maximum Life','hp',''],armor:['Armor','armor',''],damage:['Base Damage','damage',''],speed:['Movement Speed','speed',''],
  crit:['Critical Chance','crit','%'],dodge:['Dodge Chance','dodge','%'],resist:['All Resistance','resist','%'],regen:['Energy / sec','regen',''],
  heal:['Healing','heal','%'],attackSpeed:['Attack Speed','attackSpeed','%'],overpower:['Overpower Damage','overpower','%']
 };
 for(const [key,[name,stat,unit]] of Object.entries(legacyAffixData))affixes[key]={name,icon:'◆',min:null,max:null,unit,key:stat,legacy:true};
 const legacyStats={
  head:[{strength:4},{armor:35},{intelligence:4}],chassis:[{strength:4},{dexterity:4},{willpower:4}],weapon:[{intelligence:3},{strength:3},{dexterity:3}],drive:[{willpower:3},{dexterity:3},{armor:40}],
  shoulders:[{armor:90,strength:4},{dexterity:8,speed:8},{intelligence:8,resist:.04}],arms:[{strength:8,damage:10},{intelligence:8,regen:2},{dexterity:6,attackSpeed:.08}],
  hands:[{strength:5,armor:40},{crit:.04,dexterity:4},{willpower:6,heal:.2}],legs:[{hp:180,armor:50},{dexterity:6,dodge:.025},{willpower:8,hp:120}],
  reactor:[{willpower:5,regen:3},{intelligence:8,damage:14},{hp:220,heal:.25}],module:[{crit:.025,dexterity:3},{resist:.06,armor:60},{overpower:.4,strength:5}]
 };
 function legacyItem({id,slot,model,old,name}){
  const affixRows=Object.entries(legacyStats[slot][model]).map(([type,value])=>({type,value:affixes[type].unit==='%'?round(value*100):value,ga:false,tempered:false}));
  return {id,slot,model,rarity:old.quality,origin:'found',rank:1,name,description:'Original robot component and saved affixes.',baseType:'legacy',baseValue:0,enhancement:old.plus,endowment:0,transmutations:0,locked:false,durability:100,maxDurability:100,sellValue:null,set:null,ability:null,affixes:affixRows,sockets:Array.from({length:old.sockets},(_,n)=>n<old.gems?{type:'legacy',rank:1}:null)};
 }
 const recipes={
  'common-equipment':{name:'Common equipment',rarity:0,scrap:5},
  'uncommon-equipment':{name:'Uncommon equipment',rarity:1,scrap:10},
  'rare-equipment':{name:'Rare equipment',rarity:2,scrap:20}
 };
 const backpackCapacity=30;
 const stackDefinitions={
  repair:{id:'stack:repair',name:'Repair Kit',category:'consumables',description:'Restores 35% of maximum Life, modified by healing bonuses.',maxStack:99,stats:{lifeRestorePercent:35}},
  energy:{id:'stack:energy',name:'Energy Cell',category:'consumables',description:'Restores 60 Energy plus 0.4 Energy per Intelligence.',maxStack:99,stats:{energyRestore:60,intelligenceScaling:0.4}},
  scrap:{id:'stack:scrap',name:'Scrap',category:'materials',description:'Recovered metal used for equipment crafting.',maxStack:1000000000,stats:{craftingValue:1}}
 };
 function stackBag(inv,category){
  if(!inv)throw Error('Inventory is unavailable.');
  const key=category==='consumables'?'consumableItems':'materialItems';
  inv[key]??=[];return inv[key];
 }
 function stackCount(holder,type){
  const def=stackDefinitions[type],inv=holder?.inventoryV2||holder;
  if(!def||!inv)return 0;
  const key=def.category==='consumables'?'consumableItems':'materialItems';
  if(Array.isArray(inv[key]))return inv[key].filter(item=>item.id.startsWith(def.id+':')).reduce((sum,item)=>sum+item.quantity,0);
  if(type==='scrap')return inv.materials?.scrap??0;
  return holder?.combat?.consumables?.[type==='repair'?'repairKits':'energyCells']??3;
 }
 function setStackCount(holder,type,quantity){
  const def=stackDefinitions[type],inv=holder?.inventoryV2||holder;
  if(!def||!inv||!Number.isSafeInteger(quantity)||quantity<0)throw Error('Invalid item quantity.');
  const bag=stackBag(inv,def.category),existing=bag.filter(item=>item.id.startsWith(def.id+':'));
  const needed=Math.ceil(quantity/def.maxStack);
  if(bag.length-existing.length+needed>backpackCapacity)throw Error(def.category==='consumables'?'Consumables bag is full.':'Materials bag is full.');
  if(quantity>def.maxStack*backpackCapacity)throw Error('Item stack capacity exceeded.');
  const kept=new Set();
  for(let index=0;index<needed;index++){
   const record={...def,id:existing[index]?.id||def.id+':'+crypto.randomUUID(),kind:'stack',itemLevel:1,rarity:0,quantity:Math.min(def.maxStack,quantity-index*def.maxStack)};
   if(existing[index]){Object.assign(existing[index],record);kept.add(existing[index]);}
   else{bag.push(record);kept.add(record);}
  }
  for(let i=bag.length-1;i>=0;i--)if(bag[i].id.startsWith(def.id+':')&&!kept.has(bag[i]))bag.splice(i,1);
  if(type==='scrap')inv.materials={...inv.materials,scrap:quantity};
  else{holder.combat??={passive:'assault-calibration',skill:'shock-burst',consumables:{repairKits:3,energyCells:3}};holder.combat.consumables??={repairKits:3,energyCells:3};holder.combat.consumables[type==='repair'?'repairKits':'energyCells']=quantity;}
 }
 function ensureStackItems(builds){
  let changed=false;
  for(const build of builds){
   if(!build?.inventoryV2)continue;
   const legacyCounts={repair:stackCount(build,'repair'),energy:stackCount(build,'energy')};
   const before=JSON.stringify([build.inventoryV2.consumableItems,build.combat?.consumables]);
   for(const type of ['repair','energy']){
    setStackCount(build,type,legacyCounts[type]);
   }
   if(before!==JSON.stringify([build.inventoryV2.consumableItems,build.combat?.consumables]))changed=true;
  }
  const bank=builds.find(build=>build?.inventoryV2)?.inventoryV2;
  if(bank){const quantity=stackCount(bank,'scrap'),before=JSON.stringify([bank.materialItems,bank.materials]);setStackCount(bank,'scrap',quantity);if(before!==JSON.stringify([bank.materialItems,bank.materials]))changed=true;}
  return changed;
 }
 function craftQuote(build,bank,recipeId,slot,model,weaponKind){
  if(!Object.hasOwn(recipes,recipeId))return{allowed:false,reason:'Recipe is unavailable.'};
  const recipe=recipes[recipeId],scrap=stackCount(bank,'scrap');
  let reason='';
  if(!Object.hasOwn(slots,slot)||!Number.isInteger(model)||model<0||model>2)reason='Select a valid equipment slot and model.';
  else if(slot==='weapon'&&(!Object.hasOwn(weaponKinds,weaponKind)||(['pulse','rail','scatter'].includes(weaponKind)&&['pulse','rail','scatter'][model]!==weaponKind)))reason='Select a matching weapon type and model.';
  else if(!build.inventoryV2||!bank)reason='Load your inventory and shared vault first.';
  else if(build.inventoryV2.items.length>=30)reason='Backpack is full. Free a slot before crafting.';
  else if(scrap<recipe.scrap)reason='Not enough Scrap.';
  return{allowed:!reason,reason,recipe,cost:recipe.scrap,balance:scrap,remaining:scrap-recipe.scrap};
 }
 function craftEquipment(build,bank,input,random=Math.random){
  const quote=craftQuote(build,bank,input.recipeId,input.slot,input.model,input.weaponKind);
  if(!quote.allowed)throw Error(quote.reason);
  if(typeof input.id!=='string'||!input.id||build.inventoryV2.items.some(i=>i.id===input.id))throw Error('Invalid new equipment ID.');
  const item=makeItem({id:input.id,slot:input.slot,model:input.model,weaponKind:input.weaponKind,rarity:quote.recipe.rarity,origin:'crafted',itemLevel:Math.min(progressionRules.levelCap,Math.max(1,Math.trunc(build.progression?.level||1)))},random);
  item.description='Forged at the Blacksmith with rarity-scaled stats.';
  setStackCount(bank,'scrap',quote.remaining);build.inventoryV2.items.push(item);
  return{item,cost:quote.cost};
 }
 const materialCap=1000000000;
 function salvageQuote(build,item){
  const inv=build.inventoryV2;
  if(!item||!inv?.items.some(i=>i.id===item.id))return{allowed:false,reason:'Select an item from this character’s backpack.',scrap:0};
  const scrap=item.rarity+1;
  if(Object.values(inv.equipped).includes(item.id)||inv.offhandWeaponId===item.id)return{allowed:false,reason:'Unequip this item before salvaging it.',scrap};
  if((inv.loadouts||[]).some(l=>Object.values(l.equipped).includes(item.id)))return{allowed:false,reason:'Remove this item from saved loadouts first.',scrap};
  if(item.sockets.some(Boolean))return{allowed:false,reason:'Remove socketed gems at Gemworks first.',scrap};
  return{allowed:true,reason:'Salvage permanently consumes this item and its upgrades.',scrap};
 }
 function salvage(build,bank,itemId){
  const item=build.inventoryV2?.items.find(i=>i.id===itemId),quote=salvageQuote(build,item);
  if(!quote.allowed)throw Error(quote.reason);
  if(!bank)throw Error('Shared material storage is unavailable.');
  const current=stackCount(bank,'scrap');
  if(!Number.isSafeInteger(current)||current<0||current+quote.scrap>materialCap)throw Error('Shared Scrap storage is full.');
  setStackCount(bank,'scrap',current+quote.scrap);
  build.inventoryV2.items=build.inventoryV2.items.filter(i=>i.id!==itemId);
  return{scrap:quote.scrap};
 }
 const setSlots=['chassis','head','hands','drive','module'];
 const modifierTypes=['flat','percent','multiplier'];
 const rules={enhancementMax:12,enhancementStatStep:.01,maxNaturalAffixes:5,craftedMythicLimit:2,itemBPCap:255,transmutationMax:5,transmutationStep:.1,gaRollsConfigured:false,transmutationOddsConfigured:false,randomGenerationConfigured:true};
 const balance={gemStatRanks:{},affixRanges:{},greaterAffixChance:null,temperSixthChance:null,temperAttemptLimit:null,transmutationSuccessChances:null,transmutationContinuationChances:null,durabilityLoss:null};
 const round=n=>Math.round(n*100)/100;
 const gaCount=item=>item.affixes.filter(a=>a.ga).length;
 function gemBP(gem){return gem.type==='legacy'?1:gem.rank===10?15:0;}
 function bpParts(item){return{rarity:rarities[item.rarity].bp,enhancement:item.enhancement,sockets:item.sockets.length*3,ga:gaCount(item)*2,gems:item.sockets.reduce((n,g)=>n+(g?gemBP(g):0),0),set:item.set?2:0};}
 function itemBP(item){const ordinary=Object.values(bpParts(item)).reduce((n,v)=>n+v,0);return item.npcBound===true?ordinary+Math.max(0,Math.trunc(item.agencyPower||0)):Math.min(rules.itemBPCap,ordinary);}
 function offhandWeapon(build){const inv=build?.inventoryV2;if(build?.archetype!=='trojan'||!inv?.offhandWeaponId)return null;const item=inv.items.find(x=>x.id===inv.offhandWeaponId);return item?.slot==='weapon'&&['sword','bat'].includes(item.weaponKind)&&inv.equipped.weapon!==item.id?item:null;}
 function equipped(build){const inv=build.inventoryV2;if(!inv)return[];const base=Object.values(inv.equipped).map(id=>inv.items.find(x=>x.id===id)).filter(Boolean),off=offhandWeapon(build);if(off)base.push(off);return base;}
 function setCount(build){return equipped(build).filter(i=>i.set==='voidreign'&&setSlots.includes(i.slot)).length;}
 function power(build){const p={level:build.progression.level,rebirth:Math.min(progressionRules.rebirthCap,build.progression.rebirth||0)*progressionRules.bpPerRebirth,quality:0,plus:0,sockets:0,ga:0,gems:0,set:0,agency:0};for(const item of equipped(build)){const n=bpParts(item);p.quality+=n.rarity;p.plus+=n.enhancement;p.sockets+=n.sockets;p.ga+=n.ga;p.gems+=n.gems;p.set+=n.set;if(build.agencyRival===true&&item.npcBound===true)p.agency+=Math.max(0,Math.trunc(item.agencyPower||0));}if(setCount(build)>=5)p.set+=10;return{...p,total:Object.values(p).reduce((a,b)=>a+b,0)};}
 const enhancementFactor=item=>1+Math.max(0,Math.min(rules.enhancementMax,item.enhancement||0))*rules.enhancementStatStep;
 const factor=item=>(1+item.endowment*.04)*1.1**item.transmutations;
 function baseValue(item){return round(item.baseValue*enhancementFactor(item)*1.1**item.transmutations);}
 function affixValue(item,affix){return round(affix.value*factor(item));}
 function bonuses(build){const out={};const add=(k,v)=>out[k]=(out[k]||0)+v;for(const item of equipped(build)){if(build.agencyRival===true&&item.npcBound===true){const grade=Math.max(0,Math.trunc(item.agencyPower||0));add('hp',grade*4);add('damage',grade*.08);add('armor',grade*.3);}if(item.baseType==='armor')add('armor',baseValue(item));for(const a of item.affixes){const def=affixes[a.type];add(def.key,affixValue(item,a)/(def.unit==='%'?100:1));}for(const g of item.sockets)if(g){const ranks=balance.gemStatRanks?.[g.type];if(ranks)for(const [k,values]of Object.entries(ranks))if(Array.isArray(values)&&values.length===10)add(k,values[g.rank-1]);}}const count=setCount(build);if(count>=2)add('hpPercent',.1);if(count>=3)add('damageReduction',.15);return out;}
 function itemForSlot(build,slot){if(slot==='offhand')return offhandWeapon(build);const inv=build.inventoryV2;return inv?.items.find(i=>i.id===inv.equipped[slot])??null;}
 function weaponDamage(build){const w=itemForSlot(build,'weapon');return w&&w.baseType==='damage'?baseValue(w):null;}
 function voidAbility(build){const has=equipped(build).some(i=>i.ability==='void-dominion');return has?{chance:.1,duration:setCount(build)>=4?9:6,bonus:setCount(build)>=5?.45:.15,slow:setCount(build)>=5?.1:0}:null;}
 const rarityBaseline=[
  {affixes:0,roll:[0,0],base:[1,1.05]},
  {affixes:1,roll:[.10,.14],base:[1.10,1.15]},
  {affixes:2,roll:[.22,.30],base:[1.25,1.30]},
  {affixes:3,roll:[.46,.60],base:[1.45,1.50]},
  {affixes:5,roll:[1,1],base:[1.70,1.70]},
 ];
 const weaponKinds={
 pulse:{name:'Pulse cannon',category:'ranged',type:'lightning'},
 rail:{name:'Rail driver',category:'ranged',type:'physical'},
 scatter:{name:'Scattergun',category:'ranged',type:'physical'},
 sword:{name:'Arc sword',category:'melee',type:'physical',reach:100,rate:.55,cost:8},
 bat:{name:'Impact bat',category:'melee',type:'physical',reach:85,rate:.75,cost:7},
 hammer:{name:'Siege hammer',category:'melee',type:'physical',reach:90,rate:1.05,cost:12}
 };
 function weaponProfile(build){const item=itemForSlot(build,'weapon'),model=Number.isInteger(build.weapon)&&build.weapon>=0&&build.weapon<3?build.weapon:0;return weaponKinds[item?.weaponKind]||weaponKinds[['pulse','rail','scatter'][model]];}
 const legacyAnchors={strength:10,intelligence:10,willpower:10,dexterity:10,hp:1800,armor:90,damage:15,speed:8,crit:3,dodge:3,resist:8,regen:5,heal:8,attackSpeed:7,overpower:50};
 const baseAnchors={weapon:[130,320,90],head:[90,120,75],chassis:[260,180,360],shoulders:[80,60,70],arms:[70,60,80],hands:[60,45,50],legs:[100,75,90],drive:[70,55,80],reactor:[50,45,60],module:[35,40,30]};
 const baselineVersion=2;
 const itemLevelMax=70;
 const itemLevelMultiplier=level=>Math.pow((Math.max(1,Math.min(itemLevelMax,level))+9)/(itemLevelMax+9),1.4);
 // Provisional rarity: 0.1% of naturally dropped weapons; tune after simulations.
 const hiddenTraitChance=.001;
 // Provisional class-bound item chance; separate from hidden weapon traits.
 const classItemChance=.02;
 const classIds=['strength','dexterity','intelligence','willpower','trojan','assassin','ninja','monk','pirate','dragon_warrior','windwalker','thunderstriker'];
 function canEquipClass(build,item){return !item?.requiredClass||item.requiredClass===build?.archetype;}
 const hiddenWeaponTraits={
  venomous_corruption:{id:'venomous_corruption',name:'Venomous Corruption',kind:'dot',chance:.20,damage:180,ticks:3,tickSeconds:1,damageType:'toxic'},
  infernal_ignition:{id:'infernal_ignition',name:'Infernal Ignition',kind:'dot',chance:.18,damage:150,ticks:3,tickSeconds:1,damageType:'fire'},
  serrated_wound:{id:'serrated_wound',name:'Serrated Wound',kind:'dot',chance:.17,damage:120,ticks:3,tickSeconds:1,damageType:'bleed'},
  static_disruption:{id:'static_disruption',name:'Static Disruption',kind:'shock',chance:.12,drain:20,delay:1.5},
  cryo_lock:{id:'cryo_lock',name:'Cryo Lock',kind:'slow',chance:.15,slow:.25,duration:3},
  life_siphon:{id:'life_siphon',name:'Life Siphon',kind:'siphon',chance:.15,heal:75},
  armor_shatter:{id:'armor_shatter',name:'Armor Shatter',kind:'armor-break',chance:.12,bonus:.15,duration:3},
  energy_leech:{id:'energy_leech',name:'Energy Leech',kind:'drain',chance:.16,drain:30,restore:15}
 };
 function itemLevelOf(item){return Number.isInteger(item.itemLevel)?Math.max(1,Math.min(itemLevelMax,item.itemLevel)):1;}
 const anchor=type=>affixes[type]?.max??legacyAnchors[type];
 const clampRoll=n=>Math.max(0,Math.min(1,Number.isFinite(n)?n:.5));
 function affixRange(item,affix,effective=false){
  const d=affixes[affix.type];if(item.balanceVersion!==baselineVersion)return{min:d.min,max:d.max};
  const [,high]=rarityBaseline[item.rarity].roll,mult=(affix.ga?1.5:1)*itemLevelMultiplier(itemLevelOf(item))*(effective?factor(item):1);
  const value=round(anchor(affix.type)*high*mult);return{min:value,max:value};
 }
 function baselineAffix(item,type,roll,ga=false,tempered=false){const a={type,ga,tempered,modifier:affixes[type].unit==='%'?'percent':'flat'},range=affixRange(item,a);return{...a,value:range.max};}
 function eligiblePool(slot){return Object.keys(affixes).filter(type=>!affixes[type].legacy&&(!affixes[type].slots||affixes[type].slots.includes(slot)));}
 function baselineBase(item,roll=.5){const [,high]=rarityBaseline[item.rarity].base;return round(baseAnchors[item.slot][item.model]*high*itemLevelMultiplier(itemLevelOf(item)));}
 function vendorSellValue(item){
  if(Number.isSafeInteger(item?.sellValue)&&item.sellValue>=0)return item.sellValue;
  if(item?.sellValue!==null||item.balanceVersion!==baselineVersion||!['found','crafted'].includes(item.origin)||!Number.isInteger(item.itemLevel)||item.itemLevel<1||item.itemLevel>itemLevelMax)return null;
  return Math.floor((100+20*item.itemLevel)/4);
 }
 function makeItem(input,random=Math.random){
  const {id,slot,model,rarity,origin}=input;if(input.itemLevel!==undefined&&(!Number.isInteger(input.itemLevel)||input.itemLevel<1||input.itemLevel>itemLevelMax))throw Error('Invalid Item Level.');if(!slots[slot]||!Number.isInteger(model)||model<0||model>2||!Number.isInteger(rarity)||rarity<0||rarity>4||!['found','crafted'].includes(origin))throw Error('Invalid item roll.');
  const pool=eligiblePool(slot);
  const names={head:'Visor',chassis:'Frame Plate',shoulders:'Pauldrons',arms:'Actuators',hands:'Gauntlets',legs:'Greaves',drive:'Striders',reactor:'Reactor',module:'Control Seal',weapon:'Cannon'},prefix=['Iron','Emerald','Azure','Crimson','Astral'][rarity];
  const item={id,slot,model,rarity,origin,itemLevel:input.itemLevel??1,rank:1,name:prefix+' '+names[slot],description:'Recovered arena equipment with rarity-scaled stats.',baseType:slot==='weapon'?'damage':'armor',baseValue:0,enhancement:0,endowment:0,transmutations:0,locked:false,durability:100,maxDurability:100,sellValue:Math.floor((100+20*(input.itemLevel??1))/4),set:null,ability:null,affixes:[],sockets:[],balanceVersion:baselineVersion};
  if(slot==='weapon'){item.weaponKind=input.weaponKind||(random()<.5?['pulse','rail','scatter'][model]:['sword','bat','hammer'][Math.min(2,Math.floor(random()*3))]);if(!weaponKinds[item.weaponKind])throw Error('Unknown weapon type.');item.name=prefix+' '+weaponKinds[item.weaponKind].name;}item.baseValue=baselineBase(item);item.affixes=[];const available=[...pool];while(item.affixes.length<rarityBaseline[rarity].affixes&&available.length){const index=Math.floor(random()*available.length),type=available.splice(index,1)[0];item.affixes.push(baselineAffix(item,type,random()));}
   if(origin==='found'&&random()<classItemChance)item.requiredClass=classIds[Math.floor(random()*classIds.length)];
   if(slot==='weapon'&&origin==='found'&&random()<hiddenTraitChance){const keys=Object.keys(hiddenWeaponTraits);item.hiddenTrait=keys[Math.floor(random()*keys.length)];}
   return item;
 }
 // The town NPC sells a small, predictable common stock. Prices are fixed in
 // credits, independent of world XP/reward multipliers and client input.
 function vendorStock(build){
  const level=Math.min(itemLevelMax,1+5*Math.floor((Math.max(1,build.progression?.level||1)-1)/5));
  const gearPrice=100+20*level;
  return [
   {id:'weapon',name:'Common class weapon',level,price:gearPrice},
   {id:'chassis',name:'Common frame plate',level,price:gearPrice},
   {id:'head',name:'Common visor',level,price:gearPrice},
   {id:'repair',name:'Repair Kit',price:50},
   {id:'energy',name:'Energy Cell',price:50},
  ];
 }
 function vendorPurchase(build,stockId,newId){
  const stock=vendorStock(build).find(entry=>entry.id===stockId);
  if(!stock)throw Error('This item is not sold by the trader.');
  const inv=build.inventoryV2;
  if(!inv)throw Error('Initialize equipment before visiting the trader.');
  if(!Number.isSafeInteger(inv.silver||0)||inv.silver<stock.price)throw Error('Not enough credits.');
  let item=null;
  if(['weapon','chassis','head'].includes(stockId)){
   if(inv.items.length>=30)throw Error('Backpack is full.');
   const weapon=starterWeapons[build.archetype];
   if(stockId==='weapon'&&!weapon)throw Error('No class weapon is available.');
   item=makeItem({id:newId(),slot:stockId,model:stockId==='weapon'?weapon.model:0,weaponKind:stockId==='weapon'?weapon.kind:undefined,rarity:0,origin:'crafted',itemLevel:stock.level},()=>0);
   item.name=stockId==='weapon'?weapon.label:item.name;
   if(stockId==='weapon')item.requiredClass=build.archetype;
   item.description='Standard equipment supplied by the Forge City trader.';
   item.sellValue=Math.floor(stock.price/4);
   item.acquired={source:'vendor',at:new Date().toISOString()};
   inv.items.push(item);
  }else{
   const count=stackCount(build,stockId);
   if(count>=99)throw Error('Supply stock is full (99).');
   setStackCount(build,stockId,count+1);
  }
  inv.silver-=stock.price;
  return {stock,item};
 }
 // Starter gear is created once, only by the authenticated character-creation
 // endpoint. Fixed rolls cannot produce random-drop-only Hidden Traits or bonus
 // class-restricted loot. The class weapon is explicitly locked to its class.
 const starterWeapons={
  strength:{kind:'hammer',model:2,label:'Juggernaut Impact Hammer'},
  trojan:{kind:'sword',model:0,label:'Ravager One-Handed Sword'},
  dexterity:{kind:'rail',model:1,label:'Railgunner Rail Rifle'},
  assassin:{kind:'bat',model:1,label:'Phantom Close-Combat Blade'},
  ninja:{kind:'sword',model:0,label:'Specter Precision Blade'},
  monk:{kind:'bat',model:1,label:'Lifeforge Impact Staff'},
  pirate:{kind:'scatter',model:2,label:'Bombardier Scatter Cannon'},
  dragon_warrior:{kind:'sword',model:0,label:'Drakon Saber'},
  windwalker:{kind:'sword',model:0,label:'Zephyr Light Blade'},
  willpower:{kind:'pulse',model:0,label:'Aegis Restoration Emitter'},
  intelligence:{kind:'pulse',model:0,label:'Pyrocore Thermal Emitter'},
  thunderstriker:{kind:'pulse',model:0,label:'Voltstriker Arc Launcher'}
 };
 function starterKit(build,newId){
  if(!build||!classIds.includes(build.archetype)||!build.inventoryV2)throw Error('Invalid starter character.');
  const inv=build.inventoryV2;
  if(inv.items.length||Object.keys(inv.equipped||{}).length)throw Error('Starter equipment can only be granted to a new character.');
  if(typeof newId!=='function')throw Error('Starter item ID factory is required.');
  const classWeapon=starterWeapons[build.archetype];
  const templates=[
   {slot:'chassis',model:build.chassis??0,name:'Starter Chest Armor'},
   {slot:'legs',model:0,name:'Starter Leg Armor'},
   {slot:'weapon',model:classWeapon.model,weaponKind:classWeapon.kind,name:classWeapon.label}
  ];
  const items=templates.map(template=>{
   const item=makeItem({id:newId(),slot:template.slot,model:template.model,
    weaponKind:template.weaponKind,rarity:0,origin:'found',itemLevel:1},()=>.5);
   item.name=template.name;
   item.description=template.slot==='weapon'
    ?'Level 1 starter weapon assigned to the '+classProfiles[build.archetype].name+' class.'
    :'Level 1 armor provided when this character was created.';
   delete item.hiddenTrait;
   delete item.requiredClass;
   if(template.slot==='weapon')item.requiredClass=build.archetype;
   return item;
  });
  if(new Set(items.map(x=>x.id)).size!==items.length)throw Error('Starter equipment IDs must be unique.');
  inv.items.push(...items);
  inv.equipped={chassis:items[0].id,legs:items[1].id,weapon:items[2].id};
  inv.starterBackfillComplete=true;
  syncModels(build);
  return items;
 }
 // One-time repair for existing level-1 characters. It never replaces an item,
 // overwrites equipment, or grants a second copy of a represented gear slot.
 function backfillStarterKit(build,newId){
  if(!build||build.progression?.level!==1||!classIds.includes(build.archetype))return{added:[],changed:false,reason:'not-eligible'};
  const inv=build.inventoryV2;
  if(!inv||inv.starterBackfillComplete)return{added:[],changed:false,reason:'already-processed'};
  if(typeof newId!=='function')throw Error('Starter ID factory required.');
  inv.equipped??={};
  const classWeapon=starterWeapons[build.archetype];
  const templates=[
   {slot:'chassis',model:build.chassis??0,name:'Starter Chest Armor'},
   {slot:'legs',model:0,name:'Starter Leg Armor'},
   {slot:'weapon',model:classWeapon.model,weaponKind:classWeapon.kind,name:classWeapon.label}
  ];
  const missing=templates.filter(template=>!inv.items.some(i=>i.slot===template.slot));
  if(inv.items.length+missing.length>30)return{added:[],changed:false,reason:'backpack-full'};
  const added=missing.map(template=>{
   const item=makeItem({id:newId(),slot:template.slot,model:template.model,
    weaponKind:template.weaponKind,rarity:0,origin:'found',itemLevel:1},()=>.5);
   item.name=template.name;
   item.description=template.slot==='weapon'
    ?'Level 1 starter weapon assigned to the '+classProfiles[build.archetype].name+' class.'
    :'Level 1 armor granted to an existing level 1 character.';
   delete item.hiddenTrait;
   delete item.requiredClass;
   if(template.slot==='weapon')item.requiredClass=build.archetype;
   return item;
  });
  const existingIds=new Set(inv.items.map(i=>i.id));
  if(added.some(i=>existingIds.has(i.id))||new Set(added.map(i=>i.id)).size!==added.length)throw Error('Duplicate starter item ID.');
  inv.items.push(...added);
  for(const item of added)if(!inv.equipped[item.slot])inv.equipped[item.slot]=item.id;
  inv.starterBackfillComplete=true;
  if(added.length)syncModels(build);
  return{added,changed:true,reason:added.length?'backfilled':'already-equipped-or-owned'};
 }
 // Deterministic one-time rebalance: keep IDs, upgrades and roll positions; archive old stats.
 function rebalanceItem(item){
  if(item.balanceVersion===baselineVersion)return false;
  if(!rarityBaseline[item.rarity]||!baseAnchors[item.slot])throw Error('Invalid saved equipment rarity or slot.');
  item.balanceOriginal={baseType:item.baseType,baseValue:item.baseValue,affixes:structuredClone(item.affixes)};
  const original=item.affixes,limit=rarityBaseline[item.rarity].affixes;
  item.itemLevel=itemLevelOf(item);item.balanceVersion=baselineVersion;item.baseType=item.slot==='weapon'?'damage':'armor';item.baseValue=baselineBase(item);
  const used=new Set(),natural=[];
  for(const a of original.filter(a=>!a.tempered)){
   if(natural.length>=limit||used.has(a.type))continue;
   const d=affixes[a.type];if(!d)throw Error('Unknown saved affix.');
   const low=d.min??0,high=d.max??anchor(a.type),roll=high>low?(a.value-low)/(high-low):1;
   natural.push(baselineAffix(item,a.type,roll,a.ga));used.add(a.type);
  }
  // Missing rows on old high-rarity items are filled reproducibly from their stable item ID.
  let seed=2166136261;for(const c of item.id)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const pool=eligiblePool(item.slot).filter(type=>!used.has(type));
  while(natural.length<limit&&pool.length){const index=Math.floor(random()*pool.length),type=pool.splice(index,1)[0];natural.push(baselineAffix(item,type,random()));used.add(type);}
  const tempered=item.rarity===4?original.find(a=>a.tempered&&!used.has(a.type)):null;
  if(tempered)natural.push(baselineAffix(item,tempered.type,.5,tempered.ga&&natural.filter(a=>a.ga).length<5,true));
  item.affixes=natural;return true;
 }
 function rebalanceBuilds(builds){let changed=false;for(const build of builds){for(const item of [...(build?.inventoryV2?.items||[]),...(build?.inventoryV2?.stash||[])]){if(!Number.isInteger(item.itemLevel)){item.itemLevel=Math.min(progressionRules.levelCap,Math.max(1,Math.trunc(build.progression?.level||1)));changed=true;}if(rebalanceItem(item))changed=true;}}return changed;}

 function reference(id='voidreign-reference'){return{id,slot:'chassis',model:2,rarity:4,origin:'found',rank:6,name:'Voidreign Frame Plate',description:'Forged in the void, resonating with the power of dominion. Those who wear it bend darkness to their will.',baseType:'armor',baseValue:1124,enhancement:9,endowment:9,transmutations:0,locked:false,durability:97,maxDurability:100,sellValue:26380,set:'voidreign',ability:'void-dominion',affixes:[{type:'life',value:1840,ga:true,tempered:false},{type:'reduction',value:13.6,ga:true,tempered:false},{type:'critical',value:46,ga:true,tempered:false},{type:'fire',value:78,ga:false,tempered:false},{type:'lightning',value:52,ga:false,tempered:false}],sockets:[{type:'core',rank:10},{type:'matrix',rank:10}]};}
 function migrate(build,index,definitions,options={}){if(build.inventoryV2)return;const items=[],loadout={};if(!options.fresh)for(const slot of Object.keys(slots)){const model=['chassis','head','weapon','drive'].includes(slot)?build[slot]:(build.gear[slot]??-1);if(model<0)continue;const old=build.forging[slot][model];const item=legacyItem({id:`legacy-${index}-${slot}-${model}`,slot,model,old,name:typeof definitions?.[slot]?.[model]==='string'?definitions[slot][model].slice(0,80):`${slots[slot]} MK.${model+1}`});items.push(item);loadout[slot]=item.id;}build.inventoryV2={version:2,items,equipped:loadout,prunedStatic:true};}
 function pruneStatic(build){const inv=build.inventoryV2;if(!inv)return 0;const retained=new Set([...Object.values(inv.equipped),inv.offhandWeaponId,...(inv.loadouts||[]).flatMap(entry=>[...Object.values(entry.equipped),entry.offhandWeaponId])]);const old=inv.items.length;inv.items=inv.items.filter(item=>{if(retained.has(item.id))return true;if(/^reference-[012]$/.test(item.id)){const baseline=reference(item.id);return JSON.stringify(item)!==JSON.stringify(baseline);}if(!/^legacy-[012]-(head|chassis|shoulders|arms|hands|legs|drive|reactor|module|weapon)-[0-2]$/.test(item.id))return true;return item.rarity!==item.model+2||item.enhancement>0||item.endowment>0||item.transmutations>0||item.locked||item.durability<100||item.sockets.length>0||item.sellValue!==null||item.affixes.some(a=>a.ga||a.tempered);});inv.prunedStatic=true;return old-inv.items.length;}
 function syncModels(build){for(const slot of Object.keys(slots)){const item=itemForSlot(build,slot);if(['chassis','head','weapon','drive'].includes(slot)){if(item)build[slot]=item.model;}else build.gear[slot]=item?item.model:-1;}}
 function equipItem(build,id){const inv=build.inventoryV2,item=inv.items.find(i=>i.id===id);if(!item)throw Error('Item not found.');if(!canEquipClass(build,item))throw Error('This item requires the '+(classProfiles[item.requiredClass]?.name||'specified')+' class.');if(inv.offhandWeaponId===id)throw Error('Unequip this weapon from your off hand first.');const other=equipped(build).filter(i=>i.id!==inv.equipped[item.slot]);if(item.rarity===4&&item.origin==='crafted'&&other.filter(i=>i.rarity===4&&i.origin==='crafted').length>=2)throw Error('Only two Crafted Mythics can be equipped. Found Mythics use normal slot limits.');inv.equipped[item.slot]=id;if(item.slot==='weapon'&&!['sword','bat'].includes(item.weaponKind))delete inv.offhandWeaponId;syncModels(build);}
 function equipOffhand(build,id){if(build.archetype!=='trojan')throw Error('Only Trojans can dual wield.');const inv=build.inventoryV2,item=inv?.items.find(i=>i.id===id),main=itemForSlot(build,'weapon');if(!item||item.slot!=='weapon'||!['sword','bat'].includes(item.weaponKind))throw Error('Off hand requires a one-handed sword or impact bat.');if(!canEquipClass(build,item))throw Error('This offhand weapon requires the '+(classProfiles[item.requiredClass]?.name||'specified')+' class.');if(!main||!['sword','bat'].includes(main.weaponKind))throw Error('Equip a one-handed main weapon first.');if(main.id===id)throw Error('A weapon cannot be held in both hands.');if(item.rarity===4&&item.origin==='crafted'&&equipped(build).filter(i=>i.id!==inv.offhandWeaponId&&i.rarity===4&&i.origin==='crafted').length>=2)throw Error('Only two Crafted Mythics can be equipped.');inv.offhandWeaponId=id;return item;}
 function unequipOffhand(build){delete build.inventoryV2.offhandWeaponId;}
 function removeItem(build,id){const item=build.inventoryV2.items.find(i=>i.id===id);if(!item)throw Error('Item not found.');if(build.inventoryV2.offhandWeaponId===id)delete build.inventoryV2.offhandWeaponId;if(build.inventoryV2.equipped[item.slot]===id){delete build.inventoryV2.equipped[item.slot];if(item.slot==='weapon')delete build.inventoryV2.offhandWeaponId;}syncModels(build);}
 function wear(item,amount=balance.durabilityLoss){if(!Number.isInteger(amount)||amount<0)return false;item.durability=Math.max(0,item.durability-amount);return true;}
 const probability=n=>Number.isFinite(n)&&n>=0&&n<=1;
 function rollAffix(slot,type,random=Math.random,item=null){
  const range=balance.affixRanges?.[slot]?.[type],def=affixes[type];
  if(!def||!range||def.slots&&!def.slots.includes(slot)||!Number.isFinite(range.min)||!Number.isFinite(range.max)||range.min<0||range.max<range.min||!modifierTypes.includes(range.modifier)||!probability(balance.greaterAffixChance))throw Error('Affix ranges, modifier types, and Greater Affix odds are awaiting balance values.');
  const ga=random()<balance.greaterAffixChance;
  if(ga&&(!Number.isFinite(range.greaterBonus)||range.greaterBonus<=0))throw Error('Greater Affix bonus is awaiting balance values.');
  if(item?.balanceVersion===baselineVersion)return baselineAffix(item,type,random(),ga);
  return {type,value:round(ga?range.max+range.greaterBonus:range.min+random()*(range.max-range.min)),ga,tempered:false,modifier:range.modifier};
 }
 function eligibleAffixes(item,index=-1){const used=new Set(item.affixes.filter((_,i)=>i!==index).map(a=>a.type));return Object.keys(balance.affixRanges?.[item.slot]||{}).filter(type=>affixes[type]&&!used.has(type)&&(!affixes[type].slots||affixes[type].slots.includes(item.slot)));}
 function workshopReady(action,item){if(action==='enchant')return item.affixes.some((_,index)=>eligibleAffixes(item,index).length>0)&&probability(balance.greaterAffixChance);if(action==='temper')return probability(balance.temperSixthChance)&&Number.isInteger(balance.temperAttemptLimit)&&balance.temperAttemptLimit>0&&eligibleAffixes(item).length>0&&probability(balance.greaterAffixChance);if(action==='transmute')return Array.isArray(balance.transmutationSuccessChances)&&balance.transmutationSuccessChances.length===5&&balance.transmutationSuccessChances.every(probability)&&Array.isArray(balance.transmutationContinuationChances)&&balance.transmutationContinuationChances.length===4&&balance.transmutationContinuationChances.every((chance,i,list)=>probability(chance)&&(i===0||chance<list[i-1]));return false;}
 function modify(item,action,args={},random=Math.random){if(action==='repair'){item.durability=item.maxDurability;return 'repaired';}if(item.locked)throw Error('This item is permanently unmodifiable.');if(action==='enhance'){if(item.enhancement>=12)throw Error('Enhancement is already +12.');item.enhancement++;return 'enhanced';}
 else if(action==='endow'){if(item.endowment>=12)throw Error('This build supports Endowment through +12.');item.endowment++;return 'endowed';}
 else if(action==='socket'){if(item.sockets.length>=2)throw Error('The item already has two sockets.');item.sockets.push(null);return 'socketed';}
 else if(action==='gem'){if(!Number.isInteger(args.socket)||args.socket<0||args.socket>=item.sockets.length)throw Error('Select an existing socket.');if(args.type===null)item.sockets[args.socket]=null;else{if(!gems[args.type]||!Number.isInteger(args.rank)||args.rank<1||args.rank>10)throw Error('Invalid gem.');item.sockets[args.socket]={type:args.type,rank:args.rank};}return 'gemmed';}
 else if(action==='enchant'){
  const index=args.affixIndex;if(!Number.isInteger(index)||index<0||index>=item.affixes.length)throw Error('Select an affix to enchant.');
  const types=eligibleAffixes(item,index);if(!types.length||!workshopReady('enchant',item))throw Error('Enchanting ranges and Greater Affix odds are awaiting balance values.');
  const next=rollAffix(item.slot,types[Math.floor(random()*types.length)],random,item);next.tempered=item.affixes[index].tempered;if(next.ga&&item.affixes.filter((a,i)=>i!==index&&a.ga).length>=5){next.ga=false;next.value=affixRange(item,next).max;}item.affixes[index]=next;return 'enchanted';
 }
 else if(action==='temper'){
  if(item.rarity!==4)throw Error('Only Mythic equipment can gain a sixth affix through Tempering.');
  if(item.affixes.length!==5||item.affixes.some(a=>a.tempered))throw Error('A sixth affix requires exactly five natural affixes.');
  if(!workshopReady('temper',item))throw Error('Tempering chance, attempt limit, and affix ranges are awaiting balance values.');
  const attempts=item.temperingAttempts||0;if(attempts>=balance.temperAttemptLimit)throw Error('No Tempering attempts remain.');item.temperingAttempts=attempts+1;
  if(random()>=balance.temperSixthChance)return 'temper-failed';
  const types=eligibleAffixes(item),next=rollAffix(item.slot,types[Math.floor(random()*types.length)],random,item);next.tempered=true;if(gaCount(item)>=5&&next.ga){next.ga=false;const range=affixRange(item,next);if(range.max!==null)next.value=range.max;}item.affixes.push(next);return 'tempered';
 }
 else if(action==='transmute'){
  if(!workshopReady('transmute',item))throw Error('Transmutation success and continuation odds are awaiting balance values.');
  const attempts=item.transmutationAttempts||0,opportunities=item.transmutationOpportunities||1;
  if(attempts>=5||attempts>=opportunities)throw Error('No Transmutation opportunities remain.');
  const success=random()<balance.transmutationSuccessChances[attempts];item.transmutationAttempts=attempts+1;
  if(success)item.transmutations++;
  if(attempts<4){if(random()<balance.transmutationContinuationChances[attempts])item.transmutationOpportunities=attempts+2;else if(!success)item.locked=true;}
  else if(!success)item.locked=true;
  return success?'transmuted':item.locked?'transmute-locked':'transmute-failed';
 }
 else throw Error('Unknown item action.');}
 // Diablo IV 3.2.3 numeric XP template (levels 1–69); see BALANCE.md for provenance.
 // The sourced XP template covers levels 1–69; levels 70–139 use the defined 6% extrapolation.
 const xpTemplate=[300,2250,5000,7500,10750,14796,20026,24010,28458,33396,40286,47934,56374,65644,75778,86814,97740,110686,124640,139640,158440,178658,200340,223536,248289,290620,332948,365648,400277,436886,475530,516260,559130,604192,651499,701104,753060,807419,864235,923559,985446,1049947,1117116,1187005,1259667,1335155,1413522,1494820,1579103,1666422,1756832,1850384,1947132,2047128,2150425,2257076,2367134,2480651,2597681,2718275,2842488,2970371,3101978,3237361,3376573,3519667,3666696,3817712,3972769];
 // Archetype = robot class. Class training bonuses are separate from earned,
 // freely allocated attribute points and are never consumed by respecs.
 const classProfiles={
  // Preserve historic IDs for players who selected one of the original four.
  strength:{name:'Juggernaut',focus:'Strength + Willpower',primary:'strength',attributes:{strength:8,willpower:4},hpPercent:.04,armorPercent:.14,critBonus:0,damageBonus:0,description:'Armored frontline fighter with a defensive shield matrix.'},
  dexterity:{name:'Railgunner',focus:'Dexterity + Strength',primary:'dexterity',attributes:{dexterity:8,strength:4},hpPercent:0,armorPercent:0,critBonus:.02,damageBonus:.04,description:'Ranged damage, accuracy, and powerful ranged volleys.'},
  intelligence:{name:'Pyrocore',focus:'Intelligence + Willpower',primary:'intelligence',attributes:{intelligence:8,willpower:4},hpPercent:0,armorPercent:0,critBonus:0,damageBonus:.06,description:'Reactor-powered thermal and energy attacks.'},
  willpower:{name:'Aegis',focus:'Willpower + Intelligence',primary:'intelligence',attributes:{willpower:8,intelligence:4},hpPercent:.05,armorPercent:.02,critBonus:0,damageBonus:0,healBonus:.18,description:'Repair, cleansing, protective buffs and squad recovery.'},
  trojan:{name:'Ravager',focus:'Strength + Dexterity',primary:'strength',attributes:{strength:8,dexterity:4},hpPercent:-.05,armorPercent:-.08,critBonus:.015,damageBonus:.08,dualWield:true,description:'Aggressive melee dual-wielder using two one-handed weapons.'},
  assassin:{name:'Phantom',focus:'Dexterity + Strength',primary:'dexterity',attributes:{dexterity:9,strength:3},hpPercent:-.07,armorPercent:-.08,critBonus:.055,damageBonus:.07,description:'Close-quarters stealth burst and execution strikes.'},
  ninja:{name:'Specter',focus:'Dexterity + Intelligence',primary:'dexterity',attributes:{dexterity:9,intelligence:3},hpPercent:-.08,armorPercent:-.06,critBonus:.035,damageBonus:.05,description:'Agile evasive attacks and toxic-control techniques.'},
  monk:{name:'Lifeforge',focus:'Willpower + Dexterity',primary:'willpower',attributes:{willpower:7,dexterity:5},hpPercent:.06,armorPercent:.05,critBonus:.01,damageBonus:.02,healBonus:.12,description:'Martial combinations, balance, and restorative support.'},
  pirate:{name:'Bombardier',focus:'Strength + Dexterity',primary:'strength',attributes:{strength:7,dexterity:5},hpPercent:0,armorPercent:-.04,critBonus:.02,damageBonus:.08,description:'Explosive guns and heavy burst attacks.'},
  dragon_warrior:{name:'Drakon',focus:'Strength + Willpower',primary:'strength',attributes:{strength:7,willpower:5},hpPercent:.05,armorPercent:.04,critBonus:.01,damageBonus:.05,description:'Close-range chained strikes and battlefield control.'},
  windwalker:{name:'Zephyr',focus:'Dexterity + Willpower',primary:'dexterity',attributes:{dexterity:8,willpower:4},hpPercent:0,armorPercent:0,critBonus:.03,damageBonus:.03,description:'Fast adaptive fighting with offensive and defensive stances.'},
  thunderstriker:{name:'Voltstriker',focus:'Intelligence + Dexterity',primary:'intelligence',attributes:{intelligence:8,dexterity:4},hpPercent:-.02,armorPercent:0,critBonus:.025,damageBonus:.065,description:'Electrical bursts and disruption of enemy systems.'}
 };
 function classTraining(build){const profile=classProfiles[build?.archetype]||classProfiles.strength,level=Math.max(1,Math.min(progressionRules.levelCap,Math.trunc(build?.progression?.level||1)));
  // Bonus growth is independent of the manually allocated character stat pool.
  const stages=1+Math.floor((level-1)/10);
  return{profile,stages,attributes:Object.fromEntries(Object.entries(profile.attributes).map(([key,value])=>[key,value*stages]))};
 }
 const progressionRules={levelCap:70,rebirthCap:3,rebirthLevel:15,bpPerRebirth:5,rebirthStatBonus:.01,lateLevelGrowth:1.06};
 function xpRequired(level){if(!Number.isInteger(level)||level<1||level>=progressionRules.levelCap)return 0;return xpTemplate[level-1]??Math.round(xpTemplate.at(-1)*progressionRules.lateLevelGrowth**(level-69));}
 function progressionState(build){const p=build.progression||{};return{level:Math.min(progressionRules.levelCap,Math.max(1,Math.trunc(p.level||1))),rebirth:Math.min(progressionRules.rebirthCap,Math.max(0,Math.trunc(p.rebirth||0))),xp:Math.max(0,Math.trunc(p.xp||0)),lifetimeXp:Math.max(0,Math.trunc(p.lifetimeXp||0)),cycle:p.cycle||'legacy',...(Number.isInteger(p.attributeBudget)&&p.attributeBudget>=0?{attributeBudget:p.attributeBudget}:{})};}
 function addExperience(build,amount){if(!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid experience reward.');const p=progressionState(build),before=p.level;p.lifetimeXp+=amount;if(!Number.isSafeInteger(p.lifetimeXp))throw Error('Experience limit reached.');if(p.level<progressionRules.levelCap){p.xp+=amount;while(p.level<progressionRules.levelCap&&p.xp>=xpRequired(p.level)){p.xp-=xpRequired(p.level);p.level++;}}if(p.level===progressionRules.levelCap)p.xp=0;if(Number.isInteger(p.attributeBudget))p.attributeBudget+=p.level-before;build.progression=p;return p.level-before;}
 function rebirth(build,cycle){const p=progressionState(build);if(p.rebirth>=progressionRules.rebirthCap)throw Error('Maximum '+progressionRules.rebirthCap+' rebirths reached.');if(p.level!==progressionRules.levelCap)throw Error('Reach level '+progressionRules.levelCap+' before rebirth.');if(typeof cycle!=='string'||!cycle.length)throw Error('A new progression cycle is required.');build.progression={...p,level:progressionRules.rebirthLevel,xp:0,rebirth:p.rebirth+1,cycle};return build.progression;}
 const rewardTiers={regular:{xp:1,credits:1,rarity:[45,30,20,4.9,.1]},elite:{xp:1.25,credits:1.5,rarity:[20,30,38,11.75,.25]},enhanced:{xp:1.5,credits:2,rarity:[10,25,45,19.5,.5]},boss:{xp:2,credits:3,rarity:[0,10,54,35,1]},uber:{xp:3,credits:5,rarity:[0,0,38,60,2]},world:{xp:4,credits:8,rarity:[0,0,27,70,3]}};
 function matchRewards(summary){
  if(summary.winner!==0||!['npc','hunt','gauntlet','control'].includes(summary.mode))throw Error('Win an enemy encounter to earn rewards.');
  const snapshot=summary.progressionSnapshot;if(!snapshot||!Number.isInteger(snapshot.level)||snapshot.level<1||snapshot.level>140||!Number.isInteger(summary.pilot))throw Error('This older match has no progression reward snapshot.');
  const tier=summary.mode==='gauntlet'?'boss':summary.mode==='hunt'?summary.enemyTier||'regular':'regular',rule=rewardTiers[tier];if(!rule)throw Error('Unknown encounter tier.');
  const difficulty={rookie:1,veteran:1.1,elite:1.25}[summary.difficulty||'veteran'];if(!difficulty)throw Error('Unknown encounter difficulty.');
  const rewardLevel=Math.min(snapshot.level,progressionRules.levelCap),fraction=.2-.12*(rewardLevel-1)/(progressionRules.levelCap-1);
  return{tier,xp:rewardLevel===progressionRules.levelCap?0:Math.round(xpRequired(rewardLevel)*fraction*rule.xp*difficulty),credits:Math.round((30+rewardLevel*8)*rule.credits*difficulty)};
 }
 function rollRarity(tier,random=Math.random){const weights=rewardTiers[tier]?.rarity;if(!weights)throw Error('Unknown reward tier.');let roll=random()*100;for(let i=0;i<weights.length;i++){roll-=weights[i];if(roll<0)return i;}return 4;}
 const progression={rules:progressionRules,xpRequired,state:progressionState,addExperience,rebirth,matchRewards,rollRarity,rewardTiers};
 const combatBase={
  attributes:{strength:10,intelligence:10,willpower:10,dexterity:10},
  core:{armor:100,energy:100,energyRegen:20,criticalChance:.05,criticalDamage:1.5,dodgePerDexterity:.0015,criticalPerDexterity:.002,armorPerStrength:4,resistancePerIntelligence:4,energyRegenPerWillpower:.2,healingPerWillpower:.01,overpowerPerWillpower:.02},
  chassis:{life:[120,85,175],speed:[185,230,145]},head:{life:[10,0,0]},
  weapon:{damage:[13,32,9],rate:[.22,.65,.66],projectile:[490,730,420],energyCost:[8,22,24]},drive:{speed:[1,1.2,.85],life:[10,0,30]},
 };
 function combatStats(build){
  if(!build?.inventoryV2)return null;
  const index=value=>Number.isInteger(value)&&value>=0&&value<3?value:0;
  const chassis=index(build.chassis),head=index(build.head),weapon=index(build.weapon),drive=index(build.drive),g=bonuses(build);
  const keys=['strength','intelligence','willpower','dexterity'];
  const training=classTraining(build);
   const attributes=Object.fromEntries(keys.map(key=>[key,(Number.isFinite(build.attributes?.[key])?build.attributes[key]:combatBase.attributes[key])+(g[key]||0)+(training.attributes[key]||0)]));
  const archetype=training.profile.primary||'strength',primary=attributes[archetype];
  const passive=['assault-calibration','reactive-armor','evasion-matrix'].includes(build.combat?.passive)?build.combat.passive:'assault-calibration';
  const armorBase=combatBase.core.armor+attributes.strength*combatBase.core.armorPerStrength+(g.armor||0),armor=armorBase*(passive==='reactive-armor'?1.12:1)*(1+training.profile.armorPercent),passiveReduction=passive==='reactive-armor'?.05:0;
  // Item baseValue is in equipment-stat units; the combat weapon table uses
  // ten damage points per unit. Keep equipped and fallback weapons on one scale.
  const equippedWeaponDamage=weaponDamage(build);
  const result={
   hp:Math.round(((combatBase.chassis.life[chassis]+combatBase.head.life[head]+combatBase.drive.life[drive])*10+(g.hp||0))*(1+(g.hpPercent||0))*(1+training.profile.hpPercent)),
   speed:(combatBase.chassis.speed[chassis]*combatBase.drive.speed[drive]+(g.speed||0))*(passive==='evasion-matrix'?1.06:1),
   damage:Math.round((((equippedWeaponDamage===null?combatBase.weapon.damage[weapon]:equippedWeaponDamage)*10)+(g.damage||0))*(1+primary*.01)*(1+(g.damagePercent||0))*(passive==='assault-calibration'?1.08:1)),
   rate:combatBase.weapon.rate[weapon]*(head===2?.9:1)/(1+(g.attackSpeed||0)),bullet:combatBase.weapon.projectile[weapon]*(head===1?1.12:1),armor,
   critDamage:combatBase.core.criticalDamage+(g.critDamage||0),crit:Math.min(.75,combatBase.core.criticalChance+attributes.dexterity*combatBase.core.criticalPerDexterity+(g.crit||0)+training.profile.critBonus),dodge:Math.min(.5,attributes.dexterity*combatBase.core.dodgePerDexterity+(g.dodge||0)+(passive==='evasion-matrix'?.06:0)),
   regen:combatBase.core.energyRegen+attributes.willpower*combatBase.core.energyRegenPerWillpower+(g.regen||0),heal:1+attributes.willpower*combatBase.core.healingPerWillpower+(g.heal||0)+(training.profile.healBonus||0),overpower:1+attributes.willpower*combatBase.core.overpowerPerWillpower+(g.overpower||0),energyCost:combatBase.weapon.energyCost[weapon],attributes,
  };
  const profile=weaponProfile(build);if(profile.category==='melee'){result.rate=profile.rate/(1+(g.attackSpeed||0));result.energyCost=profile.cost;result.bullet=0;result.meleeReach=profile.reach;}
  const p=progressionState(build),levelScale=1+(p.level-1)*.004,rebirthScale=1+p.rebirth*.01;
  result.hp=Math.round(result.hp*levelScale*rebirthScale);result.damage=Math.round(result.damage*levelScale*rebirthScale*(1+(training.profile.damageBonus||0)));
  if(itemForSlot(build,'weapon')?.fixedHitDamage===15000)result.damage=15000;
  result.maxEnergy=Math.round(combatBase.core.energy+(g.maxEnergy||0));result.cooldownReduction=Math.min(.5,g.cooldownReduction||0);result.resourceCostReduction=Math.min(.5,g.resourceCostReduction||0);result.resourceGeneration=g.resourceGeneration||0;
  result.energyCost=Math.max(1,result.energyCost*(1-result.resourceCostReduction));result.regen*=1+result.resourceGeneration;result.blockChance=Math.min(.5,g.blockChance||0);result.blockReduction=.35;
  result.lifeOnHit=g.lifeOnHit||0;result.lifeOnKill=g.lifeOnKill||0;result.thorns=g.thorns||0;result.luckyHitBonus=Math.min(1,g.luckyHit||0);result.luckyRepairChance=Math.min(1,.1*(1+result.luckyHitBonus));result.overpowerChance=.03;result.vulnerableMultiplier=1.2+(g.vulnerable||0);
  result.armorReduction=Math.min(.85,result.armor/(result.armor+600+p.level*10));result.resistanceRatings={};result.resistances={};result.damageReductions={};result.toughnessByType={};
  const reduction=Math.min(.75,(g.damageReduction||0)+passiveReduction);
  for(const type of ['physical','fire','cold','lightning','poison','shadow']){const rating=(g[type+'Resistance']||0)+attributes.intelligence*combatBase.core.resistancePerIntelligence+(g.resist||0)*1000,resist=Math.min(.7,rating/(rating+500+p.level*5));result.resistanceRatings[type]=rating;result.resistances[type]=resist;result.damageReductions[type]=1-(1-result.armorReduction)*(1-resist)*(1-reduction);result.toughnessByType[type]=Math.round(result.hp/(1-result.damageReductions[type]));}
  result.mitigation=result.damageReductions.physical;result.resist=result.damageReductions.lightning;result.fireResistance=result.resistances.fire;result.toughness=Math.min(...Object.values(result.toughnessByType));return result;
 }
 function baseCombatStats(build){return combatStats({...build,inventoryV2:{version:2,items:[],equipped:{}}});}
 root.IroncladItems={backfillStarterKit,starterKit,starterWeapons,classItemChance,classIds,canEquipClass,classProfiles,classTraining,offhandWeapon,equipOffhand,unequipOffhand,itemLevelMax,itemLevelMultiplier,itemLevelOf,hiddenTraitChance,hiddenWeaponTraits,backpackCapacity,stackDefinitions,stackCount,setStackCount,ensureStackItems,recipes,craftQuote,craftEquipment,vendorStock,vendorPurchase,vendorSellValue,salvageQuote,salvage,materialCap,slots,rarities,weaponKinds,weaponProfile,rarityBaseline,baselineVersion,affixRange,baselineAffix,rebalanceItem,rebalanceBuilds,affixes,combatAffixes,gems,modifierTypes,rules,balance,progression,combatBase,baseCombatStats,combatStats,setSlots,gaCount,gemBP,bpParts,itemBP,equipped,setCount,power,factor,baseValue,affixValue,bonuses,itemForSlot,weaponDamage,voidAbility,makeItem,reference,migrate,pruneStatic,syncModels,equipItem,removeItem,wear,rollAffix,workshopReady,modify};
})(typeof window!=='undefined'?window:globalThis);
