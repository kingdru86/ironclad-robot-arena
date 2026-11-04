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
    <section className="robot-profile-world"><span>{robot.world.archived?'COMPLETED ROUND':'CURRENT WORLD'}</span><h2>{robot.world.name}</h2><p>This public record contains ranking information only. Private account data, inventory contents, and save payloads are never exposed.</p><a href={`/hall-of-fame?world=${robot.world.id}`}>VIEW WORLD RANKINGS →</a></section>
  </>:<section className="robot-profile-missing"><span>PUBLIC RECORD UNAVAILABLE</span><h1>ROBOT NOT FOUND.</h1><p>This robot is not eligible for public rankings or its identity is invalid.</p><a href="/hall-of-fame">RETURN TO HALL OF FAME</a></section>}</main><footer className="portal-footer"><span>IRONCLAD / PUBLIC COMBAT RECORD</span><span>SERVER VERIFIED</span></footer></div>;
}
