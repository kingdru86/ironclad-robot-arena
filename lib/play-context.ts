import { env } from 'cloudflare:workers';
import { gameDestinations } from './game-destinations';
export function validDestination(value: unknown): value is string {
 return typeof value === 'string' && (value === 'newspaper' || Object.hasOwn(gameDestinations,value));
}
export function validPilot(value: unknown): value is number { return Number.isInteger(value) && Number(value)>=0 && Number(value)<3; }
export async function getPlayContext(userId:string,serverId:string) {
 if(!env.DB) throw new Error('Context service unavailable');
 const row=await env.DB.prepare('SELECT pilot,destination FROM player_play_context WHERE user_id=? AND server_id=?').bind(userId,serverId).first<{pilot:number;destination:string}>();
 if(!row || !validPilot(row.pilot)) return null;
 const saved=await env.DB.prepare('SELECT payload FROM server_robot_saves WHERE user_id=? AND server_id=?').bind(userId,serverId).first<{payload:string}>();
 if(!saved)return null;
 if(saved){try{if(!JSON.parse(saved.payload)?.[row.pilot])return null;}catch{return null;}}
 return {pilot:row.pilot,destination:validDestination(row.destination)?row.destination:'newspaper'};
}
