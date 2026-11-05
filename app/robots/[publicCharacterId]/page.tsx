import { env } from 'cloudflare:workers';
import { readPublicRobotProfile } from '../../../lib/hall-of-fame';
import '../../portal.css';
import './robot-profile.css';

export const dynamic='force-dynamic';

export default async function PublicRobotProfile({params}:{params:Promise<{publicCharacterId:string}>}) {
  const {publicCharacterId}=await params;
  let robot:Awaited<ReturnType<typeof readPublicRobotProfile>>=null;
  try { if(env.DB)robot=await readPublicRobotProfile(env.DB,publicCharacterId); } catch(error) { console.error('Public robot profile read failed',error instanceof Error?error.message:'unknown'); }
  return <div className="portal-shell robot-profile-shell"><header className="portal-header"><a className="portal-brand" href="/home"><span>I</span> IRONCLAD <i>™</i></a><nav className="robot-profile-nav"><a href="/">HOME</a><a href="/hall-of-fame">HALL OF FAME</a><a href="/login">LOGIN</a></nav></header><main className="robot-profile-main">{robot?<>
    <div className="portal-eyebrow">IRONCLAD / PUBLIC ROBOT RECORD</div><div className="robot-profile-heading"><div><span>{robot.world.archived?'HISTORICAL RECORD':'ACTIVE ARENA RECORD'}</span><h1>{robot.name}</h1><p>{robot.frame} FRAME · {String(robot.archetype).toUpperCase()} ARCHETYPE</p></div><div className="robot-profile-bp"><span>TOTAL BATTLE POWER</span><strong>{robot.battlePower.toLocaleString()}</strong></div></div>
    <section className="robot-profile-grid" aria-label="Public robot statistics"><article><span>LEVEL</span><strong>{robot.level}</strong></article><article><span>REBIRTH</span><strong>{robot.rebirth} / 3</strong></article><article><span>WORLD</span><strong>{robot.world.type.toUpperCase()}</strong><small>{robot.world.type==='eternal'?'PERMANENT':`ROUND ${robot.world.round}`}</small></article><article><span>LAST VERIFIED</span><strong>{new Date(robot.calculatedAt).toLocaleDateString()}</strong><small>SERVER-CALCULATED</small></article></section>
    {robot.details&&<section className="robot-profile-details" aria-label="Equipped loadout and combat configuration">
      <div className="robot-profile-panel-heading"><span>01 / ACTIVE LOADOUT</span><h2>EQUIPPED COMPONENTS</h2><p>Only equipment currently worn by this robot is public. Backpack, bank, currencies and saved alternate loadouts are private.</p></div>
      <div className="robot-profile-equipment">{robot.details.equipment.map(({slot,item})=><article key={slot} className={item?'equipped':'empty'}>
        <div className="robot-profile-equipment-top"><span>{slot.toUpperCase()}</span>{item&&<b>{item.rarity}</b>}</div>
        {item?<><h3>{item.name}</h3><p>{item.origin} · RANK {item.rank??'—'} · +{item.enhancement??0} ENHANCED</p>
          <div className="robot-profile-item-values"><strong>{item.battlePower} BP</strong><small>ENDOWMENT +{item.endowment??0} · TRANSMUTATION {item.transmutations??0}/5</small></div>
          {item.set&&<small className="robot-profile-special">{item.set} SET</small>}{item.ability&&<small className="robot-profile-special">{item.ability}</small>}
          {item.affixes.length>0&&<ul className="robot-profile-affixes">{item.affixes.map((affix:{greater:boolean;tempered:boolean;type:string;value:number|null;modifier:string|null},index:number)=><li key={index}>{affix.greater?'★ ':''}{affix.tempered?'TEMPERED · ':''}{affix.type.replace(/([A-Z])/g,' $1').toUpperCase()} {affix.value??'—'}{affix.modifier==='percent'?'%':''}</li>)}</ul>}
          {item.gems.some(Boolean)&&<p className="robot-profile-gems">SOCKETS: {item.gems.map((gem:{type:string;rank:number|null}|null)=>gem?`${gem.type.toUpperCase()} R${gem.rank}`:'EMPTY').join(' / ')}</p>}
        </>:<p>NO COMPONENT EQUIPPED</p>}
      </article>)}</div>
      <div className="robot-profile-panel-heading"><span>02 / ROBOT CONFIGURATION</span><h2>ATTRIBUTES & SKILLS</h2></div>
      <div className="robot-profile-detail-columns"><div className="robot-profile-stats">{Object.entries(robot.details.attributes).map(([name,value])=><div key={name}><span>{name.toUpperCase()}</span><strong>{value??'—'}</strong></div>)}</div>
        <div className="robot-profile-abilities"><div><span>PASSIVE PROGRAM</span><strong>{robot.details.combat.passive}</strong></div><div><span>ACTIVE SKILL</span><strong>{robot.details.combat.skill}</strong></div></div></div>
      <p className="robot-profile-disclaimer">Attributes shown are allocated base attributes, not final derived combat totals. Public skills reflect the selected combat configuration.</p>
    </section>}
    {!robot.details&&<section className="robot-profile-world"><span>LOADOUT UNAVAILABLE</span><p>The historical or current character save could not be matched to this ranking record. Official ranking information remains available.</p></section>}
    <section className="robot-profile-world"><span>{robot.world.archived?'COMPLETED ROUND':'CURRENT WORLD'}</span><h2>{robot.world.name}</h2><p>This public profile displays equipped items and selected combat configuration when a matching save is available. Account information, unequipped inventory, bank contents, currencies and complete save data remain private.</p><a href={`/hall-of-fame?world=${robot.world.id}`}>VIEW WORLD RANKINGS →</a></section>
  </>:<section className="robot-profile-missing"><span>PUBLIC RECORD UNAVAILABLE</span><h1>ROBOT NOT FOUND.</h1><p>This robot is not eligible for public rankings or its identity is invalid.</p><a href="/hall-of-fame">RETURN TO HALL OF FAME</a></section>}</main><footer className="portal-footer"><span>IRONCLAD / PUBLIC COMBAT RECORD</span><span>SERVER VERIFIED</span></footer></div>;
}
