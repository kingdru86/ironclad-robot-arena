import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../chatgpt-auth';
import PublicSiteHeader from '../public-site-header';
import { getPlayerAccount } from '../../lib/player-account';
import { getPlayableServer } from '../../lib/servers';
import { getNewspaperActivity, getServerAnnouncements, type NewsEvent } from '../../lib/newspaper';
import { getPlayContext } from '../../lib/play-context';
import { getServerSave } from '../../lib/server-saves';
import RememberLocation from '../remember-location';
import PresenceHeartbeat from '../presence-heartbeat';
import WorldTransmission from '../world-transmission';
import '../portal.css';
import '../welcome.css';
import './newspaper.css';

export const dynamic = 'force-dynamic';

function eventDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Recent'
    : date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function Activity({ event }: { event: NewsEvent }) {
  const isMoney = ['income', 'money', 'economy'].includes(event.category);
  const isXp=event.category==='xp',isLoot=event.category==='loot';
  const mark = isMoney ? '◇' : isXp?'✦':isLoot?'⬡':'⚔';
  return <li className="news-event">
    <span className={`news-event-mark ${isMoney ? 'income' : isXp?'xp':isLoot?'loot':'fight'}`} aria-hidden="true">{mark}</span>
    <div className="news-event-content">
      <div className="news-event-meta">
        <span>{event.category}</span>
        <time dateTime={event.occurredAt}>{eventDate(event.occurredAt)}</time>
      </div>
      <h3>{event.title}</h3>
      <p>{event.detail}</p>
      {event.amount !== null && event.amount !== 0 && <span className={`news-event-amount ${isXp?'xp':''} ${event.amount < 0 ? 'loss' : ''}`}>{event.amount > 0 ? '+' : ''}{event.amount.toLocaleString()} {event.unit||'silver'}</span>}
    </div>
  </li>;
}

export default async function Newspaper() {
  const user = await requireChatGPTUser('/newspaper');
  let account;
  try {
    account = await getPlayerAccount(user.userId);
  } catch {
    return <div className="portal-shell portal-message"><h1>DISPATCH UNAVAILABLE</h1><p>Your account news could not load. Please try again.</p><a href="/newspaper">RETRY</a></div>;
  }
  if (!account) redirect('/register');

  const server = await getPlayableServer(account.serverId);
  if (!server) redirect('/servers');
  const context = await getPlayContext(user.userId, server.id);
  if (!context) redirect('/characters');

  let activity;
  let announcements;
  let save;
  let selectedCharacter: unknown = null;
  try {
    [announcements, save] = await Promise.all([
      getServerAnnouncements(server.id),
      getServerSave(user.userId, server.id),
    ]);
    const build = save?.payload ? JSON.parse(save.payload)?.[context.pilot] : null;
    selectedCharacter = build?.name;
    activity = await getNewspaperActivity(user.userId, server.id, context.pilot, typeof build?.createdAt === 'string' ? build.createdAt : null, typeof build?.publicCharacterId === 'string' ? build.publicCharacterId : null);
  } catch {
    return <div className="portal-shell portal-message"><h1>DISPATCH UNAVAILABLE</h1><p>Your newspaper could not load. Please try again.</p><a href="/newspaper">RETRY</a></div>;
  }
  const characterName = typeof selectedCharacter === 'string' ? selectedCharacter : `CHARACTER ${context.pilot + 1}`;
  const events = activity?.events ?? [];
  const editionDate = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  return <div className="news-shell">
    <PresenceHeartbeat /><WorldTransmission serverId={server.id} />
    <RememberLocation serverId={server.id} pilot={context.pilot} destination="newspaper" />

    <PublicSiteHeader variant="game" current="newspaper" userId={user.userId} callsign={account.callsign} />

    <main className="news-main">
      <div className="news-edition">
        <span>{characterName.toUpperCase()} / PERSONAL EDITION</span>
        <span>{server.name.toUpperCase()} / {editionDate.toUpperCase()}</span>
      </div>

      <section className="news-hero" aria-labelledby="news-title">
        <div>
          <p className="news-eyebrow">IRONCLAD / PERSONAL DISPATCH</p>
          <h1 id="news-title">THE IRONCLAD<br /><em>GAZETTE.</em></h1>
          <p className="news-description">Recent server updates beside {characterName}’s battles, XP, silver and equipment rewards. Other characters’ activity stays in their own editions.</p>
          <a className="news-enter" href="/garage">ENTER THE GARAGE <span aria-hidden="true">↗</span></a>
        </div>
        <div className="news-hero-seal" aria-hidden="true"><span>I</span><small>YOUR WORLD<br />YOUR RECORD</small></div>
      </section>

      <section className="news-overview" aria-label="Your recent activity summary">
        <div><span>RECENT FIGHTS</span><strong>{activity?.fightCount ?? 0}</strong></div>
        <div><span>NET SILVER CHANGE</span><strong>{activity?.income ? `${activity.income > 0 ? '+' : ''}${activity.income.toLocaleString()} silver` : '—'}</strong></div>
        <div><span>RECENT EVENTS</span><strong>{events.length}</strong></div>
      </section>

      <div className="news-columns">
        <section className="news-announcements" aria-labelledby="announcements-title">
          <div className="news-section-heading"><div><span>{server.name.toUpperCase()} / BULLETIN</span><h2 id="announcements-title">SERVER ANNOUNCEMENTS</h2></div></div>
          {announcements.length ? <ol className="news-announcement-list">{announcements.map(announcement => <li key={announcement.id}>
            <div className="news-event-meta"><span>{announcement.serverId ? server.name : 'ALL WORLDS'}</span><time dateTime={announcement.publishedAt}>{eventDate(announcement.publishedAt)}</time></div>
            <h3>{announcement.title}</h3><p>{announcement.body}</p>
          </li>)}</ol> : <div className="news-empty"><strong>NO ANNOUNCEMENTS</strong><p>Server updates will appear here when published.</p></div>}
        </section>
        <section className="news-ledger" aria-labelledby="ledger-title">
          <div className="news-section-heading"><div><span>CHARACTER LEDGER / {characterName.toUpperCase()}</span><h2 id="ledger-title">YOUR RECENT ACTIVITY</h2></div></div>
          {events.length
            ? <ol className="news-event-list">{events.map(event => <Activity key={event.id} event={event} />)}</ol>
            : <div className="news-empty"><strong>NO RECENT ACTIVITY YET</strong><p>Finish a battle or claim rewards to start this character’s activity record.</p><a href="/garage">ENTER THE GARAGE →</a></div>}
          <p className="news-ledger-note">Only {characterName}’s battle outcomes, claimed XP and equipment, and recorded silver changes appear here. Equipment management stays in the administrative activity log.</p>
        </section>
      </div>
    </main>

    <footer className="portal-footer"><span>IRONCLAD / PERSONAL DISPATCH</span><span>YOUR WORLD. YOUR RECORD.</span></footer>
  </div>;
}
