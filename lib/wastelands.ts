// Shared Wastelands content policy. All rolls and discovery writes happen server-side.
export const wastelandRegions=['outskirts','scrapyard','dead-highway','forbidden-wastes'] as const;
export const wastelandRegionDetails=[
 {id:'outskirts',name:'Rustbelt Outskirts',level:1,range:'1–15',description:'Abandoned outskirts and wrecked industrial gates.',tone:'low'},
 {id:'scrapyard',name:'Scrapyard Expanse',level:10,range:'10–25',description:'Scrap-hauler graveyards and prowling salvage machines.',tone:'medium'},
 {id:'dead-highway',name:'Dead Highway',level:20,range:'20–40',description:'Collapsed roads, rogue convoys and raider checkpoints.',tone:'high'},
 {id:'forbidden-wastes',name:'Forbidden Wastes',level:35,range:'35–70',description:'Unstable anomalies and the most dangerous hidden gates.',tone:'extreme'},
] as const;
export function wastelandRegionFor(id:string){return wastelandRegionDetails.find(r=>r.id===id);}
export const wastelandKinds=['dungeon','world-boss','raider-camp','hidden-facility','event'] as const;
export const wastelandVisibility=['draft','published','disabled'] as const;
export const wastelandRevealModes=['global','rumor','secret'] as const;
export const wastelandResets=['never','daily','weekly','manual'] as const;
// UTC windows give every server the same authoritative replay boundary. Manual
// cycles are keyed by audited reset events and resolved by the battle routes.
export function campResetWindow(mode:string,nowMs:number){
 if(mode!=='daily'&&mode!=='weekly')return{cycle:null,nextResetAt:null};
 const day=86_400_000,date=new Date(nowMs);
 const midnight=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate());
 const start=mode==='weekly'?midnight-((date.getUTCDay()+6)%7)*day:midnight;
 const end=start+(mode==='weekly'?7:1)*day;
 return{cycle:new Date(start).toISOString(),nextResetAt:new Date(end).toISOString()};
}
export const exploreCooldownMs=15_000;
// Non-discovery scans can still describe the region without inventing rewards,
// revealing unpublished locations, or changing the approved discovery odds.
const fieldReports={
 outskirts:[
  {category:'ENVIRONMENT',title:'Collapsed Perimeter',message:'A broken factory gate blocks the old service road. Your scanner finds no safe passage through the debris.'},
  {category:'HOSTILE TRACE',title:'Fresh Machine Tracks',message:'Heavy treads cross the dust near the perimeter. The patrol has moved on before your robot can identify it.'},
  {category:'SIGNAL',title:'Fading Relay Pulse',message:'A weak industrial signal flickers beyond the ruins, then disappears into interference.'},
 ],
 scrapyard:[
  {category:'ENVIRONMENT',title:'Shifting Scrapfield',message:'A stack of dismantled haulers settles across your route. The area is unstable, so your robot circles back.'},
  {category:'HOSTILE TRACE',title:'Scavenger Echo',message:'Metallic impacts ring out between the wrecks. The source is gone when your scanner reaches the signal.'},
  {category:'SIGNAL',title:'Buried Circuit Noise',message:'Your receiver catches a brief pulse beneath the scrap, but cannot resolve a usable location.'},
 ],
 'dead-highway':[
  {category:'ENVIRONMENT',title:'Fractured Overpass',message:'The road ahead has collapsed into the lower lanes. Your robot marks the hazard and returns to the main route.'},
  {category:'HOSTILE TRACE',title:'Convoy Tracks',message:'Fresh tire marks cut across the highway. No convoy remains within scanner range.'},
  {category:'SIGNAL',title:'Static on the Road',message:'A burst of radio static crosses the abandoned lanes, leaving no reliable coordinates.'},
 ],
 'forbidden-wastes':[
  {category:'ENVIRONMENT',title:'Unstable Ground',message:'The terrain shifts under your robot. It withdraws before the route becomes unsafe.'},
  {category:'HOSTILE TRACE',title:'Distant War Machine',message:'A heavy silhouette moves beyond visual range. Your scanner cannot establish an encounter.'},
  {category:'SIGNAL',title:'Anomalous Interference',message:'The receiver records a brief anomaly, but the signal is too unstable to locate its source.'},
 ],
} as const;
export function fieldReportFor(regionId:string,roll:number){
 const reports=fieldReports[regionId as keyof typeof fieldReports];
 if(!reports||!Number.isFinite(roll)||roll<0||roll>=1)return null;
 return reports[Math.floor(roll*reports.length)];
}
export type WastelandLocation={
 id:string;server_id:string;name:string;region:string;kind:string;description:string;
 minimum_level:number;discovery_chance:number;visibility:string;reveal_mode:string;reset_mode:string;
};
export function canExploreLocation(location:WastelandLocation,level:number){
 return location.visibility==='published'&&level>=location.minimum_level;
}
export function rollDiscovery(chanceBasisPoints:number,random:number){
 return Number.isInteger(chanceBasisPoints)&&chanceBasisPoints>=1&&chanceBasisPoints<=10_000&&
 Number.isFinite(random)&&random>=0&&random<1&&Math.floor(random*10_000)<chanceBasisPoints;
}
export function publicLocationName(location:Pick<WastelandLocation,'name'|'reveal_mode'>){
 return location.reveal_mode==='global'?location.name:'Uncharted anomaly';
}
export function discoveryNotice(location:WastelandLocation,callsign:string){
 if(location.reveal_mode==='secret')return null;
 return {
  title:'FIRST DISCOVERY — '+(location.reveal_mode==='global'?location.name:'UNKNOWN SIGNAL'),
  body:location.reveal_mode==='global'
   ?callsign+' has made the first discovery of '+location.name+' on this server.'
   :callsign+' has discovered an unknown '+location.kind.replaceAll('-',' ')+' in '+location.region.replaceAll('-',' ')+'. Its exact location remains undisclosed.'
 };
}
