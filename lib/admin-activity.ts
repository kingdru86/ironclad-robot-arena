import { env } from 'cloudflare:workers';

export const activityCategories=['account','equipment','income','item'] as const;
export type ActivityCategory=typeof activityCategories[number];
export type AdminActivityEntry={id:string;userId:string;callsign:string|null;category:string;title:string;detail:string;amount:number|null;worldId:string|null;worldName:string|null;pilot:number|null;occurredAt:string};

function escapedLike(value:string){return `%${value.replaceAll('\\','\\\\').replaceAll('%','\\%').replaceAll('_','\\_')}%`;}

export async function readAdminActivity(options:{query?:string;category?:string;worldId?:string}) {
  if(!env.DB)throw new Error('Activity log is unavailable.');
  const query=String(options.query??'').trim().slice(0,64),category=String(options.category??''),worldId=String(options.worldId??'').slice(0,32);
  if(/[\u0000-\u001f\u007f]/.test(query)||!/^$|^[a-z][a-z0-9-]{2,31}$/.test(worldId))throw new Error('Activity filters are invalid.');
  if(category&&!activityCategories.includes(category as ActivityCategory))throw new Error('Activity category is invalid.');
  const filters:string[]=[],values:unknown[]=[];
  if(query){const like=escapedLike(query);filters.push("(a.user_id=? OR p.callsign LIKE ? ESCAPE '\\' COLLATE NOCASE OR a.title LIKE ? ESCAPE '\\' COLLATE NOCASE OR a.detail LIKE ? ESCAPE '\\' COLLATE NOCASE)");values.push(query,like,like,like);}
  if(category){filters.push('a.category=?');values.push(category);}
  if(worldId){filters.push('a.server_id=?');values.push(worldId);}
  const where=filters.length?`WHERE ${filters.join(' AND ')}`:'';
  const rows=await env.DB.prepare(`SELECT a.id,a.user_id,p.callsign,a.category,a.title,a.detail,a.amount,a.server_id,a.pilot,a.occurred_at,s.name AS world_name
    FROM player_activity a LEFT JOIN player_accounts p ON p.user_id=a.user_id LEFT JOIN server_settings s ON s.server_id=a.server_id
    ${where} ORDER BY a.occurred_at DESC,a.id ASC LIMIT 100`).bind(...values).all<any>();
  return {query,category,worldId,entries:(rows.results??[]).map((row:any)=>({id:String(row.id),userId:String(row.user_id),callsign:row.callsign===null?null:String(row.callsign),category:String(row.category),title:String(row.title),detail:String(row.detail),amount:row.amount===null?null:Number(row.amount),worldId:row.server_id===null?null:String(row.server_id),worldName:row.world_name===null?null:String(row.world_name),pilot:row.pilot===null?null:Number(row.pilot),occurredAt:String(row.occurred_at)})) as AdminActivityEntry[]};
}
