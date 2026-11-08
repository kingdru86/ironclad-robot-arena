'use strict';
// Arena tuning inspired by Diablo-style defensive layers. Values are IRONCLAD's,
// not a claim to reproduce Diablo's unpublished combat implementation.
function applyCombatBalance(build,s,g){
 const p=Items.progression.state(build),levelScale=1+(p.level-1)*.004,rebirthScale=1+p.rebirth*.01;
 s.hp=Math.round(s.hp*levelScale*rebirthScale);s.damage=Math.round(s.damage*levelScale*rebirthScale);
 s.maxEnergy=Math.round(100+(g.maxEnergy||0));s.cooldownReduction=Math.min(.5,g.cooldownReduction||0);
 s.resourceCostReduction=Math.min(.5,g.resourceCostReduction||0);s.resourceGeneration=g.resourceGeneration||0;
 s.energyCost=Math.max(1,s.energyCost*(1-s.resourceCostReduction));
 s.regen*=1+(g.resourceGeneration||0);s.crit=Math.min(.75,s.crit);s.dodge=Math.min(.5,s.dodge);
 s.blockChance=Math.min(.5,g.blockChance||0);s.blockReduction=.35;
 s.lifeOnHit=g.lifeOnHit||0;s.lifeOnKill=g.lifeOnKill||0;s.thorns=g.thorns||0;
 s.luckyHitBonus=Math.min(1,g.luckyHit||0);s.luckyRepairChance=Math.min(1,.1*(1+s.luckyHitBonus));s.overpowerChance=.03;s.vulnerableMultiplier=1.2+(g.vulnerable||0);
 s.armorReduction=Math.min(.85,s.armor/(s.armor+600+p.level*10));
 s.resistanceRatings={};s.resistances={};s.damageReductions={};s.toughnessByType={};
 const reduction=Math.min(.75,(g.damageReduction||0)+(combatFor(build).passive==='reactive-armor'?.05:0));
 for(const type of ['physical','fire','cold','lightning','poison','shadow']){
  const rating=(g[type+'Resistance']||0)+s.attributes.intelligence*4+(g.resist||0)*1000;
  const resist=Math.min(.7,rating/(rating+500+p.level*5));
  s.resistanceRatings[type]=rating;s.resistances[type]=resist;
  s.damageReductions[type]=1-(1-s.armorReduction)*(1-resist)*(1-reduction);
  s.toughnessByType[type]=Math.round(s.hp/(1-s.damageReductions[type]));
 }
 s.mitigation=s.damageReductions.physical;s.resist=s.damageReductions.lightning;s.fireResistance=s.resistances.fire;
 s.toughness=Math.min(...Object.values(s.toughnessByType));return s;
}
function damageReduction(s,type){return s.damageReductions?.[type]??(type==='physical'?s.mitigation:s.resist);}
function applyHitEffects(attacker,victim,damage,report){
 if(damage<=0)return 0;
 const pve=globalThis.IroncladPVE,healing=pve?pve.healingMultiplier(attacker):1;
 const canHeal=attacker.hp>0;
 if(canHeal&&attacker.s.lifeOnHit>0){const before=attacker.hp;attacker.hp=Math.min(attacker.s.hp,attacker.hp+attacker.s.lifeOnHit*attacker.s.heal*healing);if(report)report.healing+=attacker.hp-before;}
 if(canHeal&&victim.hp<=0&&attacker.s.lifeOnKill>0){const before=attacker.hp;attacker.hp=Math.min(attacker.s.hp,attacker.hp+attacker.s.lifeOnKill*attacker.s.heal*healing);if(report)report.healing+=attacker.hp-before;}
 if(pve&&attacker.b?.npcStatus&&damage>0&&Math.random()<.25){pve.applyStatus(victim,attacker.b.npcStatus,{duration:3,potency:['burning','poisoned'].includes(attacker.b.npcStatus)?damage*.06:0,source:attacker.playerIndex});if(report)report.statusesApplied=(report.statusesApplied||0)+1;}
 if(attacker.hp>0&&victim.s.thorns>0){const reflected=Math.min(attacker.hp,victim.s.thorns*(1-damageReduction(attacker.s,'physical')));attacker.hp-=reflected;return reflected;}return 0;
}

function applyLuckyRepair(attacker,damage,report,random=Math.random){
 if(damage<=0||attacker.hp<=0||random()>=attacker.s.luckyRepairChance)return 0;
 const before=attacker.hp;attacker.hp=Math.min(attacker.s.hp,attacker.hp+attacker.s.hp*.015*attacker.s.heal);
 if(report)report.healing+=attacker.hp-before;return attacker.hp-before;
}
