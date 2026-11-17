// Law enforcement PvE pressure. Independent of marketplace and faction implementations.
// All random rolls and currency changes must occur on trusted server-side requests.
export const lawConfig = Object.freeze({
  crimeMax: 100, heatMax: 100, visibilityMax: 100, corruptionMax: 100,
  patrolCooldownMs: 15 * 60_000,
  arrestMinMs: 15 * 60_000, arrestMaxMs: 60 * 60_000,
  seizureMaxFraction: 0.15,
  historyLimit: 20,
});
export type LawEventType = 'clear'|'investigation'|'raid'|'arrest'|'asset_seizure';
export type LawEvent = {id:string;type:LawEventType;at:string;seizedCredits:number;jailedUntil:string|null;description:string};
export type LawState = {
  crimeLevel:number;heat:number;territoryVisibility:number;corruptionRating:number;
  jailedUntil:string|null;nextPatrolAt:string|null;events:LawEvent[];
};
export const initialLawState = ():LawState => ({
  crimeLevel:0,heat:0,territoryVisibility:10,corruptionRating:0,
  jailedUntil:null,nextPatrolAt:null,events:[],
});
const clamp=(value:unknown)=>Number.isFinite(value)?Math.max(0,Math.min(100,Math.trunc(value as number))):0;
export function normalizeLawState(value:unknown):LawState {
  const s=(value&&typeof value==='object'?value:{}) as Partial<LawState>;
  const date=(input:unknown)=>typeof input==='string'&&Number.isFinite(Date.parse(input))?new Date(input).toISOString():null;
  return {
    crimeLevel:clamp(s.crimeLevel),heat:clamp(s.heat),
    territoryVisibility:clamp(s.territoryVisibility ?? 10),corruptionRating:clamp(s.corruptionRating),
    jailedUntil:date(s.jailedUntil),nextPatrolAt:date(s.nextPatrolAt),
    events:Array.isArray(s.events)?s.events.filter((event):event is LawEvent=>Boolean(event&&typeof event.id==='string'&&typeof event.at==='string'&&typeof event.type==='string')).slice(-lawConfig.historyLimit):[],
  };
}
export function jailRemainingMs(law:unknown,nowMs:number):number {
  const until=normalizeLawState(law).jailedUntil;
  return until?Math.max(0,Date.parse(until)-nowMs):0;
}
export function applyVerifiedCrime(law:unknown,activity:'contraband_sale'|'illegal_trade'|'violent_contract',visibility:number):LawState {
  // Only call after a verified completed, authoritative criminal action.
  const s=normalizeLawState(law);
  const added=activity==='contraband_sale'?12:activity==='illegal_trade'?6:18;
  return {...s,crimeLevel:clamp(s.crimeLevel+added),heat:clamp(s.heat+Math.ceil(added*0.8)),
    territoryVisibility:clamp(visibility)};
}
export function lawRisk(law:unknown):number {
  const s=normalizeLawState(law);
  return Math.min(0.65,0.025+s.crimeLevel*0.0015+s.heat*0.0025+s.territoryVisibility*0.0015-s.corruptionRating*0.001);
}
export function resolvePatrol(law:unknown,credits:number,nowMs:number,rolls:readonly number[],eventId:string) {
  if (!Number.isSafeInteger(credits)||credits<0) throw Error('Invalid character credits.');
  if (!Number.isSafeInteger(nowMs)||nowMs<0) throw Error('Invalid patrol timestamp.');
  if (!Array.isArray(rolls)||rolls.length!==3||rolls.some(r=>!Number.isFinite(r)||r<0||r>=1)) throw Error('Invalid random rolls.');
  if (!eventId||eventId.length>100) throw Error('Invalid patrol ID.');
  const current=normalizeLawState(law);
  if(jailRemainingMs(current,nowMs)>0) throw Error('You are in jail. Your patrol cannot continue.');
  if(current.nextPatrolAt&&Date.parse(current.nextPatrolAt)>nowMs) throw Error('Patrol cooldown is active.');
  const at=new Date(nowMs).toISOString(),chance=lawRisk(current);
  let type:LawEventType='clear',seizedCredits=0,jailedUntil:string|null=null;
  let description='No law enforcement contact during this patrol.';
  let heat=Math.max(0,current.heat-1),crime=Math.max(0,current.crimeLevel-1);
  if (rolls[0]<chance) {
    const severity=rolls[1]+current.crimeLevel/400+current.heat/400;
    if(severity<0.35) {
      type='investigation';heat=clamp(heat+7);
      description='Authorities opened an investigation. Heat increased.';
    } else if(severity<0.7) {
      type='raid';heat=clamp(heat+4);
      seizedCredits=Math.min(credits,Math.floor(credits*(0.025+rolls[2]*0.075)));
      description='A law enforcement raid seized part of your carried credits.';
    } else if(severity<1) {
      type='asset_seizure';heat=Math.max(0,heat-12);crime=Math.max(0,crime-5);
      seizedCredits=Math.min(credits,Math.floor(credits*(0.05+rolls[2]*0.1)));
      description='Authorities confiscated carried credits as an economic penalty.';
    } else {
      type='arrest';heat=Math.max(0,heat-18);crime=Math.max(0,crime-8);
      const sentence=lawConfig.arrestMinMs+Math.floor(rolls[2]*(lawConfig.arrestMaxMs-lawConfig.arrestMinMs));
      jailedUntil=new Date(nowMs+sentence).toISOString();
      seizedCredits=Math.min(credits,Math.floor(credits*0.05));
      description='You were arrested and jailed. Some carried credits were seized.';
    }
  }
  const event:LawEvent={id:eventId,type,at,seizedCredits,jailedUntil,description};
  const next:LawState={...current,heat,crimeLevel:crime,jailedUntil,
    nextPatrolAt:new Date(nowMs+lawConfig.patrolCooldownMs).toISOString(),
    events:[...current.events,event].slice(-lawConfig.historyLimit)};
  return {state:next,event,creditsAfter:credits-seizedCredits,risk:chance};
}
