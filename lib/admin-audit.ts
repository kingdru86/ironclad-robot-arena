import { env } from 'cloudflare:workers';

export const adminAuditActions=['server.settings.update','announcement.publish','announcement.delete','wasteland.location.create','wasteland.location.update','wasteland.location.manual_reset','wasteland.secret_branch.save','wasteland.dungeon_link.save','wasteland.secret_cache.save','wasteland.first_clears.reconcile','item.test_grant','item.mythic_grant','account.note.create','account.note.delete'] as const;
export type AdminAuditAction=typeof adminAuditActions[number];
export type AdminAuditEntry={id:string;actorUserId:string;actorCallsign:string|null;action:string;targetType:string;targetId:string|null;worldId:string|null;worldName:string|null;summary:string;occurredAt:string};

export function adminAuditStatement(db:any,input:{actorUserId:string;action:AdminAuditAction;targetType:string;targetId?:string|null;worldId?:string|null;summary:string;occurredAt?:string;requirePreviousChange?:boolean}) {
  const occurredAt=input.occurredAt??new Date().toISOString();
  return db.prepare('INSERT INTO admin_audit_logs(id,actor_user_id,action,target_type,target_id,server_id,summary,occurred_at) SELECT ?,?,?,?,?,?,?,? WHERE ?=0 OR changes()>0')
    .bind(crypto.randomUUID(),input.actorUserId,input.action,input.targetType,input.targetId??null,input.worldId??null,input.summary.slice(0,500),occurredAt,input.requirePreviousChange?1:0);
}

function escapedLike(value:string){return `%${value.replaceAll('\\','\\\\').replaceAll('%','\\%').replaceAll('_','\\_')}%`;}

export async function readAdminAudit(options:{query?:string;action?:string}) {
  if(!env.DB)throw new Error('Administrative audit log is unavailable.');
  const query=String(options.query??'').trim().slice(0,64),action=String(options.action??'');
  if(/[\u0000-\u001f\u007f]/.test(query))throw new Error('Audit search contains invalid characters.');
  if(action&&!adminAuditActions.includes(action as AdminAuditAction))throw new Error('Audit action is invalid.');
  const filters:string[]=[],values:unknown[]=[];
  if(query){const like=escapedLike(query);filters.push("(a.actor_user_id=? OR p.callsign LIKE ? ESCAPE '\\' COLLATE NOCASE OR a.summary LIKE ? ESCAPE '\\' COLLATE NOCASE OR a.target_id LIKE ? ESCAPE '\\' COLLATE NOCASE)");values.push(query,like,like,like);}
  if(action){filters.push('a.action=?');values.push(action);}
  const where=filters.length?`WHERE ${filters.join(' AND ')}`:'';
  const rows=await env.DB.prepare(`SELECT a.id,a.actor_user_id,p.callsign,a.action,a.target_type,a.target_id,a.server_id,s.name AS world_name,a.summary,a.occurred_at
    FROM admin_audit_logs a LEFT JOIN player_accounts p ON p.user_id=a.actor_user_id LEFT JOIN server_settings s ON s.server_id=a.server_id
    ${where} ORDER BY a.occurred_at DESC,a.id ASC LIMIT 100`).bind(...values).all<any>();
  return {query,action,entries:(rows.results??[]).map((row:any)=>({id:String(row.id),actorUserId:String(row.actor_user_id),actorCallsign:row.callsign===null?null:String(row.callsign),action:String(row.action),targetType:String(row.target_type),targetId:row.target_id===null?null:String(row.target_id),worldId:row.server_id===null?null:String(row.server_id),worldName:row.world_name===null?null:String(row.world_name),summary:String(row.summary),occurredAt:String(row.occurred_at)})) as AdminAuditEntry[]};
}
