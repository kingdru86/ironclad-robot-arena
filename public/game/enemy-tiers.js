'use strict';
(function(root){
  // Arena encounter tuning. These values do not set equipment stat or drop ranges.
  const tiers={
    regular:{label:'Regular',life:1,damage:1,speed:1,shield:0,nova:0,radius:0,windup:0,description:'Standard patrol robot. Uses its weapon and core ability.'},
    elite:{label:'Elite',life:1.45,damage:1.12,speed:1.05,shield:.18,nova:0,radius:0,windup:0,description:'Armored veteran. Recharges a visible barrier during the fight.'},
    enhanced:{label:'Enhanced',life:1.65,damage:1.18,speed:1.1,shield:0,nova:14,radius:125,windup:1.4,damageType:'lightning',status:'shocked',description:'Volatile hunter. Telegraphs a close-range energy nova that applies Shocked.'},
    boss:{label:'Boss',life:2.5,damage:1.25,speed:1.05,shield:.12,nova:12,radius:165,windup:1.5,damageType:'fire',status:'burning',boss:'boss',description:'Forge Warden: barrier commander with ignition shockwaves and three health phases.'},
    uber:{label:'Uber Boss',life:3.7,damage:1.38,speed:1.12,shield:.16,nova:9,radius:195,windup:1.2,damageType:'shadow',status:'corrupted',boss:'uber',description:'Null Reaper: fast commander whose twin novas corrupt repair systems.'},
    world:{label:'World Boss',life:5.2,damage:1.48,speed:.95,shield:.22,nova:8,radius:235,windup:1.5,damageType:'lightning',status:'shocked',boss:'world',description:'Storm Colossus: colossal three-phase encounter with arena-wide suppressive surges.'}
  };
  function phase(tier,ratio){return ['boss','uber','world'].includes(tier)?ratio<=1/3?3:ratio<=2/3?2:1:1;}
  function apply(fighter,tier){const cfg=tiers[tier]||tiers.regular;fighter.s={...fighter.s,hp:Math.round(fighter.s.hp*cfg.life),damage:Math.round(fighter.s.damage*cfg.damage),speed:fighter.s.speed*cfg.speed};fighter.hp=fighter.s.hp;fighter.enemyTier=tier;fighter.shield=cfg.shield*fighter.s.hp;fighter.novaClock=cfg.nova;fighter.novaWarning=0;fighter.novaBursts=0;fighter.phase=1;return fighter;}
  root.IroncladEnemyTiers={tiers,phase,apply};
})(typeof window!=='undefined'?window:globalThis);
