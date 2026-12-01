import { env } from 'cloudflare:workers';

export type AdminCharacterSummary = {
  publicCharacterId:string; name:string; worldId:string; worldName:string; worldMode:string;
  level:number; rebirth:number; battlePower:number;
};
export type AdminAccountNote = {id:string;authorUserId:string;authorCallsign:string|null;body:string;createdAt:string};

export type AdminUserSummary = {
  userId:string; cellNumber:string|null; callsign:string; username:string|null; selectedWorld:string|null;
  createdAt:string; lastSeen:string|null; saveCount:number; characters:AdminCharacterSummary[]; notes:AdminAccountNote[];
};

function escapedLike(value:string) {
  return `%${value.replaceAll('\\','\\\\').replaceAll('%','\\%').replaceAll('_','\\_')}%`;
}

export async function searchAdminUsers(rawQuery:string, requestedPage=1):Promise<{query:string;users:AdminUserSummary[];limited:boolean;page:number;pageSize:number;total:number;totalPages:number}> {
  if(!env.DB)throw new Error('User directory is unavailable.');
  const query=rawQuery.trim().slice(0,64);
  if(/[\u0000-\u001f\u007f]/.test(query))throw new Error('Search contains invalid characters.');
  const like=escapedLike(query);
  const filter=query?`WHERE a.user_id=? OR CAST(a.cell_number AS TEXT)=? OR a.callsign LIKE ? ESCAPE '\\' COLLATE NOCASE OR c.username LIKE ? ESCAPE '\\' COLLATE NOCASE
    OR EXISTS (SELECT 1 FROM hall_of_fame_entries h WHERE h.user_id=a.user_id AND h.character_name LIKE ? ESCAPE '\\' COLLATE NOCASE)`:'';
  const values=query?[query,query,like,like,like]:[];
  const pageSize=25;
  const countRow=await env.DB.prepare(`SELECT COUNT(DISTINCT a.user_id) AS total FROM player_accounts a
    LEFT JOIN player_credentials c ON c.user_id=a.user_id
    ${filter}`).bind(...values).first<{total:number}>();
  const total=Math.max(0,Number(countRow?.total)||0);
  const totalPages=Math.max(1,Math.ceil(total/pageSize));
  const page=Math.max(1,Math.min(totalPages,Number.isSafeInteger(requestedPage)?requestedPage:1));
  const rows=await env.DB.prepare(`SELECT a.user_id,a.cell_number,a.callsign,a.created_at,c.username,s.name AS selected_world,p.last_seen,
      (SELECT COUNT(*) FROM server_robot_saves saves WHERE saves.user_id=a.user_id) AS save_count
    FROM player_accounts a
    LEFT JOIN player_credentials c ON c.user_id=a.user_id
    LEFT JOIN server_settings s ON s.server_id=a.server_id
    LEFT JOIN player_presence p ON p.user_id=a.user_id
    ${filter}
    ORDER BY a.created_at DESC,a.user_id ASC LIMIT ? OFFSET ?`).bind(...values,pageSize,(page-1)*pageSize).all<any>();
  const base=rows.results??[];
  if(base.length===0)return {query,users:[],limited:false,page,pageSize,total,totalPages};
  const placeholders=base.map(()=>'?').join(',');
  const characterRows=await env.DB.prepare(`SELECT h.user_id,h.public_character_id,h.character_name,h.world_id,h.world_mode,h.level,h.rebirth,h.battle_power,s.name AS world_name
    FROM hall_of_fame_entries h JOIN server_settings s ON s.server_id=h.world_id
    WHERE h.user_id IN (${placeholders}) AND h.eligible=1
    ORDER BY h.user_id,s.is_active DESC,h.world_mode ASC,h.battle_power DESC`).bind(...base.map((row:any)=>row.user_id)).all<any>();
  const characters=new Map<string,AdminCharacterSummary[]>();
  for(const row of characterRows.results??[]) {
    const list=characters.get(row.user_id)??[];
    list.push({publicCharacterId:String(row.public_character_id),name:String(row.character_name),worldId:String(row.world_id),worldName:String(row.world_name),worldMode:String(row.world_mode),level:Number(row.level),rebirth:Number(row.rebirth),battlePower:Number(row.battle_power)});
    characters.set(row.user_id,list);
  }
  const noteRows=await env.DB.prepare(`SELECT n.id,n.target_user_id,n.author_user_id,p.callsign AS author_callsign,n.body,n.created_at
    FROM admin_account_notes n LEFT JOIN player_accounts p ON p.user_id=n.author_user_id
    WHERE n.target_user_id IN (${placeholders}) ORDER BY n.created_at DESC,n.id ASC`).bind(...base.map((row:any)=>row.user_id)).all<any>();
  const notes=new Map<string,AdminAccountNote[]>();
  for(const row of noteRows.results??[]) {
    const list=notes.get(row.target_user_id)??[];
    if(list.length<25)list.push({id:String(row.id),authorUserId:String(row.author_user_id),authorCallsign:row.author_callsign===null?null:String(row.author_callsign),body:String(row.body),createdAt:String(row.created_at)});
    notes.set(row.target_user_id,list);
  }
  return {query,limited:total>pageSize, page,pageSize,total,totalPages,users:base.map((row:any)=>({
    userId:String(row.user_id),cellNumber:row.cell_number===null?null:String(row.cell_number).padStart(7,'0'),callsign:String(row.callsign),username:row.username===null?null:String(row.username),selectedWorld:row.selected_world===null?null:String(row.selected_world),
    createdAt:String(row.created_at),lastSeen:row.last_seen===null?null:String(row.last_seen),saveCount:Number(row.save_count)||0,characters:characters.get(row.user_id)??[],notes:notes.get(row.user_id)??[],
  }))};
}
