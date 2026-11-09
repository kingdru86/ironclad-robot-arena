// Shared Wastelands content policy. All rolls and discovery writes happen server-side.
export const wastelandRegions=['outskirts','scrapyard','dead-highway','forbidden-wastes'] as const;
export const wastelandKinds=['dungeon','world-boss','raider-camp','hidden-facility','event'] as const;
export const wastelandVisibility=['draft','published','disabled'] as const;
export const wastelandRevealModes=['global','rumor','secret'] as const;
export const wastelandResets=['never','daily','weekly','manual'] as const;
export const exploreCooldownMs=15_000;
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
