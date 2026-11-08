import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const context={globalThis:null};context.globalThis=context;vm.createContext(context);
vm.runInContext(await readFile('public/game/pve-system.js','utf8'),context);
const P=context.IroncladPVE;
assert.deepEqual(Object.keys(P.statuses),['vulnerable','burning','chilled','shocked','poisoned','corrupted','staggered']);
const fighter={hp:100,statuses:{}};P.applyStatus(fighter,'burning',{duration:2,potency:10,source:1});const report={damage:0,statusDamage:0,fire:0};P.tick(fighter,.5,report);assert.equal(fighter.hp,95);assert.equal(report.statusDamage,5);assert.equal(report.fire,5);
P.applyStatus(fighter,'vulnerable');assert.equal(P.damageTakenMultiplier(fighter),1.2);
P.applyStatus(fighter,'shocked');assert.equal(P.damageDealtMultiplier(fighter),.85);
P.applyStatus(fighter,'chilled');assert.equal(P.speedMultiplier(fighter),.75);
P.applyStatus(fighter,'corrupted');assert.equal(P.healingMultiplier(fighter),.65);
assert.equal(P.purge(fighter,['control']),1);assert.equal(P.speedMultiplier(fighter),1);
const build={};let result=P.recordMissionWin(build,'regular');assert.equal(result.progress,1);result=P.recordMissionWin(build,'regular');assert.equal(result.progress,2);result=P.recordMissionWin(build,'regular');assert.equal(result.completed,true);assert.equal(result.rewardMultiplier,1.25);assert.equal(P.missionProgress(build,'regular').completions,1);
for(const tier of Object.keys(P.dropTables)){const plan=P.dropPlan(tier,()=>.5);assert.equal(plan.tier,tier);assert.ok(plan.scrap>0);assert.ok(plan.slot);}
assert.equal(P.bosses.boss.name,'FORGE WARDEN');assert.equal(P.bosses.uber.status,'corrupted');assert.equal(P.bosses.world.damageType,'lightning');
console.log('PASS: PvE statuses, damage-over-time, missions, named bosses, and drop tables.');
