import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
await import('../public/game/items-engine.js');
const I=globalThis.IroncladItems,P=I.progression;
assert.equal(P.xpRequired(1),300);assert.equal(P.xpRequired(69),3972769);assert.equal(P.xpRequired(70),Math.round(P.xpRequired(69)*1.06));assert.equal(P.xpRequired(140),0);assert.equal(P.rules.levelCap,140);assert.equal(P.rules.rebirthCap,5);
for(let level=1;level<139;level++)assert.ok(P.xpRequired(level+1)>P.xpRequired(level));
const build={progression:{level:1,rebirth:0,attributeBudget:0},inventoryV2:{items:[I.reference()],equipped:{chassis:'voidreign-reference'},silver:4321,stash:[I.reference('vault')]},attributes:{strength:10},name:'Atlas'};
assert.deepEqual(I.combatBase.attributes,{strength:10,intelligence:10,willpower:10,dexterity:10});
const starter=(chassis,head,weapon,drive)=>({chassis,head,weapon,drive,archetype:'strength',attributes:{...I.combatBase.attributes},progression:{level:1,rebirth:0},combat:{passive:'assault-calibration'}});
const vanguard=I.baseCombatStats(starter(0,0,0,0));assert.equal(vanguard.hp,1400);assert.equal(vanguard.speed,185);assert.equal(vanguard.damage,154);assert.equal(vanguard.rate,.22);assert.equal(vanguard.armor,140);assert.equal(vanguard.maxEnergy,100);assert.equal(vanguard.regen,22);assert.equal(vanguard.crit,.07);assert.equal(vanguard.dodge,.015);
const wraith=I.baseCombatStats(starter(1,1,1,1));assert.equal(wraith.hp,850);assert.equal(wraith.speed,276);assert.equal(wraith.damage,380);assert.equal(wraith.bullet,817.6);assert.equal(wraith.energyCost,22);
const bastion=I.baseCombatStats(starter(2,2,2,2));assert.equal(bastion.hp,2050);assert.equal(bastion.speed,123.25);assert.equal(bastion.damage,107);assert.ok(Math.abs(bastion.rate-.594)<1e-12);assert.equal(bastion.energyCost,24);
assert.equal(P.addExperience(build,300+2250+25),2);assert.equal(build.progression.level,3);assert.equal(build.progression.xp,25);assert.equal(build.progression.attributeBudget,2);
assert.throws(()=>P.addExperience(build,-1),/Invalid/);assert.throws(()=>P.rebirth(build,'new'),/140/);
build.progression.level=139;build.progression.xp=P.xpRequired(139)-1;assert.equal(P.addExperience(build,100),1);assert.equal(build.progression.xp,0);assert.equal(build.progression.level,140);assert.equal(build.progression.attributeBudget,3);
const gear=JSON.stringify(build.inventoryV2),lifetime=build.progression.lifetimeXp;
for(let rebirth=1;rebirth<=5;rebirth++){
 build.progression.level=140;P.rebirth(build,'cycle-'+rebirth);
 assert.equal(build.progression.level,15);assert.equal(build.progression.attributeBudget,3);assert.equal(build.progression.rebirth,rebirth);assert.equal(build.progression.xp,0);assert.equal(build.progression.lifetimeXp,lifetime);assert.equal(build.progression.cycle,'cycle-'+rebirth);
 assert.equal(JSON.stringify(build.inventoryV2),gear);assert.equal(I.power(build).rebirth,rebirth*5);
}
// The first rebirth retains points; leveling again after rebirth grants new points.
const fresh={progression:{level:15,rebirth:1,attributeBudget:69},attributes:{strength:10,intelligence:10,willpower:10,dexterity:10}};
assert.equal(P.addExperience(fresh,P.xpRequired(15)),1);
assert.equal(fresh.progression.attributeBudget,70);
assert.equal(P.addExperience(fresh,0),0);
assert.equal(fresh.progression.attributeBudget,70);
build.progression.level=140;const max=JSON.stringify(build);assert.throws(()=>P.rebirth(build,'6'),/5 rebirths/);assert.equal(JSON.stringify(build),max);
const summary={mode:'npc',winner:0,pilot:0,difficulty:'rookie',progressionSnapshot:{level:1,rebirth:0,cycle:'first'}};
assert.equal(P.matchRewards(summary).xp,60);assert.equal(P.matchRewards(summary).credits,38);
assert.throws(()=>P.matchRewards({...summary,winner:1}),/Win/);assert.throws(()=>P.matchRewards({...summary,mode:'training'}),/Win/);
assert.equal(P.matchRewards({...summary,progressionSnapshot:{level:70}}).xp>0,true);
assert.equal(P.matchRewards({...summary,progressionSnapshot:{level:140}}).xp,0,'Legacy max-level match snapshots remain claimable');
for(const [tier,rules] of Object.entries(P.rewardTiers)){
 assert.ok(Math.abs(rules.rarity.reduce((a,b)=>a+b,0)-100)<1e-9);
 assert.equal(P.rollRarity(tier,()=>.99999),4);
 assert.ok(P.matchRewards({...summary,mode:'hunt',enemyTier:tier}).credits>=38);
}
const context={Items:I,combatFor:()=>({passive:'none'}),Math};vm.createContext(context);vm.runInContext(await readFile('public/game/combat-balance.js','utf8'),context);
const gameSource=await readFile('public/game/game.js','utf8'),copySource=await readFile('public/game/expanded-features.js','utf8'),homeSource=await readFile('app/page.tsx','utf8'),newspaperSource=await readFile('lib/newspaper.ts','utf8');
assert.match(gameSource,/bpLevel'\)\.max=Items\.progression\.rules\.levelCap/);
assert.match(copySource,/level up to 140/);assert.match(copySource,/up to 5 rebirths/);
assert.doesNotMatch(homeSource,/six-month competitive ranking/);assert.match(homeSource,/durationMonths \?\? 8/);assert.match(homeSource,/durationMonths \?\? 5/);assert.match(homeSource,/ARCHIVES AVAILABLE/);
assert.match(newspaperSource,/Season runs for eight months/);assert.match(newspaperSource,/Blitz runs for five months/);assert.doesNotMatch(newspaperSource,/six months|three months/);
const base=()=>({hp:1000,damage:100,armor:300,attributes:{intelligence:25},energyCost:8,regen:20,crit:.1,dodge:.05});
const scaled=(level,rebirth)=>context.applyCombatBalance({progression:{level,rebirth}},base(),{});
assert.ok(scaled(140,0).hp>scaled(15,0).hp);assert.ok(Math.abs(scaled(15,3).hp-scaled(15,0).hp*1.03)<=1);assert.ok(Math.abs(scaled(15,3).damage-scaled(15,0).damage*1.03)<=1);
assert.ok(scaled(70,0).toughness>scaled(70,0).hp);
const original=scaled(70,0),resisted=context.applyCombatBalance({progression:{level:140}},base(),{lightningResistance:200});assert.ok(context.damageReduction(resisted,'lightning')>context.damageReduction(original,'lightning'));
console.log('PASS: level 140 XP curve, overflow, all 5 rebirths, legacy reward snapshots, reset/preservation, caps, reward tiers and real combat scaling.');
