'use strict';
(function(root){
 const damageTypes=['physical','fire','cold','lightning','poison','shadow'];
 const statuses={
  vulnerable:{name:'Vulnerable',type:'debuff',duration:3,color:'#ffe279',description:'Takes 20% increased damage.'},
  burning:{name:'Burning',type:'damage',duration:4,color:'#ff784f',damageType:'fire',description:'Takes fire damage over time.'},
  chilled:{name:'Chilled',type:'control',duration:3,color:'#8ed8ff',description:'Movement speed reduced by 25%.'},
  shocked:{name:'Shocked',type:'debuff',duration:3,color:'#72d6ff',description:'Damage dealt reduced by 15%.'},
  poisoned:{name:'Poisoned',type:'damage',duration:5,color:'#8ee36b',damageType:'poison',description:'Takes poison damage over time.'},
  corrupted:{name:'Corrupted',type:'debuff',duration:4,color:'#d58cff',description:'Healing received reduced by 35%.'},
  staggered:{name:'Staggered',type:'control',duration:1.25,color:'#ffb06b',description:'Unable to move briefly.'}
 };
 const skills={
  'shock-burst':{name:'Shock Burst',cooldown:12,damageType:'lightning',description:'Lightning strike that applies Shocked and Vulnerable.'},
  'repair-pulse':{name:'Repair Pulse',cooldown:12,description:'Restores life and purges one harmful status.'},
  'phase-drive':{name:'Phase Drive',cooldown:10,description:'Purges control effects and boosts speed and dodge for four seconds.'}
 };
 const missions={
  regular:{id:'patrol-sweep',name:'Patrol Sweep',tier:'regular',target:3,description:'Defeat 3 Regular enemies.'},
  elite:{id:'elite-interdiction',name:'Elite Interdiction',tier:'elite',target:2,description:'Defeat 2 Elite enemies.'},
  enhanced:{id:'volatile-hunt',name:'Volatile Hunt',tier:'enhanced',target:2,description:'Defeat 2 Enhanced enemies.'},
  boss:{id:'commander-bounty',name:'Commander Bounty',tier:'boss',target:1,description:'Defeat a Boss.'},
  uber:{id:'uber-directive',name:'Uber Directive',tier:'uber',target:1,description:'Defeat an Uber Boss.'},
  world:{id:'world-defense',name:'World Defense',tier:'world',target:1,description:'Defeat a World Boss.'}
 };
 const bosses={
  boss:{name:'FORGE WARDEN',damageType:'fire',status:'burning',description:'An industrial commander whose shockwave ignites exposed targets.'},
  uber:{name:'NULL REAPER',damageType:'shadow',status:'corrupted',description:'An apex hunter whose twin novas corrupt repair systems.'},
  world:{name:'STORM COLOSSUS',damageType:'lightning',status:'shocked',description:'A colossal war machine whose arena-wide surge suppresses outgoing damage.'}
 };
 const dropTables={
  regular:{scrap:1,slots:['head','chassis','shoulders','arms','hands','legs','drive','reactor','module','weapon']},
  elite:{scrap:2,slots:['chassis','shoulders','legs','drive','head','arms','hands','reactor','module','weapon','weapon']},
  enhanced:{scrap:4,slots:['head','reactor','module','weapon','weapon','chassis','shoulders','arms','hands','legs','drive']},
  boss:{scrap:8,slots:['weapon','weapon','reactor','module','chassis','head','shoulders','arms','hands','legs','drive']},
  uber:{scrap:15,slots:['weapon','weapon','reactor','reactor','module','chassis','head','shoulders','arms','hands','legs','drive']},
  world:{scrap:25,slots:['weapon','weapon','reactor','reactor','module','module','chassis','head','shoulders','arms','hands','legs','drive']}
 };
 function state(fighter){return fighter.statuses||(fighter.statuses={});}
 function applyStatus(fighter,id,options={}){const def=statuses[id];if(!def||!fighter||fighter.hp<=0)return null;const active=state(fighter),duration=Math.max(.1,Math.min(30,Number(options.duration)||def.duration)),potency=Math.max(0,Math.min(1000000,Number(options.potency)||0));active[id]={id,remaining:Math.max(active[id]?.remaining||0,duration),potency:Math.max(active[id]?.potency||0,potency),source:options.source??null};return active[id];}
 function removeStatus(fighter,id){if(fighter?.statuses)delete fighter.statuses[id];}
 function purge(fighter,types=['damage','debuff','control'],limit=Infinity){let removed=0;for(const id of Object.keys(state(fighter)))if(removed<limit&&types.includes(statuses[id]?.type)){delete fighter.statuses[id];removed++;}return removed;}
 function has(fighter,id){return (fighter?.statuses?.[id]?.remaining||0)>0;}
 function damageTakenMultiplier(fighter){return has(fighter,'vulnerable')?1.2:1;}
 function damageDealtMultiplier(fighter){return has(fighter,'shocked')?.85:1;}
 function speedMultiplier(fighter){if(has(fighter,'staggered'))return 0;return has(fighter,'chilled')?.75:1;}
 function healingMultiplier(fighter){return has(fighter,'corrupted')?.65:1;}
 function tick(fighter,dt,report){const events=[];if(!fighter?.statuses||fighter.hp<=0)return events;for(const [id,active] of Object.entries(fighter.statuses)){const def=statuses[id];if(!def){delete fighter.statuses[id];continue;}const step=Math.min(dt,active.remaining);if(def.type==='damage'&&active.potency>0&&step>0){const damage=Math.min(fighter.hp,active.potency*step);fighter.hp-=damage;if(report){report.damage=(report.damage||0)+damage;report.statusDamage=(report.statusDamage||0)+damage;report[def.damageType]=(report[def.damageType]||0)+damage;}events.push({id,damage,type:def.damageType,source:active.source});}active.remaining-=dt;if(active.remaining<=0){delete fighter.statuses[id];events.push({id,expired:true});}}return events;}
 function statusList(fighter){return Object.keys(fighter?.statuses||{}).filter(id=>has(fighter,id)).map(id=>statuses[id]);}
 function applyAttackStatus(attacker,target,status,potency=0,duration){if(!status||!statuses[status])return null;return applyStatus(target,status,{potency,duration,source:attacker?.playerIndex??null});}
 function missionState(build){build.pve??={missions:{},completed:{}};build.pve.missions??={};build.pve.completed??={};return build.pve;}
 function missionProgress(build,tier){const mission=missions[tier]||missions.regular,pve=missionState(build);return{...mission,progress:Math.max(0,Math.min(mission.target,Number(pve.missions[mission.id])||0)),completions:Math.max(0,Number(pve.completed[mission.id])||0)};}
 function recordMissionWin(build,tier){const mission=missions[tier]||missions.regular,pve=missionState(build),next=(Number(pve.missions[mission.id])||0)+1,completed=next>=mission.target;pve.missions[mission.id]=completed?0:next;if(completed)pve.completed[mission.id]=(Number(pve.completed[mission.id])||0)+1;return{...mission,progress:pve.missions[mission.id],completions:pve.completed[mission.id]||0,completed,rewardMultiplier:completed?1.25:1};}
 function dropPlan(tier,random=Math.random){const table=dropTables[tier]||dropTables.regular,index=Math.min(table.slots.length-1,Math.floor(Math.max(0,Math.min(.999999999,random()))*table.slots.length));return{tier:dropTables[tier]?tier:'regular',slot:table.slots[index],scrap:table.scrap};}
 root.IroncladPVE={damageTypes,statuses,skills,missions,bosses,dropTables,state,has,applyStatus,applyAttackStatus,removeStatus,purge,tick,statusList,damageTakenMultiplier,damageDealtMultiplier,speedMultiplier,healingMultiplier,missionState,missionProgress,recordMissionWin,dropPlan};
})(typeof window!=='undefined'?window:globalThis);
