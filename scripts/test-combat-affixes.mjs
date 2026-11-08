import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const els=new Map(),element=()=>({style:{},dataset:{},classList:{toggle(){},add(){},remove(){}},querySelector(){return{value:''}},querySelectorAll(){return[]}});
const context={document:{getElementById(id){if(!els.has(id))els.set(id,element());return els.get(id)},querySelectorAll(){return[]}},localStorage:{getItem(){return null}},window:{addEventListener(){}},requestAnimationFrame(){},structuredClone,Math,console,setTimeout,clearTimeout,Date,AbortSignal,assert};
for(const id of ['arena','preview']){const el=element();el.getContext=()=>({});els.set(id,el);}
vm.createContext(context);vm.runInContext(await readFile('public/game/combat-balance.js','utf8'),context);
for(const name of ['items-engine','equipment-ui','class-system','pve-system','npc-ai','enemy-tiers'])vm.runInContext(await readFile('public/game/'+name+'.js','utf8'),context);
const source=(await readFile('public/game/game.js','utf8')).replace("renderGarage();$('garage').inert=true;loadCloud();requestAnimationFrame(frame);",'').replaceAll('ensureItemDetailUI();','');
vm.runInContext(source,context);

vm.runInContext(`
{
 const base=structuredClone(builds[0]);Items.migrate(base,0,{}, {fresh:true});
 const rows={plating:['armor','Armor'],force:['damage','Attack Damage'],precision:['crit','Critical Strike Chance'],haste:['rate','Attack Interval'],evasion:['dodge','Dodge Chance'],block:['blockChance','Block Chance'],cooldown:['cooldownReduction','Cooldown Reduction'],capacity:['maxEnergy','Maximum Energy'],efficiency:['energyCost','Energy per Attack'],generation:['regen','Energy Regeneration'],recovery:['lifeOnHit','Life on Hit'],scavenging:['lifeOnKill','Life on Kill'],retaliation:['thorns','Thorns'],fortune:['luckyHitBonus','Lucky Hit Bonus'],exposure:['vulnerableMultiplier','Vulnerable Damage Multiplier'],physicalWard:['mitigation','Physical Reduction'],mobility:['speed','Movement Speed'],repairBoost:['heal','Healing Bonus']};
 const make=(type,id=type)=>{const def=Items.affixes[type],item=Items.makeItem({id,slot:def.slots[0],model:0,rarity:2,origin:'found'},()=>.5);item.baseType='legacy';item.baseValue=0;item.affixes=[{type,value:def.max,ga:false,tempered:false}];return item;};
 for(const [type,[field,label]] of Object.entries(rows)){
  const b=structuredClone(base),item=make(type);b.inventoryV2.items.push(item);const before=stats(b),preview=equipmentPreview(b,item.id);Items.equipItem(b,item.id);const after=stats(b);
  assert.notEqual(after[field],before[field],type+' must affect its actual combat stat');
  assert.ok(preview.rows.find(row=>row.label===label).changed,type+' must appear in comparison');
  assert.ok(Items.affixes[type].slots.includes(item.slot));
  renderCharacterStats(b,after);assert.ok($('stats').innerHTML.includes(type==='generation'?'Energy Generation Bonus':type==='force'?'Attack Damage':type==='haste'?'Attack Interval':type==='exposure'?'Vulnerable Damage':Items.affixes[type].name));
 }
 // A weapon's explicit base must still receive flat damage affixes.
 const armed=structuredClone(base),gun=make('force');gun.baseType='damage';gun.baseValue=320;armed.inventoryV2.items.push(gun);Items.equipItem(armed,gun.id);
 const boosted=stats(armed).damage;gun.affixes[0].value=0;assert.ok(boosted>stats(armed).damage);
 // Every slot and rarity rolls five distinct eligible affixes. Samples cover all new types.
 let seed=123456789;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};const seen=new Set();
 for(const slot of Object.keys(Items.slots))for(let rarity=0;rarity<5;rarity++)for(let n=0;n<500;n++){
  const item=Items.makeItem({id:slot+'-'+rarity+'-'+n,slot,model:n%3,rarity,origin:'found'},random);
  assert.equal(item.affixes.length,Items.rarityBaseline[rarity].affixes);assert.equal(new Set(item.affixes.map(a=>a.type)).size,Items.rarityBaseline[rarity].affixes);
  for(const affix of item.affixes){const d=Items.affixes[affix.type];assert.ok(!d.slots||d.slots.includes(slot));assert.ok(affix.value>=Items.affixRange(item,affix).min&&affix.value<=Items.affixRange(item,affix).max);seen.add(affix.type);}
 }
 for(const type of Object.keys(Items.combatAffixes))assert.ok(seen.has(type),type+' must be obtainable');
 // Recovery cannot trigger on a shield-absorbed hit or resurrect a dead attacker.
 const mk=(extra={})=>({hp:50,shield:0,bp:0,s:{hp:100,heal:1,lifeOnHit:10,lifeOnKill:20,thorns:0,blockChance:0,blockReduction:.35,damageReductions:{physical:0,lightning:0},vulnerableMultiplier:1.2,...extra}});
 let attacker=mk(),victim=mk({thorns:5}),report=freshReport();applyHitEffects(attacker,victim,0,report);assert.equal(attacker.hp,50);
 applyHitEffects(attacker,victim,10,report);assert.equal(attacker.hp,55);assert.equal(report.healing,10);
 attacker=mk();victim=mk();victim.hp=0;applyHitEffects(attacker,victim,10,report);assert.equal(attacker.hp,80);const healed=attacker.hp;assert.equal(applyDirectDamage(attacker,victim,10,'physical',report),0);assert.equal(attacker.hp,healed);
 attacker.hp=0;applyHitEffects(attacker,victim,10,report);assert.equal(attacker.hp,0);
 attacker=mk({luckyRepairChance:.1});assert.equal(applyLuckyRepair(attacker,10,report,()=>.105),0);attacker.s.luckyRepairChance=.108;assert.ok(applyLuckyRepair(attacker,10,report,()=>.105)>0);
 // Real skill cooldown, shield behavior, block damage and Vulnerable damage paths.
 const savedRandom=Math.random;Math.random=()=>0;
 attacker=mk({lifeOnHit:0,lifeOnKill:0});victim=mk();victim.hp=100;victim.s.blockChance=.5;assert.equal(applyDirectDamage(attacker,victim,20,'physical',freshReport()),13);
 victim=mk();victim.hp=100;victim.vulnerable=2;attacker.s.vulnerableMultiplier=1.28;assert.equal(applyDirectDamage(attacker,victim,20,'physical',freshReport()),25.6);
 victim=mk();victim.shield=100;attacker=mk();applyDirectDamage(attacker,victim,20,'physical',freshReport());assert.equal(attacker.hp,50);assert.equal(victim.hp,50);
 const cooled=structuredClone(base);cooled.combat={skill:'shock-burst',passive:'assault-calibration',consumables:{repairKits:3,energyCells:3}};const cooler=make('cooldown');cooled.inventoryV2.items.push(cooler);Items.equipItem(cooled,cooler.id);
 const caster={...mk(),b:cooled,s:stats(cooled),abilityCool:0,x:0,y:0};victim=mk();victim.x=100;victim.y=0;activateSkill(caster,victim,freshReport());assert.equal(caster.abilityCool,12*(1-caster.s.cooldownReduction));
 // Battle Royale uses the same equipment recovery, Vulnerable and energy stats.
 const brBuild=structuredClone(base),brReactor=make('capacity');brReactor.slot='reactor';brBuild.inventoryV2.items.push(brReactor);Items.equipItem(brBuild,brReactor.id);builds[0]=brBuild;pilot=0;cloudReady=true;Math.random=()=>.5;
 startBattleRoyale();const brPlayer=match.fighters[0],brVictim=match.fighters[1];assert.ok(brPlayer.energy>100);assert.equal(brPlayer.energy,brPlayer.s.maxEnergy);
 brPlayer.s.lifeOnHit=10;brPlayer.s.lifeOnKill=20;brPlayer.s.luckyRepairChance=0;brPlayer.hp=brPlayer.s.hp/2;brVictim.s.dodge=0;brVictim.s.thorns=5;
 const brHp=brPlayer.hp;bullets.push({x:brVictim.x,y:brVictim.y,vx:1,vy:0,owner:0,damage:10,life:1,color:'#ddd',type:'physical',heavy:true});updateBattleRoyale(.0001);
 assert.equal(brVictim.vulnerable,2);assert.equal(brPlayer.lastHitBy,1);assert.ok(brPlayer.hp>brHp);assert.ok(match.report[0].healing>0);
 Math.random=savedRandom;

 // Melee uses saved weapon metadata and cannot deal damage outside reach.
 const meleeBuild=structuredClone(base),sword=Items.makeItem({id:'sword-test',slot:'weapon',model:0,rarity:2,origin:'found',weaponKind:'sword'},()=>.5);
 meleeBuild.inventoryV2.items.push(sword);Items.equipItem(meleeBuild,sword.id);
 assert.equal(Items.weaponProfile(meleeBuild).category,'melee');assert.equal(stats(meleeBuild).meleeReach,100);
 const melee= {b:meleeBuild,s:stats(meleeBuild),energy:100,hp:1000,bp:0,x:100,y:100,cool:0};
 const foe={b:base,s:{...stats(base),dodge:0,blockChance:0,thorns:0},energy:100,hp:10000,bp:0,x:300,y:100};
 match={report:[freshReport(),freshReport()]};Math.random=()=>.9;
 meleeStrike(melee,foe,0,false);assert.equal(foe.hp,10000);
 foe.x=170;meleeStrike(melee,foe,0,false);assert.ok(foe.hp<10000);assert.equal(match.report[0].hits,1);Math.random=savedRandom;
 console.log('PASS: 18 obtainable combat affixes, 5,000 eligible rarity-scaled item rolls, actual stat/equipment-preview effects, flat weapon damage, healing, thorns, block, cooldown and Vulnerable behavior.');
}
`,context);
