import {wastelandRegionFor} from './wastelands';

export type WastelandEnemyTier='regular'|'enhanced'|'elite'|'boss';
export type WastelandDifficulty='rookie'|'veteran'|'elite';

const encounters={
 outskirts:{
  regular:['Scrap Scavenger','Broken Sentry','Dust Crawler','Corroded Patrol'],
  enhanced:['Feral Reaver','Armed Salvager'],
  elite:['Outskirts Marauder'],
  boss:['Rustbelt Warden']
 },
 scrapyard:{
  regular:['Scrapyard Scavenger','Hydraulic Stalker','Rogue Loader'],
  enhanced:['Steeljaw Reaver','Scrapbound Enforcer'],
  elite:['Iron Talon Raider'],
  boss:['Scrapyard Overlord']
 },
 'dead-highway':{
  regular:['Highway Drone','Wreck Runner','Convoy Straggler'],
  enhanced:['Roadblock Ravager','Highway Marauder'],
  elite:['Road Warlord'],
  boss:['Dead Highway Commander']
 },
 'forbidden-wastes':{
  regular:['Abyssal Sentinel','Void Scavenger'],
  enhanced:['Radiant Abomination','Obsidian Reaver'],
  elite:['Black Gate Guardian'],
  boss:['Forsaken Warden']
 },
} as const;

function pick<T>(items:readonly T[],roll:number):T{
 const safe=Math.max(0,Math.min(.999999999,roll));
 return items[Math.floor(safe*items.length)];
}

/**
 * Only call on trusted server after region and level were validated.
 * No client input can pick boss tier, rarity, rewards or opponent power.
 */
export function rollWastelandEncounter(regionId:string,level:number,rng:()=>number){
 const region=wastelandRegionFor(regionId);
 if(!region||!Number.isFinite(level)||level<region.level)return null;
 const pool=encounters[region.id];
 const rate=rng();
 // Bosses are a rare outcome rather than selectable on demand.
 const tier:WastelandEnemyTier=rate<.025&&level>=region.level+5?'boss'
  :rate<.12&&level>=region.level+3?'elite'
  :rate<.35&&level>=region.level+1?'enhanced':'regular';
 const name=pick(pool[tier],rng());
 const difficulty:WastelandDifficulty=region.id==='forbidden-wastes'?'elite'
  :region.id==='dead-highway'?'veteran':region.id==='scrapyard'?'veteran':'rookie';
 return {region:region.id,regionName:region.name,enemyName:name,tier,difficulty};
}
