import {env} from 'cloudflare:workers';
import { characterPayload } from '../../../lib/character-payload';
import '../../../public/game/items-engine.js';
import '../../../public/game/pve-system.js';
import { recordActivity } from '../../../lib/newspaper';
import { getSelectedServerSave } from '../../../lib/server-saves';
import { getPlayableServer } from '../../../lib/servers';
import { applyServerRate } from '../../../lib/server-rates';
import { ensurePublicCharacterIds, syncCurrentHallOfFame } from '../../../lib/hall-of-fame';
const I=(globalThis as any).IroncladItems;
const PVE=(globalThis as any).IroncladPVE;
export const dynamic='force-dynamic';
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','Vary':'oai-authenticated-user-id'}});
function random(){const n=new Uint32Array(1);crypto.getRandomValues(n);return n[0]/4294967296;}
export async function POST(request:Request){
 const userId=request.headers.get('oai-authenticated-user-id');if(!userId)return json({error:'Sign in to manage equipment.'},401);
 if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Origin mismatch.'},403);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required.'},415);
 if(!env.DB)return json({error:'Equipment storage unavailable.'},503);
 let body:any;try{const raw=await request.text();if(raw.length>8192)return json({error:'Request too large.'},413);body=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}
 if(!Number.isInteger(body.revision)||body.revision<1||![0,1,2].includes(body.pilot))return json({error:'Invalid save version or character.'},400);
 try{
  const {serverId,save:row}=await getSelectedServerSave(userId);
  if(!serverId)return json({error:'Select a server before managing equipment.'},409);
  if(body.serverId!==undefined&&body.serverId!==serverId)return json({error:'Your server changed in another tab. Return to server selection.'},409);
  if(!row)return json({error:'Load your robots before managing gear.'},404);
  if(row.revision!==body.revision)return json({error:'Your save changed on another device. Reload the cloud version.'},409);
  const builds=JSON.parse(row.payload),b=builds[body.pilot];if(!Array.isArray(builds)||builds.length<1||builds.length>3||!b)return json({error:'Load your character save first.'},409);ensurePublicCharacterIds(builds);let outcome:string|null=null,claimedMatchId:string|null=null,itemName:string|null=null,itemDetail:string|null=null,saleAmount:number|null=null,rewards:any=null,mission:any=null,materialsEarned:any=null,materialsSpent:any=null;
  if(body.action==='init'){builds.forEach((build:any,index:number)=>{if(build){I.migrate(build,index,body.names,{fresh:body.fresh===true||index===2});I.backfillStarterKit(build,()=>crypto.randomUUID());}});}
  else if(body.action==='consume'){
   if(!['repair','energy'].includes(body.consumable))return json({error:'Select a repair kit or energy cell.'},400);
   const supplies={repairKits:b.combat?.consumables?.repairKits??3,energyCells:b.combat?.consumables?.energyCells??3};
   const key=body.consumable==='repair'?'repairKits':'energyCells';
   if(supplies[key]<1)return json({error:'No supplies of this type remain.'},409);
   supplies[key]--;
   b.combat={passive:b.combat?.passive||'assault-calibration',skill:b.combat?.skill||'shock-burst',consumables:supplies};outcome='consumed';
  }
  else if(body.action==='prune'){builds.forEach((build:any)=>{if(build)I.pruneStatic(build);});outcome='inventory-cleaned';}
  else if(body.action==='rebirth'){I.progression.rebirth(b,crypto.randomUUID());outcome='reborn';}
  else{
   if(!b.inventoryV2)return json({error:'Initialize equipment first.'},400);
   const inv=b.inventoryV2;
   if(body.action==='buyVendor'){
    if(body.confirmed!==true)return json({error:'Review and confirm this purchase first.'},400);
    const purchase=I.vendorPurchase(b,body.stockId,()=>crypto.randomUUID());
    body.itemId=purchase.item?.id??null;
    itemName=purchase.item?.name??purchase.stock.name;
    saleAmount=-purchase.stock.price;
    outcome='purchased';
   }else if(body.action==='craft'&&body.recipeId){
    if(body.confirmed!==true)return json({error:'Review and confirm the recipe first.'},400);
    const crafted=I.craftEquipment(b,builds.find(Boolean).inventoryV2,{id:crypto.randomUUID(),recipeId:body.recipeId,slot:body.slot,model:body.model,weaponKind:body.weaponKind},random);
    body.itemId=crafted.item.id;itemName=crafted.item.name;materialsSpent={scrap:crafted.cost};outcome='crafted';
   }else if(body.action==='bankDeposit'||body.action==='bankWithdraw'){
    const bank=builds.find(Boolean).inventoryV2;if(!bank)return json({error:'Bank storage is unavailable.'},400);
    bank.stash??=[];
    if(typeof body.itemId!=='string'||body.itemId.length>80)return json({error:'Select an item first.'},400);
    if(body.action==='bankDeposit'){
     const item=inv.items.find((entry:any)=>entry.id===body.itemId);if(!item)return json({error:'Item not in your backpack.'},404);
     itemName=item.name;
     if(Object.values(inv.equipped).includes(item.id)||inv.offhandWeaponId===item.id)return json({error:'Unequip the item before banking it.'},400);
     if((inv.loadouts||[]).some((entry:any)=>Object.values(entry.equipped).includes(item.id)))return json({error:'Remove the item from saved loadouts before banking it.'},400);
     if(bank.stash.length>=60)return json({error:'Bank is full (60 items).'},400);
     if(bank.stash.some((entry:any)=>entry.id===item.id))return json({error:'Item already in the bank.'},409);
     if(builds.some((owner:any,index:number)=>index!==body.pilot&&owner.inventoryV2?.items.some((entry:any)=>entry.id===item.id)))return json({error:'An item with this ID is already in another character’s backpack.'},409);
     inv.items=inv.items.filter((entry:any)=>entry.id!==item.id);bank.stash.push(item);outcome='banked';
    }else{
     const item=bank.stash.find((entry:any)=>entry.id===body.itemId);if(!item)return json({error:'Item not in the bank.'},404);
     itemName=item.name;
    if(inv.items.length>=I.backpackCapacity)return json({error:`Backpack is full (${I.backpackCapacity} items).`},400);
     if(inv.items.some((entry:any)=>entry.id===item.id))return json({error:'An item with this ID is already in the backpack.'},409);
     bank.stash=bank.stash.filter((entry:any)=>entry.id!==item.id);inv.items.push(item);outcome='withdrawn';
    }
   }else if(body.action==='saveLoadout'){
    const name=typeof body.name==='string'?body.name.trim():'';
    if(!name||name.length>24)return json({error:'Loadout name must be 1–24 characters.'},400);
    inv.loadouts??=[];
    const index=inv.loadouts.findIndex((entry:any)=>entry.name.toLowerCase()===name.toLowerCase());
    if(index<0&&inv.loadouts.length>=5)return json({error:'Maximum of five saved loadouts.'},400);
    const entry={name,equipped:{...inv.equipped},...(inv.offhandWeaponId?{offhandWeaponId:inv.offhandWeaponId}:{})};
    if(index>=0)inv.loadouts[index]=entry;else inv.loadouts.push(entry);
    outcome='loadout-saved';
   }else if(body.action==='equipLoadout'||body.action==='deleteLoadout'){
    const index=body.loadoutIndex;
    if(!Number.isInteger(index)||index<0||index>=(inv.loadouts?.length||0))return json({error:'Loadout not found.'},404);
    if(body.action==='deleteLoadout'){inv.loadouts.splice(index,1);outcome='loadout-deleted';}
    else{
     const chosen=inv.loadouts[index].equipped;
     for(const [slot,id] of Object.entries(chosen))if(!inv.items.some((item:any)=>item.id===id&&item.slot===slot&&I.canEquipClass(b,item)))return json({error:'This loadout contains missing or class-restricted equipment.'},400);
     if(inv.loadouts[index].offhandWeaponId&&!inv.items.some((item:any)=>item.id===inv.loadouts[index].offhandWeaponId&&I.canEquipClass(b,item)))return json({error:'This loadout offhand is restricted to a different class.'},400);
     if([...Object.values(chosen),...(inv.loadouts[index].offhandWeaponId?[inv.loadouts[index].offhandWeaponId]:[])].map(id=>inv.items.find((item:any)=>item.id===id)).filter((item:any)=>item?.rarity===4&&item.origin==='crafted').length>2)return json({error:'Only two Crafted Mythics may be equipped.'},400);
     inv.equipped={...chosen};delete inv.offhandWeaponId;if(b.archetype==='trojan'&&inv.loadouts[index].offhandWeaponId){I.equipOffhand(b,inv.loadouts[index].offhandWeaponId);}I.syncModels(b);outcome='loadout-equipped';
    }
   }else if(body.action==='claim'){
    if(typeof body.matchId!=='string'||!/^[\da-f-]{36}$/i.test(body.matchId))return json({error:'Select a completed match.'},400);
    const claim=await env.DB.prepare('SELECT loot_claimed_at,summary FROM match_history WHERE id=? AND user_id=? AND server_id=?').bind(body.matchId,userId,serverId).first<{loot_claimed_at:string|null;summary:string}>();
    if(!claim)return json({error:'Match not found.'},404);
    if(claim.loot_claimed_at)return json({error:'Loot already claimed for this match.'},409);
    const summary=JSON.parse(claim.summary);
    if(summary.winner!==0||!['npc','hunt','gauntlet','control'].includes(summary.mode))return json({error:'Win an enemy encounter to claim rewards. Training does not award loot or XP.'},400);
    if(summary.pilot!==undefined&&summary.pilot!==body.pilot)return json({error:'Select the character who completed this encounter.'},400);
    if(summary.progressionSnapshot){
     const current=I.progression.state(b),snapshot=summary.progressionSnapshot;
     if(snapshot.cycle!==current.cycle||snapshot.rebirth!==current.rebirth)return json({error:'This encounter belongs to an earlier rebirth cycle.'},409);
     const server=await getPlayableServer(serverId);if(!server)return json({error:'This round is no longer accepting rewards. Select an active server.'},409);
     rewards=applyServerRate(I.progression.matchRewards(summary),server.rateMultiplier);mission=PVE.recordMissionWin(b,rewards.tier);if(mission.completed){rewards.baseXp=rewards.xp;rewards.baseCredits=rewards.credits;rewards.xp=Math.round(rewards.xp*mission.rewardMultiplier);rewards.credits=Math.round(rewards.credits*mission.rewardMultiplier);}rewards.levelsGained=I.progression.addExperience(b,rewards.xp);inv.silver=(inv.silver||0)+rewards.credits;
     b.combat={passive:b.combat?.passive||'assault-calibration',skill:b.combat?.skill||'shock-burst',consumables:{repairKits:Math.min(99,(b.combat?.consumables?.repairKits??3)+1),energyCells:Math.min(99,(b.combat?.consumables?.energyCells??3)+1)}};
    }
    if(inv.items.length>=I.backpackCapacity)return json({error:`Inventory is full (${I.backpackCapacity} items). Bank or discard unused gear first.`},400);
    const plan=PVE.dropPlan(rewards?.tier||'regular',random),slot=plan.slot,rarity=I.progression.rollRarity(plan.tier,random),model=Math.floor(random()*3);
    const earnedLevel=Math.min(I.progression.rules.levelCap,Math.max(1,Math.trunc(summary.progressionSnapshot?.level||b.progression?.level||1)));
    const itemLevel=earnedLevel===I.progression.rules.levelCap?earnedLevel:Math.max(1,Math.min(I.progression.rules.levelCap,earnedLevel+Math.floor(random()*15)-7));
    const item=I.makeItem({id:crypto.randomUUID(),slot,model,rarity,origin:'found',itemLevel},random);item.acquired={source:'encounter',tier:plan.tier,matchId:body.matchId,at:new Date().toISOString()};inv.items.push(item);const bank=builds.find(Boolean).inventoryV2;bank.materials??={scrap:0};bank.materials.scrap=Math.min(I.materialCap,(bank.materials.scrap||0)+plan.scrap);materialsEarned={scrap:plan.scrap};body.itemId=item.id;itemName=item.name;itemDetail=item.name+' · Level '+item.itemLevel+' '+I.rarities[item.rarity].name;claimedMatchId=body.matchId;outcome='loot-claimed';
   }else if(body.action==='found'||body.action==='craft'){
    return json({error:'Equipment is earned from completed matches.'},422);
   }else{
    const item=inv.items.find((i:any)=>i.id===body.itemId);if(!item)return json({error:'Item not found.'},404);itemName=item.name;
    if(body.action==='equip')I.equipItem(b,item.id);
    else if(body.action==='equipOffhand'){I.equipOffhand(b,item.id);outcome='offhand-equipped';}
    else if(body.action==='unequipOffhand'){if(inv.offhandWeaponId!==item.id)return json({error:'This weapon is not equipped in the off hand.'},400);I.unequipOffhand(b);outcome='offhand-unequipped';}
    else if(body.action==='unequip')I.removeItem(b,item.id);
    else if(body.action==='salvage'){if(body.confirmed!==true)return json({error:'Review and confirm salvage first.'},400);materialsEarned=I.salvage(b,builds.find(Boolean).inventoryV2,item.id);outcome='salvaged';}
    else if(body.action==='sell'||body.action==='discard'){if(body.confirmed!==true)return json({error:`Review and confirm ${body.action} first.`},400);if(Object.values(inv.equipped).includes(item.id)||inv.offhandWeaponId===item.id)return json({error:'Unequip or replace this item before removing it.'},400);if((inv.loadouts||[]).some((entry:any)=>Object.values(entry.equipped).includes(item.id)))return json({error:'Remove this item from saved loadouts before removing it.'},400);if(body.action==='sell'&&item.sellValue===null)return json({error:'Sell value is awaiting balance values.'},422);inv.items=inv.items.filter((i:any)=>i.id!==item.id);if(body.action==='sell'){inv.silver=(inv.silver||0)+item.sellValue;saleAmount=item.sellValue;}outcome=body.action==='sell'?'sold':'discarded';}
    else outcome=I.modify(item,body.action,{socket:body.socket,type:body.gemType,rank:body.gemRank,affixIndex:body.affixIndex},random);
   }
  }
  I.rebalanceBuilds(builds);
  const updatedAt=new Date().toISOString();
  let changed=0;
  if(claimedMatchId){
   const token=crypto.randomUUID();
   const results=await env.DB.batch([
    env.DB.prepare('INSERT INTO reward_claims (match_id,user_id,server_id,pilot,token,xp,credits,created_at) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM server_robot_saves WHERE user_id=? AND server_id=? AND revision=?) AND NOT EXISTS (SELECT 1 FROM reward_claims WHERE match_id=?)').bind(claimedMatchId,userId,serverId,body.pilot,token,rewards?.xp||0,rewards?.credits||0,updatedAt,userId,serverId,body.revision,claimedMatchId),
    env.DB.prepare('UPDATE server_robot_saves SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND server_id=? AND revision=? AND EXISTS (SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)').bind(JSON.stringify(builds),updatedAt,userId,serverId,body.revision,claimedMatchId,token),
    env.DB.prepare('UPDATE match_history SET loot_claimed_at=? WHERE id=? AND user_id=? AND server_id=? AND EXISTS (SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)').bind(updatedAt,claimedMatchId,userId,serverId,claimedMatchId,token),
    env.DB.prepare(`INSERT INTO player_activity(id,user_id,category,title,detail,amount,server_id,pilot,occurred_at)
      SELECT ?,?,'loot','Equipment found',?,NULL,?,?,? WHERE EXISTS(SELECT 1 FROM reward_claims WHERE match_id=? AND token=?)
      ON CONFLICT(id) DO NOTHING`).bind('loot:'+claimedMatchId+':'+b.publicCharacterId,userId,itemDetail,serverId,body.pilot,updatedAt,claimedMatchId,token),
   ]);changed=results[1].meta.changes;
  }else{
   const result=await env.DB.prepare('UPDATE server_robot_saves SET payload = ?, revision = revision + 1, updated_at = ? WHERE user_id = ? AND server_id = ? AND revision = ?').bind(JSON.stringify(builds),updatedAt,userId,serverId,body.revision).run();changed=result.meta.changes;
  }
  if(!changed)return json({error:'Your save changed or this reward was already claimed. Reload the cloud version.'},409);
  await syncCurrentHallOfFame(env.DB,userId,serverId,builds,updatedAt);
  const activityTitle:Record<string,string>={buyVendor:'Purchased from trader',craft:'Crafted equipment',salvage:'Salvaged equipment',bankDeposit:'Deposited equipment',bankWithdraw:'Withdrew equipment',claim:'Claimed match loot',sell:'Sold equipment',discard:'Discarded equipment',equip:'Equipped item',equipOffhand:'Equipped offhand weapon',unequipOffhand:'Unequipped offhand weapon',unequip:'Unequipped item',enhance:'Enhanced equipment',endow:'Endowed equipment',socket:'Added socket',gem:'Changed socketed gem',repair:'Repaired equipment',enchant:'Enchanted equipment',temper:'Tempered equipment',transmute:'Transmuted equipment',saveLoadout:'Saved loadout',equipLoadout:'Equipped loadout',deleteLoadout:'Deleted loadout'};
  const title=outcome==='reborn'?'Robot reborn':outcome==='temper-failed'?'Tempering attempt failed':outcome==='transmute-failed'?'Transmutation attempt failed':outcome==='transmute-locked'?'Transmutation locked equipment':activityTitle[body.action];
  if(title)await recordActivity(userId,body.action==='sell'?'income':body.action==='buyVendor'?'economy':'equipment',title,`${itemName||body.name||'Equipment'} · ${b.name}${outcome?` · ${outcome}`:''}`,saleAmount,serverId,body.pilot);
  return json({...(body.selectedOnly===true?characterPayload(builds,body.pilot):{builds}),revision:row.revision+1,updatedAt,itemId:body.itemId??null,outcome,rewards,mission,materialsEarned,materialsSpent});
 }catch(error){return json({error:error instanceof Error?error.message:'Unable to update equipment.'},400);}
}
