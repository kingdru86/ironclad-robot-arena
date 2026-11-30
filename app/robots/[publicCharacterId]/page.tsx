import { env } from 'cloudflare:workers';
import { readPublicRobotProfile } from '../../../lib/hall-of-fame';
import PublicSiteHeader from '../../public-site-header';
import '../../portal.css';
import '../../public-player-nav.css';
import '../../welcome.css';
import './robot-profile.css';

export const dynamic='force-dynamic';

const number=(value:number|null|undefined,digits=0)=>value===null||value===undefined?'—':Number(value.toFixed(digits)).toLocaleString();
const percent=(value:number|null|undefined)=>value===null||value===undefined?'—':`${(value*100).toFixed(1)}%`;
function StatGroup({title,rows}:{title:string;rows:[string,string|number][]}) {
  return <article><h3>{title}</h3>{rows.map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</article>;
}

export default async function PublicRobotProfile({params}:{params:Promise<{publicCharacterId:string}>}) {
  const {publicCharacterId}=await params;
  let robot:Awaited<ReturnType<typeof readPublicRobotProfile>>=null;
  try { if(env.DB)robot=await readPublicRobotProfile(env.DB,publicCharacterId); } catch(error) { console.error('Public robot profile read failed',error instanceof Error?error.message:'unknown'); }
  return <div className="portal-shell robot-profile-shell"><PublicSiteHeader current="hall" /><main className="robot-profile-main">{robot?<>
    <div className="portal-eyebrow">IRONCLAD / PUBLIC ROBOT RECORD</div><div className="robot-profile-heading"><div><span>{robot.isAi?'AI PILOT':robot.world.archived?'HISTORICAL RECORD':'ACTIVE ARENA RECORD'}</span><h1>{robot.name}</h1><p>{robot.frame} FRAME · {(robot.details?.className??String(robot.archetype)).toUpperCase()} CLASS</p></div><div className="robot-profile-bp"><span>TOTAL BATTLE POWER</span><strong>{robot.battlePower.toLocaleString()}</strong></div></div>
    <section className="robot-profile-grid" aria-label="Public robot statistics"><article><span>{robot.isAi?'PILOT TYPE':'PILOT CELL #'}</span><strong>{robot.isAi?'AI':robot.cellNumber ?? '—'}</strong><small>{robot.isAi?'AUTOMATED WORLD PILOT':'SEVEN-DIGIT ACCOUNT ID'}</small></article><article><span>WORLD RANK</span><strong>#{robot.worldRank.toLocaleString()}</strong><small>TOTAL BATTLE POWER</small></article><article><span>LEVEL</span><strong>{robot.level}</strong></article><article><span>REBIRTH</span><strong>{robot.rebirth} / 3</strong></article><article><span>WORLD</span><strong>{robot.world.type.toUpperCase()}</strong><small>{robot.world.type==='eternal'?'PERMANENT':`ROUND ${robot.world.round}`}</small></article><article><span>LAST VERIFIED</span><strong>{new Date(robot.calculatedAt).toLocaleDateString()}</strong><small>SERVER-CALCULATED</small></article></section>
    {robot.combatRecord&&<section className="robot-profile-record" aria-label="Verified PvE combat record"><div className="robot-profile-panel-heading"><span>VERIFIED PVE / CHARACTER RECORD</span><h2>COMBAT MASTERY</h2></div><div className="robot-profile-record-grid"><article><span>ENCOUNTERS</span><strong>{robot.combatRecord.encounters.toLocaleString()}</strong></article><article><span>WIN / LOSS / DRAW</span><strong>{robot.combatRecord.wins} / {robot.combatRecord.losses} / {robot.combatRecord.draws}</strong></article><article><span>TOTAL DAMAGE</span><strong>{robot.combatRecord.totalDamage===null?'—':Math.round(robot.combatRecord.totalDamage).toLocaleString()}</strong></article><article><span>FASTEST VICTORY</span><strong>{robot.combatRecord.fastestVictory===null?'—':`${robot.combatRecord.fastestVictory.toFixed(1)}s`}</strong></article></div><div className="robot-profile-mastery">{Object.entries(robot.combatRecord.tierKills).map(([tier,kills])=><div key={tier}><span>{tier.toUpperCase()}</span><strong>{kills}</strong></div>)}</div></section>}
    {robot.details&&<section className="robot-profile-details" aria-label="Equipped loadout and combat configuration">
      {robot.details.powerBreakdown&&<><div className="robot-profile-panel-heading"><span>01 / CANONICAL RANKING VALUE</span><h2>BATTLE POWER BREAKDOWN</h2><p>Each value is calculated on the server from this robot&apos;s current progression and equipped components.</p></div>
      <div className="robot-profile-power-grid">{([['LEVEL',robot.details.powerBreakdown.level],['REBIRTH',robot.details.powerBreakdown.rebirth],['RARITY',robot.details.powerBreakdown.rarity],['ENHANCEMENT',robot.details.powerBreakdown.enhancement],['SOCKETS',robot.details.powerBreakdown.sockets],['GREATER AFFIXES',robot.details.powerBreakdown.greaterAffixes],['GEMS',robot.details.powerBreakdown.gems],['SETS',robot.details.powerBreakdown.sets]] as const).map(([label,value])=><article key={label}><span>{label}</span><strong>+{value??'—'}</strong></article>)}</div></>}
      <div className="robot-profile-panel-heading"><span>02 / ACTIVE LOADOUT</span><h2>EQUIPPED COMPONENTS</h2><p>Only equipment currently worn by this robot is public. Backpack, bank, currencies and saved alternate loadouts are private.</p></div>
      <div className="robot-profile-equipment">{robot.details.equipment.map(({slot,item})=><article key={slot} className={item?`equipped rarity-${item.rarity.toLowerCase()}`:'empty'}>
        <div className="robot-profile-equipment-top"><span>{slot.toUpperCase()}</span>{item&&<b>{item.rarity}</b>}</div>
        {item?<><h3>{item.name}</h3><p>{item.origin} · RANK {item.rank??'—'} · +{item.enhancement??0} ENHANCED</p>
          <div className="robot-profile-item-values"><strong>{item.battlePower} BP</strong><small>ENDOWMENT +{item.endowment??0} · TRANSMUTATION {item.transmutations??0}/5</small></div>
          {item.base&&<p className="robot-profile-base-stat">{item.base.value??'—'} {item.base.type}</p>}
          {item.set&&<small className="robot-profile-special">{item.set} SET</small>}{item.ability&&<small className="robot-profile-special">{item.ability}</small>}
          {item.affixes.length>0&&<ul className="robot-profile-affixes">{item.affixes.map((affix:{greater:boolean;tempered:boolean;name:string;value:number|null;unit:string},index:number)=><li key={index}>{affix.greater?'★ ':''}{affix.tempered?'TEMPERED · ':''}{affix.name.toUpperCase()} +{affix.value??'—'}{affix.unit}</li>)}</ul>}
          {item.gems.some(Boolean)&&<p className="robot-profile-gems">SOCKETS: {item.gems.map((gem:{name:string;rank:number|null}|null)=>gem?`${gem.name.toUpperCase()} R${gem.rank}`:'EMPTY').join(' / ')}</p>}
          <p className="robot-profile-durability">DURABILITY {item.durability??'—'} / 100</p>
        </>:<p>NO COMPONENT EQUIPPED</p>}
      </article>)}</div>
      {robot.details.stats&&<><div className="robot-profile-panel-heading"><span>03 / SERVER-DERIVED PERFORMANCE</span><h2>COMBAT STAT SHEET</h2><p>Calculated from this robot&apos;s current level, rebirth, attributes, combat program, and equipped components using the same active combat engine as the Garage.</p></div>
      <div className="robot-profile-combat-grid">
        <StatGroup title="CORE" rows={[["Maximum Life",number(robot.details.stats.core.maximumLife)],["Toughness",number(robot.details.stats.core.toughness)],["Armor",number(robot.details.stats.core.armor)],["Movement Speed",number(robot.details.stats.core.movementSpeed,1)],["Maximum Energy",number(robot.details.stats.core.maximumEnergy)]]}/>
        <StatGroup title="OFFENSE" rows={[["Attack Damage",number(robot.details.stats.offense.attackDamage)],["Attack Type",robot.details.stats.offense.attackType],["Attack Interval",`${number(robot.details.stats.offense.attackInterval,3)}s`],["Critical Chance",percent(robot.details.stats.offense.criticalChance)],["Critical Damage",percent(robot.details.stats.offense.criticalDamage)],["Overpower Bonus",percent(robot.details.stats.offense.overpowerBonus)]]}/>
        <StatGroup title="DEFENSE" rows={[["Physical Reduction",percent(robot.details.stats.defense.physicalReduction)],["Dodge Chance",percent(robot.details.stats.defense.dodgeChance)],["Block Chance",percent(robot.details.stats.defense.blockChance)],...Object.entries(robot.details.stats.defense.resistances).map(([type,value])=>[`${type[0].toUpperCase()}${type.slice(1)} Resistance`,percent(value)] as [string,string])]}/>
        <StatGroup title="RECOVERY & UTILITY" rows={[["Energy Regeneration",`${number(robot.details.stats.recovery.energyRegeneration,1)}/s`],["Cooldown Reduction",percent(robot.details.stats.recovery.cooldownReduction)],["Energy Cost Reduction",percent(robot.details.stats.recovery.energyCostReduction)],["Healing Bonus",percent(robot.details.stats.recovery.healingBonus)],["Life on Hit",number(robot.details.stats.recovery.lifeOnHit,1)],["Life on Kill",number(robot.details.stats.recovery.lifeOnKill,1)]]}/>
      </div></>}
      <div className="robot-profile-panel-heading"><span>04 / ROBOT CONFIGURATION</span><h2>{robot.details.className.toUpperCase()} · ATTRIBUTES & SKILLS</h2></div>
      <div className="robot-profile-detail-columns"><div className="robot-profile-stats">{Object.entries(robot.details.attributes).map(([name,value])=><div key={name}><span>{name.toUpperCase()}</span><strong>{value??'—'}</strong></div>)}</div>
        <div className="robot-profile-abilities"><div><span>PASSIVE PROGRAM</span><strong>{robot.details.combat.passive}</strong></div><div><span>ACTIVE SKILL</span><strong>{robot.details.combat.skill}</strong></div></div></div>
      <p className="robot-profile-disclaimer">Allocated attributes are shown separately from final combat totals. Public skills reflect the selected combat configuration.</p>
    </section>}
    {!robot.details&&<section className="robot-profile-world"><span>LOADOUT UNAVAILABLE</span><p>The historical or current character save could not be matched to this ranking record. Official ranking information remains available.</p></section>}
    <section className="robot-profile-world"><span>{robot.world.archived?'COMPLETED ROUND':'CURRENT WORLD'}</span><h2>{robot.world.name}</h2><p>This public profile displays equipped items and selected combat configuration when a matching save is available. Account information, unequipped inventory, bank contents, currencies and complete save data remain private.</p><a href={`/hall-of-fame?world=${robot.world.id}`}>VIEW WORLD RANKINGS →</a></section>
  </>:<section className="robot-profile-missing"><span>PUBLIC RECORD UNAVAILABLE</span><h1>ROBOT NOT FOUND.</h1><p>This robot is not eligible for public rankings or its identity is invalid.</p><a href="/hall-of-fame">RETURN TO HALL OF FAME</a></section>}</main><footer className="portal-footer"><span>IRONCLAD / PUBLIC COMBAT RECORD</span><span>SERVER VERIFIED</span></footer></div>;
}
