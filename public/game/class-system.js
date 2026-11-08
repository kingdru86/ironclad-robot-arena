'use strict';
(function(root){
 const classes={
  juggernaut:{name:'Juggernaut',primary:'strength',role:'Defense',passive:'reactive-armor',skill:'shock-burst',description:'A plated front-line class that turns Strength into weapon damage and armor.'},
  ravager:{name:'Ravager',primary:'strength',role:'Assault',passive:'assault-calibration',skill:'phase-drive',description:'An aggressive Strength class built for direct pressure and heavy weapon output.'},
  arcanist:{name:'Arcanist',primary:'intelligence',role:'Energy',passive:'assault-calibration',skill:'shock-burst',description:'An energy specialist that turns Intelligence into weapon damage and elemental resistance.'},
  warden:{name:'Warden',primary:'willpower',role:'Sustain',passive:'reactive-armor',skill:'repair-pulse',description:'A durable support class that turns Willpower into weapon damage, recovery and Overpower.'},
  stalker:{name:'Stalker',primary:'dexterity',role:'Mobility',passive:'evasion-matrix',skill:'phase-drive',description:'A mobile precision class that turns Dexterity into weapon damage, critical chance and dodge.'}
 };
 const legacy={strength:'juggernaut',intelligence:'arcanist',willpower:'warden',dexterity:'stalker'};
 function resolve(build){const id=classes[build?.classId]?build.classId:legacy[build?.archetype]||'juggernaut';return{id,...classes[id]};}
 function normalize(build){const selected=resolve(build);build.classId=selected.id;build.archetype=selected.primary;return selected;}
 function startingCombat(classId){const selected=classes[classId]||classes.juggernaut;return{passive:selected.passive,skill:selected.skill,consumables:{repairKits:3,energyCells:3}};}
 root.IroncladClasses={classes,legacy,resolve,normalize,startingCombat};
})(typeof window!=='undefined'?window:globalThis);
