'use strict';
(function(root){
 const I=root.IroncladItems;
 const traits=I.hiddenWeaponTraits;
 const enemyTiers={
  regular:{hp:1,damage:1},elite:{hp:1.35,damage:1.12},enhanced:{hp:1.6,damage:1.2},
  boss:{hp:2.2,damage:1.28},uber:{hp:3.2,damage:1.4},world:{hp:4.5,damage:1.5}
 };
 const classTechniques={
  juggernaut:{name:'Bulwark Protocol',cost:25},ravager:{name:'Overdrive Assault',cost:30},arcanist:{name:'Thermal Burst',cost:30},warden:{name:'Restoration Field',cost:25},stalker:{name:'Precision Volley',cost:25},
  strength:{name:'Bulwark Protocol',cost:25},trojan:{name:'Twin Cyclone',cost:30},dexterity:{name:'Precision Volley',cost:25},
  assassin:{name:'Shadow Execution',cost:30},ninja:{name:'Toxic Blade Protocol',cost:25},monk:{name:'Restorative Palm',cost:25},
  pirate:{name:'Cannon Barrage',cost:30},dragon_warrior:{name:'Dragon Chain',cost:30},windwalker:{name:'Gale Dance',cost:20},
  willpower:{name:'Healing Current',cost:25},intelligence:{name:'Thermal Burst',cost:30},thunderstriker:{name:'Arc Surge',cost:30}
 };
 const bound=(value,min,max)=>Math.max(min,Math.min(max,value));
 const rnd=(random)=>bound(random(),0,0.999999999);
 function fighter(build,enemyTier=null){
  const s=I.combatStats(build);
  if(!s)throw Error('Equipment must be initialized before combat.');
  const tier=enemyTiers[enemyTier]||enemyTiers.regular;
  const hp=Math.max(1,Math.round(s.hp*(enemyTier?tier.hp:1)));
  const energy=Math.max(1,s.maxEnergy||100);
  const equipped=I.itemForSlot(build,'weapon'),offhand=I.offhandWeapon(build);
  const classId=build.classId||build.archetype||'strength';
  const mainBase=Math.max(1,equipped?.baseValue||1),offhandPower=offhand?Math.min(.75,Math.max(.3,.55*(offhand.baseValue||1)/mainBase)):0;
  const hidden=equipped?.slot==='weapon'&&equipped.origin==='found'&&traits[equipped.hiddenTrait]?equipped.hiddenTrait:null;
  return {name:build.name,level:build.progression?.level||1,bp:I.power(build).total,
   hp,maxHp:hp,energy,maxEnergy:energy,damage:Math.max(1,Math.round(s.damage*(enemyTier?tier.damage:1))),
   critical:bound(s.crit||0,0,.75),critDamage:s.critDamage||1.5,dodge:bound(s.dodge||0,0,.5),
   block:bound(s.blockChance||0,0,.5),armor:bound(s.armorReduction||0,0,.85),
   resistances:s.resistances||{},damageReduction:s.damageReductions||{},
   weapon:equipped?.name||'Standard Weapon',hiddenTrait:hidden,classId,className:(globalThis.IroncladClasses?.resolve(build)?.name||(I.classProfiles[build.archetype]||I.classProfiles.strength).name),classTechnique:classTechniques[classId]||null,offhand:offhand?{name:offhand.name,power:offhandPower,hiddenTrait:offhand.origin==='found'&&traits[offhand.hiddenTrait]?offhand.hiddenTrait:null}:null,
   shield:0,statuses:[],guard:0,phase:0,ability:'shock-burst',supplies:{repair:3,energy:3}};
 }
 function create(build,options={},random=Math.random){
  if(!['regular','elite','enhanced','boss','uber','world'].includes(options.tier||'regular'))throw Error('Unknown enemy tier.');
  const tier=options.tier||'regular',difficulty=['rookie','veteran','elite'].includes(options.difficulty)?options.difficulty:'veteran';
  const enemyBuild=structuredClone(options.opponentBuild||build);
  // Mirror the equipped item tier. Clearing inventory silently gave the enemy
  // legacy fallback weapon damage, far above a starter's actual item damage.
  if(!options.opponentBuild)enemyBuild.name=({'regular':'Rook Sentinel','elite':'Voss Enforcer','enhanced':'Nyx Reaver','boss':'Commander Ash','uber':'Guardian Vega','world':'Destroyer Hex'})[tier];
  if(!options.opponentBuild)enemyBuild.weapon=({'regular':0,'elite':1,'enhanced':2,'boss':1,'uber':1,'world':1})[tier];
  if(!options.opponentBuild)enemyBuild.archetype='strength';
  if(!options.opponentBuild)enemyBuild.attributes={strength:12,intelligence:12,willpower:12,dexterity:12};
  const p=fighter(build),e=fighter(enemyBuild,options.opponentBuild?null:tier);
  const difficultyFactor={rookie:.85,veteran:1,elite:1.18}[difficulty];
  e.damage=Math.max(1,Math.round(e.damage*(options.opponentBuild?1:difficultyFactor)));
  p.supplies={repair:bound(Math.trunc(build.combat?.consumables?.repairKits??3),0,99),energy:bound(Math.trunc(build.combat?.consumables?.energyCells??3),0,99)};
  p.ability=build.combat?.skill||'shock-burst';
  return {version:1,damageScaleVersion:2,turn:1,status:'active',mode:'pve',tier,difficulty,pilot:options.pilot??0,
   player:p,enemy:e,log:[{turn:0,type:'system',text:'Battle initiated: '+p.name+' vs '+e.name+'.'},
    {turn:1,type:'system',text:'Your turn — choose Attack, Skills, Items, or Run.'}],outcome:null};
 }
 function event(state,type,text){state.log.push({turn:state.turn,type,text});state.log=state.log.slice(-90);}
 function hit(state,attacker,target,random,source='Attack',power=1,element='physical',traitOverride=null){
  if(rnd(random)<target.dodge+(target.phase>0?.15:0)){event(state,'dodge',target.name+' dodges '+source+'.');return false;}
  const critical=rnd(random)<attacker.critical,mitigation=bound(target.damageReduction[element]??target.armor,0,.9);
  const exposed=target.statuses.filter(s=>s.kind==='armor-break').reduce((max,s)=>Math.max(max,s.bonus),0);
  let damage=Math.max(1,Math.round(attacker.damage*power*(critical?attacker.critDamage:1)*(1-mitigation)*(1+exposed)));
  if(target.guard>0)damage=Math.max(1,Math.round(damage*.6));
  if(target.shield>0){const absorbed=Math.min(target.shield,damage);target.shield-=absorbed;damage-=absorbed;}
  target.hp=Math.max(0,target.hp-damage);
  event(state,critical?'critical':'attack',attacker.name+' uses '+source+(critical?' — CRITICAL!':'')+' '+target.name+' takes '+damage+' damage.');
  if(damage>0&&target.hp>0)trigger(state,attacker,target,random,traitOverride);
  return true;
 }
 function trigger(state,attacker,target,random,traitOverride){
  const trait=traits[traitOverride||attacker.hiddenTrait];
  if(!trait||rnd(random)>=trait.chance)return;
  event(state,'trait',attacker.name+' activates '+trait.name+'!');
  if(trait.kind==='siphon'){const heal=Math.min(trait.heal,attacker.maxHp-attacker.hp);attacker.hp+=heal;event(state,'heal',attacker.name+' siphons '+heal+' Life.');return;}
  if(trait.kind==='drain'||trait.kind==='shock'){
   const amount=Math.min(trait.drain,target.energy);target.energy-=amount;
   if(trait.kind==='drain')attacker.energy=Math.min(attacker.maxEnergy,attacker.energy+Math.min(trait.restore,amount));
   else target.shockTurns=1;
   event(state,'trait',target.name+' loses '+amount+' Energy'+(trait.kind==='shock'?' and is disrupted.':'.'));return;
  }
  const duration=trait.kind==='dot'?trait.ticks:Math.ceil(trait.duration);
  target.statuses=target.statuses.filter(s=>s.id!==(traitOverride||attacker.hiddenTrait));
  target.statuses.push({id:traitOverride||attacker.hiddenTrait,name:trait.name,kind:trait.kind,remaining:duration,
   tickDamage:trait.kind==='dot'?trait.damage/trait.ticks:0,damageType:trait.damageType||'',
   slow:trait.slow||0,bonus:trait.bonus||0});
  event(state,'trait',target.name+' is affected by '+trait.name+' ('+duration+' turns).');
 }
 function tick(state,who){
  const remaining=[];
  for(const s of who.statuses){
   if(s.kind==='dot'){
    const amount=Math.min(who.hp,Math.max(0,Math.round(s.tickDamage)));
    who.hp-=amount;
    event(state,'status',who.name+' suffers '+amount+' '+s.damageType+' damage from '+s.name+'.');
   }
   s.remaining--;
   if(s.remaining>0&&who.hp>0)remaining.push(s);
  }
  who.statuses=remaining;
  who.guard=0;if(who.phase>0)who.phase--;
 }
 function finish(state){
  if(state.player.hp<=0||state.enemy.hp<=0){
   state.status='finished';state.outcome=state.enemy.hp<=0&&state.player.hp>0?'victory':state.player.hp<=0&&state.enemy.hp>0?'defeat':'draw';
   event(state,'system',state.outcome==='victory'?'VICTORY — enemy defeated.':state.outcome==='defeat'?'DEFEAT — robot disabled.':'DRAW.');
   return true;
  }return false;
 }
 function applyClassTechnique(state,attacker,target,random){
  const id=attacker.classId,tech=classTechniques[id];
  if(!tech)throw Error('Unknown class technique.');
  if(id==='strength'||id==='juggernaut'){attacker.guard=1;attacker.shield+=Math.round(attacker.maxHp*.15);event(state,'skill',attacker.name+' activates '+tech.name+' and raises a defensive shield.');}
  else if(id==='ravager'){attacker.phase=1;hit(state,attacker,target,random,'Overdrive Assault',1.65);}
  else if(id==='arcanist'){hit(state,attacker,target,random,'Thermal Burst',1.5,'fire');}
  else if(id==='warden'){const heal=Math.min(attacker.maxHp-attacker.hp,Math.round(attacker.maxHp*.28));attacker.hp+=heal;attacker.shield+=Math.round(attacker.maxHp*.08);event(state,'heal',attacker.name+' uses Restoration Field for '+heal+' Life and a barrier.');}
  else if(id==='stalker'){attacker.phase=1;hit(state,attacker,target,random,'Precision Volley',1.55);}
  else if(id==='trojan'){hit(state,attacker,target,random,'Twin Cyclone',1.1);if(target.hp>0&&attacker.offhand)hit(state,attacker,target,random,attacker.offhand.name,Math.max(.25,attacker.offhand.power), 'physical',attacker.offhand.hiddenTrait);}
  else if(id==='dexterity'){hit(state,attacker,target,random,'Precision Volley',1.55);}
  else if(id==='assassin'){hit(state,attacker,target,random,'Shadow Execution',target.hp/target.maxHp<=.4?2.25:1.35);}
  else if(id==='ninja'){hit(state,attacker,target,random,'Toxic Blade Protocol',1.18);if(target.hp>0){target.statuses=target.statuses.filter(x=>x.id!=='ninja-toxin');target.statuses.push({id:'ninja-toxin',name:'Toxin Circuit',kind:'dot',remaining:3,tickDamage:30,damageType:'toxic'});event(state,'status',target.name+' is affected by Toxin Circuit.');}}
  else if(id==='monk'){hit(state,attacker,target,random,'Restorative Palm',1.1);const heal=Math.min(attacker.maxHp-attacker.hp,Math.round(attacker.maxHp*.08));attacker.hp+=heal;event(state,'heal',attacker.name+' recovers '+heal+' Life.');}
  else if(id==='pirate'){hit(state,attacker,target,random,'Cannon Barrage',1.75);}
  else if(id==='dragon_warrior'){for(let i=0;i<3&&target.hp>0;i++)hit(state,attacker,target,random,'Dragon Chain '+(i+1),.58);}
  else if(id==='windwalker'){attacker.phase=2;hit(state,attacker,target,random,'Gale Dance',1.12);}
  else if(id==='willpower'){const heal=Math.min(attacker.maxHp-attacker.hp,Math.round(attacker.maxHp*.28));attacker.hp+=heal;attacker.shield+=Math.round(attacker.maxHp*.08);event(state,'heal',attacker.name+' uses Healing Current for '+heal+' Life and a barrier.');}
  else if(id==='intelligence'){hit(state,attacker,target,random,'Thermal Burst',1.5,'fire');}
  else if(id==='thunderstriker'){hit(state,attacker,target,random,'Arc Surge',1.35,'lightning');const drained=Math.min(20,target.energy);target.energy-=drained;event(state,'skill',target.name+' loses '+drained+' Energy.');}
 }
 function act(state,input,random=Math.random){
  if(state.status!=='active')throw Error('Battle has already finished.');
  if(!input||!['attack','skill','item','run'].includes(input.action))throw Error('Invalid battle command.');
  // Continue low-level battles saved before item damage was converted to the
  // combat scale. Preserve current HP, turns and rewards; adjust both sides once.
  if(state.damageScaleVersion!==2){
   if(state.player.damage<=30&&state.enemy.damage<=30){state.player.damage*=10;state.enemy.damage*=10;}
   state.damageScaleVersion=2;
  }
  const p=state.player,e=state.enemy,action=input.action;
  if(action==='run'){
   state.status='finished';state.outcome='escaped';event(state,'system',p.name+' escaped the PvE encounter.');return state;
  }
  if(action==='attack'){const slowed=p.statuses.filter(s=>s.kind==='slow').reduce((max,s)=>Math.max(max,s.slow),0);if(slowed>0&&rnd(random)<slowed)event(state,'status',p.name+' is slowed and misses the attack.');else{hit(state,p,e,random,'Attack');if(p.offhand&&e.hp>0)hit(state,p,e,random,p.offhand.name,p.offhand.power,'physical',p.offhand.hiddenTrait);}}
  if(action==='skill'){
   const skill=input.choice;
   if(!['shock-burst','repair-pulse','phase-drive','guard','class-technique'].includes(skill))throw Error('Unknown combat skill.');
   const cost=skill==='class-technique'?(classTechniques[p.classId]?.cost??25):skill==='shock-burst'?25:skill==='repair-pulse'?20:skill==='phase-drive'?15:0;
   if(p.energy<cost)throw Error('Not enough Energy.');
   p.energy-=cost;
   if(skill==='class-technique')applyClassTechnique(state,p,e,random);
   else if(skill==='shock-burst')hit(state,p,e,random,'Shock Burst',1.35,'lightning');
   else if(skill==='repair-pulse'){const heal=Math.min(p.maxHp-p.hp,Math.round(p.maxHp*.18));p.hp+=heal;event(state,'heal',p.name+' repairs '+heal+' Life.');}
   else if(skill==='phase-drive'){p.phase=2;event(state,'skill',p.name+' activates Phase Drive (evasion for 2 turns).');}
   else {p.guard=1;event(state,'skill',p.name+' braces for the next attack.');}
  }
  if(action==='item'){
   if(!['repair','energy'].includes(input.choice))throw Error('Unknown combat item.');
   if(p.supplies[input.choice]<=0)throw Error('No '+input.choice+' supplies remain.');
   p.supplies[input.choice]--;
   if(input.choice==='repair'){const heal=Math.min(p.maxHp-p.hp,Math.round(p.maxHp*.35));p.hp+=heal;event(state,'item',p.name+' uses Repair Kit and restores '+heal+' Life.');}
   else {const restored=Math.min(p.maxEnergy-p.energy,60);p.energy+=restored;event(state,'item',p.name+' uses Energy Cell and restores '+restored+' Energy.');}
  }
  if(finish(state))return state;
  tick(state,e);if(finish(state))return state;
  // Enemy turns are automatic and entirely resolved inside the trusted action.
  const frozen=e.statuses.filter(s=>s.kind==='slow').reduce((max,s)=>Math.max(max,s.slow),0);
  if(e.shockTurns){e.shockTurns=0;event(state,'trait',e.name+' is disrupted and loses its action.');}
  else if(frozen>0&&rnd(random)<frozen){event(state,'status',e.name+' is slowed by Frost and loses this action.');}
  else if(e.energy>=25&&rnd(random)<.2){e.energy-=25;hit(state,e,p,random,'Core Strike',1.2,'lightning');}
  else hit(state,e,p,random,'Attack');
  if(finish(state))return state;
  tick(state,p);if(finish(state))return state;
  p.energy=Math.min(p.maxEnergy,p.energy+12);e.energy=Math.min(e.maxEnergy,e.energy+12);
  state.turn++;event(state,'system','Turn '+state.turn+' — choose an action.');
  return state;
 }
 root.IroncladTurnCombat={create,act,fighter,enemyTiers,classTechniques};
})(typeof window!=='undefined'?window:globalThis);
