'use strict';
(function(root){
 const classes={
  juggernaut:{name:'Juggernaut',primary:'strength',role:'Defense',passive:'reactive-armor',skill:'shock-burst',description:'A plated front-line class that turns Strength into weapon damage and armor.'},
  ravager:{name:'Ravager',primary:'strength',role:'Assault',passive:'assault-calibration',skill:'phase-drive',description:'An aggressive Strength class built for direct pressure and heavy weapon output.'},
  arcanist:{name:'Arcanist',primary:'intelligence',role:'Energy',passive:'assault-calibration',skill:'shock-burst',description:'An energy specialist that turns Intelligence into weapon damage and elemental resistance.'},
  warden:{name:'Warden',primary:'willpower',role:'Sustain',passive:'reactive-armor',skill:'repair-pulse',description:'A durable support class that turns Willpower into weapon damage, recovery and Overpower.'},
  stalker:{name:'Stalker',primary:'dexterity',role:'Mobility',passive:'evasion-matrix',skill:'phase-drive',description:'A mobile precision class that turns Dexterity into weapon damage, critical chance and dodge.'},
  strength:{name:'Juggernaut',primary:'strength',role:'Defense',passive:'reactive-armor',skill:'shock-burst'},
  trojan:{name:'Ravager',primary:'strength',archetype:'trojan',role:'Dual wield',passive:'assault-calibration',skill:'phase-drive'},
  dexterity:{name:'Railgunner',primary:'dexterity',role:'Precision',passive:'evasion-matrix',skill:'phase-drive'},
  assassin:{name:'Phantom',primary:'dexterity',archetype:'assassin',role:'Burst',passive:'evasion-matrix',skill:'phase-drive'},
  ninja:{name:'Specter',primary:'dexterity',archetype:'ninja',role:'Control',passive:'evasion-matrix',skill:'phase-drive'},
  monk:{name:'Lifeforge',primary:'willpower',archetype:'monk',role:'Recovery',passive:'reactive-armor',skill:'repair-pulse'},
  pirate:{name:'Bombardier',primary:'strength',archetype:'pirate',role:'Firepower',passive:'assault-calibration',skill:'shock-burst'},
  dragon_warrior:{name:'Drakon',primary:'strength',archetype:'dragon_warrior',role:'Melee',passive:'assault-calibration',skill:'shock-burst'},
  windwalker:{name:'Zephyr',primary:'dexterity',archetype:'windwalker',role:'Mobility',passive:'evasion-matrix',skill:'phase-drive'},
  willpower:{name:'Aegis',primary:'willpower',role:'Protection',passive:'reactive-armor',skill:'repair-pulse'},
  intelligence:{name:'Pyrocore',primary:'intelligence',role:'Energy',passive:'assault-calibration',skill:'shock-burst'},
  thunderstriker:{name:'Voltstriker',primary:'intelligence',archetype:'thunderstriker',role:'Disruption',passive:'assault-calibration',skill:'shock-burst'}
 };
 const legacy={strength:'strength',trojan:'trojan',dexterity:'dexterity',assassin:'assassin',ninja:'ninja',monk:'monk',pirate:'pirate',dragon_warrior:'dragon_warrior',windwalker:'windwalker',willpower:'willpower',intelligence:'intelligence',thunderstriker:'thunderstriker'};
 function resolve(build){const id=classes[build?.classId]?build.classId:legacy[build?.archetype]||'juggernaut';return{id,...classes[id]};}
 function normalize(build){const selected=resolve(build);build.classId=selected.id;build.archetype=selected.archetype||selected.primary;return selected;}
 function startingCombat(classId){const selected=classes[classId]||classes.juggernaut;return{passive:selected.passive,skill:selected.skill,consumables:{repairKits:3,energyCells:3}};}
 root.IroncladClasses={classes,legacy,resolve,normalize,startingCombat};
})(typeof window!=='undefined'?window:globalThis);
