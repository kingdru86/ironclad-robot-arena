import { env } from 'cloudflare:workers';
import '../public/game/items-engine.js';
const Items=(globalThis as any).IroncladItems;
import { getPlayableServer as getServer, type ServerId } from './servers';

export type ServerSaveRow = { payload: string; revision: number; updated_at: string };

async function balanceSave(userId:string,serverId:ServerId,row:ServerSaveRow|null):Promise<ServerSaveRow|null>{
  for(let attempt=0;row&&attempt<3;attempt++){
    const builds=JSON.parse(row.payload);if(!Array.isArray(builds)||!Items.rebalanceBuilds(builds))return row;
    const updatedAt=new Date().toISOString(),payload=JSON.stringify(builds);
    const result=await env.DB!.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND server_id=? AND revision=?').bind(payload,updatedAt,userId,serverId,row.revision).run();
    if(result.meta.changes)return{payload,revision:row.revision+1,updated_at:updatedAt};
    row=await env.DB!.prepare('SELECT payload,revision,updated_at FROM server_robot_saves WHERE user_id=? AND server_id=?').bind(userId,serverId).first<ServerSaveRow>();
  }
  if(row)throw Error('Save changed during item rebalance. Retry loading.');return null;
}

export async function getSelectedServerId(userId: string): Promise<ServerId | null> {
  if (!env.DB) throw new Error('Save service is unavailable.');
  const account = await env.DB.prepare('SELECT server_id FROM player_accounts WHERE user_id=?').bind(userId).first<{ server_id: string | null }>();
  return (await getServer(account?.server_id))?.id ?? null;
}

export async function getServerSave(userId: string, serverId: ServerId, migrateLegacy = true): Promise<ServerSaveRow | null> {
  if (!env.DB) throw new Error('Save service is unavailable.');
  let row = await env.DB.prepare('SELECT payload,revision,updated_at FROM server_robot_saves WHERE user_id=? AND server_id=?')
    .bind(userId, serverId).first<ServerSaveRow>();
  if (row || !migrateLegacy) return balanceSave(userId,serverId,row ?? null);

  const existing = await env.DB.prepare('SELECT server_id FROM server_robot_saves WHERE user_id=? LIMIT 1').bind(userId).first<{ server_id: string }>();
  if (existing) return null;
  const legacy = await env.DB.prepare('SELECT payload,revision,updated_at FROM robot_saves WHERE user_id=?').bind(userId).first<ServerSaveRow>();
  if (!legacy) return null;
  await env.DB.prepare('INSERT INTO server_robot_saves (user_id,server_id,payload,revision,updated_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id,server_id) DO NOTHING')
    .bind(userId, serverId, legacy.payload, legacy.revision, legacy.updated_at).run();
  row = await env.DB.prepare('SELECT payload,revision,updated_at FROM server_robot_saves WHERE user_id=? AND server_id=?')
    .bind(userId, serverId).first<ServerSaveRow>();
  return balanceSave(userId,serverId,row ?? null);
}

export async function getSelectedServerSave(userId: string) {
  const serverId = await getSelectedServerId(userId);
  if (!serverId) return { serverId: null, save: null };
  return { serverId, save: await getServerSave(userId, serverId) };
}
