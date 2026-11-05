'use strict';
(function(root){
 const I=root.IroncladItems;
 const defs=I.hiddenWeaponTraits;
 // Fixed effects. DoT values are total damage split across three one-second
 // combat ticks, as IRONCLAD currently uses real-time instead of turns.
 function description(trait){
  if(!trait)return '';
  const pct=Math.round(trait.chance*100);
  if(trait.kind==='dot')return pct+'% on hit: '+trait.damage+' '+trait.damageType+' damage over '+trait.ticks+' ticks';
  if(trait.kind==='slow')return pct+'% on hit: -'+Math.round(trait.slow*100)+'% movement for '+trait.duration+'s';
  if(trait.kind==='armor-break')return pct+'% on hit: +'+Math.round(trait.bonus*100)+'% damage taken for '+trait.duration+'s';
  if(trait.kind==='siphon')return pct+'% on hit: restore '+trait.heal+' Life';
  if(trait.kind==='drain')return pct+'% on hit: drain '+trait.drain+' Energy and restore up to '+trait.restore+' Energy';
  if(trait.kind==='shock')return pct+'% on hit: drain '+trait.drain+' Energy and interrupt ability recharge by '+trait.delay+'s';
  return '';
 }
 function weaponTrait(fighter){const item=fighter?.b?.inventoryV2?.items?.find(x=>x.id===fighter.b.inventoryV2.equipped?.weapon);return item?.slot==='weapon'?defs[item.hiddenTrait]??null:null;}
 function status(fighter){return fighter.traitStatus??(fighter.traitStatus={effects:[]});}
 function visible(fighter){return status(fighter).effects.map(e=>({name:e.name,remaining:Math.max(0,Math.ceil(e.remaining)),kind:e.kind}));}
 function slowMultiplier(fighter){return status(fighter).effects.some(e=>e.kind==='slow')?Math.max(0.1,1-Math.max(...status(fighter).effects.filter(e=>e.kind==='slow').map(e=>e.slow))):1;}
 function armorBreakMultiplier(fighter){return 1+status(fighter).effects.filter(e=>e.kind==='armor-break').reduce((n,e)=>Math.max(n,e.bonus),0);}
 function applyHit(attacker,target,random=Math.random){
  if(!attacker||!target||target.hp<=0)return null;
  const trait=weaponTrait(attacker);
  if(!trait||random()>=trait.chance)return null;
  const result={name:trait.name,kind:trait.kind,detail:''};
  if(trait.kind==='siphon'){
   const before=attacker.hp;attacker.hp=Math.min(attacker.s.hp,attacker.hp+trait.heal);
   result.detail='+'+Math.round(attacker.hp-before)+' Life';return result;
  }
  if(trait.kind==='drain'||trait.kind==='shock'){
   const drained=Math.min(Math.max(0,target.energy),trait.drain);
   target.energy-=drained;
   if(trait.kind==='drain')attacker.energy=Math.min(attacker.s.maxEnergy||100,attacker.energy+Math.min(drained,trait.restore));
   else target.abilityCool=(target.abilityCool||0)+trait.delay;
   result.detail='-'+Math.round(drained)+' Energy';return result;
  }
  const effects=status(target).effects;
  const existing=effects.find(e=>e.id===trait.id);
  const effect={...trait,remaining:trait.kind==='dot'?trait.ticks*trait.tickSeconds:trait.duration,elapsed:0,ticksApplied:0,source:attacker};
  if(existing)Object.assign(existing,effect);else effects.push(effect);
  result.detail=trait.kind==='dot'?trait.damage+' '+trait.damageType+' pending':trait.kind==='slow'?'SLOWED':'ARMOR BROKEN';
  return result;
 }
 function tick(target,dt,deal){
  if(!target||!Number.isFinite(dt)||dt<=0||target.hp<=0)return [];
  const events=[],active=status(target).effects;
  for(const effect of active){
   effect.remaining-=dt;
   if(effect.kind==='dot'){
    effect.elapsed+=dt;
    while(effect.elapsed>=effect.tickSeconds&&effect.ticksApplied<effect.ticks&&target.hp>0){
     effect.elapsed-=effect.tickSeconds;effect.ticksApplied++;
     const raw=effect.damage/effect.ticks;
     const applied=deal(effect.source,target,raw,effect.damageType);
     events.push({name:effect.name,kind:'dot',detail:'-'+Math.round(applied)+' '+effect.damageType,source:effect.source});
    }
   }
  }
  target.traitStatus.effects=active.filter(e=>e.remaining>0&&(e.kind!=='dot'||e.ticksApplied<e.ticks));
  return events;
 }
 root.IroncladHiddenTraits={description,weaponTrait,status,visible,slowMultiplier,armorBreakMultiplier,applyHit,tick};
})(typeof window!=='undefined'?window:globalThis);
