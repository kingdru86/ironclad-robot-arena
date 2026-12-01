import { env } from 'cloudflare:workers';
import '../public/game/items-engine.js';
import { getServers } from './servers';
import { getAdminStatus } from './admin-status';
import { searchAdminAi } from './admin-ai-users';

const Items=(globalThis as any).IroncladItems;
export type ToolRow={id:string;name:string;detail:string;metric:string;extra?:string;link?:string};
export type ToolData={rows:ToolRow[];total:number;note:string;source:string;details?:Record<string,string>;};
function like(value:string){return '%'+value.replaceAll('\\','\\\\').replaceAll('%','\\%').replaceAll('_','\\_')+'%';}
const safe=(v:unknown,max=64)=>typeof v==='string'?v.trim().slice(0,max):'';
export async function readAdminToolData(slug:string,queryRaw='',worldRaw='',selectedRaw=''):Promise<ToolData> {
  const query=safe(queryRaw),world=safe(worldRaw,40),selected=safe(selectedRaw,160);
  if(/[\u0000-\u001f\u007f]/.test(query+world+selected))throw Error('Invalid search characters.');
  if(!env.DB)throw Error('Administration database is unavailable.');
  const defaultData=(rows:ToolRow[],source:string,note:string,details?:Record<string,string>):ToolData=>({rows,total:rows.length,source,note,details});
  const worlds=await getServers();
  const validWorld=worlds.find(s=>s.id===world);
  const worldFilter=validWorld?.id??'';

  if(slug==='round-control'||slug==='system-events') {
    const status=await getAdminStatus();
    const rows=worlds.map(s=>({
      id:s.id,name:s.name,
      detail:`${s.status.toUpperCase()} / ${s.isOpen?'OPEN':'CLOSED'} · ROUND ${s.roundNumber}`,
      metric:s.mode==='eternal'?'PERMANENT':s.cycleEndsAt?new Date(s.cycleEndsAt).toLocaleDateString('en-US'):'UNSCHEDULED',
      extra:`${s.rateMultiplier}× rewards · ${s.durationMonths??'No'} months · ${status.servers.find(t=>t.id===s.id)?.playersOnline??0} players online`
    }));
    return defaultData(rows,'Active world registry and monitored status',
      slug==='round-control'?'Dates and rates reflect the current server registry. Round rollover is not manually available on this page.':'Live status sampled at '+status.sampledAt+'. Historical worker failure events require separate instrumentation.');
  }

  if(slug==='staff-roles'||slug==='staff-access') {
    const owners=[...(env.ADMIN_USER_IDS||'').split(',').map(s=>s.trim()).filter(Boolean),...(env.ADMIN_OWNER_USER_ID?[env.ADMIN_OWNER_USER_ID]:[])];
    const unique=[...new Set(owners)];
    const rows=unique.map((id,i)=>({id:String(i+1),name:'OWNER '+(i+1),detail:'Server-configured owner allowlist',metric:'ALL ADMIN PERMISSIONS',extra:'Identifier hidden in directory view'}));
    return defaultData(rows,'Server-configured staff allowlist',
      'Staff grants are controlled by server secrets; this page can inspect their count and authority, but cannot safely create or revoke privileges without a role-management backend.',
      { 'Configured owner identities':String(unique.length), 'Role model':'Owner only', 'Persistent role editor':'Not enabled' });
  }

  if(slug==='item-create'||slug==='item-edit'||slug==='item-types') {
    const rarities=(Items.rarities??[]).map((r:any,i:number)=>({id:String(i),name:String(r.name),detail:'Equipment rarity tier '+i,metric:`${r.bp} base BP`,extra:'Item generation available through game item engine'}));
    const slots=Object.entries(Items.slots??{}).map(([id,name])=>({id,name:String(name),detail:'Equipment slot',metric:'ACTIVE',extra:'Requires validated character inventory when editing'}));
    const recipes=Object.keys(Items.recipes??{}).slice(0,40).map(id=>({id,name:id,detail:'Registered crafting recipe',metric:'DEFINED'}));
    return defaultData(slug==='item-types'?[...rarities,...slots]:[...slots,...recipes],'Current live item engine definitions',
      'This page reads actual item categories and recipes. Existing controlled item grants are on Item Operations. Creating or changing item records needs a validated, audited write API.',
      {'Rarity tiers':String(rarities.length),'Equipment slots':String(slots.length),'Registered recipes':String(recipes.length)});
  }

  if(slug==='enemies'||slug==='shops') {
    if(slug==='enemies') {
      const tiers=Object.entries(Items.progression?.rewardTiers??{}).map(([id,rule]:[string,any])=>({id,name:id.toUpperCase(),detail:'Current reward-tier definition',metric:`${rule.xp}× XP · ${rule.credits}× credits`,extra:'Encounter design is managed separately from future world bosses'}));
      return defaultData(tiers,'Combat reward tiers','Current PvE reward tiers, not a list of future world bosses.');
    }
    const definitions=Object.entries(Items.stackDefinitions??{}).map(([id,entry]:[string,any])=>({
      id,name:String(entry.name??id),detail:String(entry.description??'Defined consumable or material'),metric:String(entry.category??entry.kind??'STACK ITEM').toUpperCase(),
      extra:`Stack limit: ${entry.maxStack??'engine-defined'}`
    }));
    const stockRules=Object.entries(Items.recipes??{}).map(([id,entry]:[string,any])=>({
      id:'recipe-'+id,name:id,detail:'Current crafting definition',metric:String(entry.scrap??'—')+' scrap',extra:'This is not a player-market listing'
    }));
    return defaultData([...definitions,...stockRules],'NPC consumable/material and recipe definitions','This page shows existing game item definitions, not dynamic shop prices. Actual vendor quotes depend on a character build. Player markets are not implemented.');
  }

  if(slug==='bank-logs'||slug==='system-logs') {
    const term=like(query);
    const args=[term,term,term];
    let filter="(a.title LIKE ? ESCAPE '\\' COLLATE NOCASE OR a.detail LIKE ? ESCAPE '\\' COLLATE NOCASE OR p.callsign LIKE ? ESCAPE '\\' COLLATE NOCASE)";
    if(slug==='bank-logs')filter+=" AND (a.title LIKE '%bank%' COLLATE NOCASE OR a.title LIKE '%vault%' COLLATE NOCASE OR a.detail LIKE '%bank%' COLLATE NOCASE OR a.detail LIKE '%vault%' COLLATE NOCASE)";
    if(worldFilter){filter+=' AND a.server_id=?';args.push(worldFilter);}
    const rows=await env.DB.prepare(`SELECT a.id,a.title,a.detail,a.amount,a.occurred_at,p.callsign,s.name AS world_name
      FROM player_activity a LEFT JOIN player_accounts p ON p.user_id=a.user_id LEFT JOIN server_settings s ON s.server_id=a.server_id
      WHERE ${filter} ORDER BY a.occurred_at DESC LIMIT 50`).bind(...args).all<any>();
    return defaultData((rows.results??[]).map((r:any)=>({id:String(r.id),name:String(r.title),detail:`${r.callsign??'Player'} · ${r.world_name??'Global'} · ${new Date(r.occurred_at).toLocaleString('en-US')}`,metric:r.amount===null?'—':String(r.amount),extra:String(r.detail??'').slice(0,300)})),
      'Recorded player activity','Read-only recent events from the existing activity ledger; no transaction data is fabricated.');
  }

  if(slug==='ai-behavior') {
    const result=await searchAdminAi(query,1,worldFilter);
    return {total:result.total,source:'Persisted AI pilot saves',note:'Real AI pilot records are shown. Personality sliders and custom rules are not yet connected to the AI decision engine.',rows:result.users.map(p=>({id:p.id,name:p.name,detail:`${p.worldName} · ${p.kind} · LV ${p.level} · ${p.wins} wins / ${p.losses} losses`,metric:`${p.bp} BP`,link:`/admin/users?type=ai&world=${encodeURIComponent(p.worldId)}&ai=${encodeURIComponent(p.id)}`}))};
  }

  if(slug==='user-inventory'||slug==='user-stats') {
    // Identify a single human account via a parameterized lookup before loading its saved records.
    if(!query)return defaultData([],'Player saves','Search a user ID, cell number, username or callsign to inspect saved characters. No private save payload is exposed to the browser.');
    const acct=await env.DB.prepare(`SELECT a.user_id,a.callsign,a.cell_number FROM player_accounts a
      LEFT JOIN player_credentials c ON c.user_id=a.user_id
      WHERE a.user_id=? OR CAST(a.cell_number AS TEXT)=? OR a.callsign LIKE ? ESCAPE '\\' COLLATE NOCASE
       OR c.username LIKE ? ESCAPE '\\' COLLATE NOCASE LIMIT 1`).bind(query,query,like(query),like(query)).first<any>();
    if(!acct)return defaultData([],'Player saves','No matching account was found.');
    const rows=await env.DB.prepare(`SELECT v.server_id,v.payload,v.revision,s.name AS world_name FROM server_robot_saves v
      JOIN server_settings s ON s.server_id=v.server_id WHERE v.user_id=?
      ${worldFilter?'AND v.server_id=?':''} ORDER BY v.server_id LIMIT 10`).bind(...[acct.user_id,...(worldFilter?[worldFilter]:[])]).all<any>();
    const records:ToolRow[]=[];
    for(const row of rows.results??[]){
      let builds:any[]=[];
      try{builds=JSON.parse(String(row.payload));}catch{continue;}
      if(!Array.isArray(builds))continue;
      for(const [index,build] of builds.entries()) {
        if(!build)continue;
        const inv=build.inventoryV2??{};
        const equipment=Object.values(inv.equipped??{}).filter(Boolean).length;
        const items=Array.isArray(inv.items)?inv.items:[];
        const attributes=build.attributes??{};
        const bp=Items.power(build).total;
        const extra=slug==='user-inventory'
          ?`Equipped ${equipment} · Backpack ${items.length} · Stash ${inv.stash?.length??0} · Materials ${inv.materialItems?.length??0} · Consumables ${inv.consumableItems?.length??0} · Credits ${inv.silver??0}`
          :`STR ${attributes.strength??'—'} · INT ${attributes.intelligence??'—'} · WIL ${attributes.willpower??'—'} · DEX ${attributes.dexterity??'—'} · Rebirth ${build.progression?.rebirth??0} · XP ${build.progression?.xp??0}`;
        const profileLink=build.publicCharacterId?`/robots/${encodeURIComponent(build.publicCharacterId)}`:undefined;
        records.push({id:`${row.server_id}:${index}`,name:String(build.name??'Unnamed'),detail:`${row.world_name} · ${build.archetype} · Save revision ${row.revision}`,metric:`LV ${build.progression?.level??1} · ${bp} BP`,extra,link:profileLink});
        if(slug==='user-inventory'){
          const worn=new Set(Object.values(inv.equipped??{}));
          for(const item of items.slice(0,30)) {
            records.push({id:`${row.server_id}:${index}:item:${item.id}`,name:String(item.name??'Unknown equipment'),detail:`${build.name} · ${row.world_name} · ${item.slot??'item'} · ${worn.has(item.id)?'EQUIPPED':'BACKPACK'}`,
              metric:`Rank ${item.rank??1} · +${item.enhancement??0}`,extra:`Rarity: ${Items.rarities?.[item.rarity]?.name??'Unknown'} · Durability ${item.durability??'—'}`});
          }
          const stacks=[...(inv.consumableItems??[]),...(inv.materialItems??[])];
          for(const item of stacks.slice(0,60))records.push({id:`${row.server_id}:${index}:stack:${item.id}`,name:String(item.name??'Stack item'),detail:`${build.name} · ${row.world_name} · ${item.category??'materials'}`,metric:`×${item.quantity??0}`});
        }
      }
    }
    return defaultData(records,'Persisted character saves',`Found account ${acct.callsign}. This is a read-only, server-calculated inspection view; editing will require revisions and audit logging.`);
  }
  throw Error('Unsupported administration module.');
}
