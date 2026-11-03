import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../chatgpt-auth';
import AccountActions from '../account-actions';
import { getPlayerAccount } from '../../lib/player-account';
import { getPlayableServer } from '../../lib/servers';
import { getNewspaperActivity, type NewsEvent } from '../../lib/newspaper';
import { getPlayContext } from '../../lib/play-context';
import RememberLocation from '../remember-location';
import PresenceHeartbeat from '../presence-heartbeat';
import '../portal.css';
import './newspaper.css';

export const dynamic = 'force-dynamic';

function eventDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Recent'
    : date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function Activity({ event }: { event: NewsEvent }) {
  const mark = event.category === 'fight' ? '⚔' : event.category === 'income' ? '◇' : event.category === 'account' ? '◎' : '▣';
  return <li className="news-event">
    <span className={`news-event-mark ${event.category}`} aria-hidden="true">{mark}</span>
    <div className="news-event-content">
      <div className="news-event-meta">
        <span>{event.category}</span>
        <time dateTime={event.occurredAt}>{eventDate(event.occurredAt)}</time>
      </div>
      <h3>{event.title}</h3>
      <p>{event.detail}</p>
      {event.amount !== null && event.amount > 0 && <span className="news-event-amount">+{event.amount.toLocaleString()} silver</span>}
    </div>
  </li>;
}

export default async function Newspaper() {
  const user = await requireChatGPTUser('/newspaper');
  let account;
  let activity;
  try {
    account = await getPlayerAccount(user.userId);
    if (account?.serverId) activity = await getNewspaperActivity(user.userId, account.serverId);
  } catch {
    return <div className="portal-shell portal-message"><h1>DISPATCH UNAVAILABLE</h1><p>Your account news could not load. Please try again.</p><a href="/newspaper">RETRY</a></div>;
  }
  if (!account) redirect('/register');

  const server = await getPlayableServer(account.serverId);
  if (!server) redirect('/servers');
  const context = await getPlayContext(user.userId, server.id);
  if (!context) redirect('/characters');

  const events = activity?.events ?? [];
  const editionDate = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  return <div className="news-shell">
    <PresenceHeartbeat />
    <RememberLocation serverId={server.id} pilot={context.pilot} destination="newspaper" />

    <header className="news-topbar">
      <a className="portal-brand" href="/home"><span>I</span> IRONCLAD <i>™</i></a>
      <nav aria-label="Account navigation">
        <a href="/servers">SERVERS</a>
        <a href="/characters">CHARACTERS</a>
        <a className="current" href="/newspaper" aria-current="page">NEWSPAPER</a>
        <a href="/garage">GARAGE</a>
        <a href="/faq">FAQ</a>
        <AccountActions userId={user.userId} />
      </nav>
    </header>

    <main className="news-main">
      <div className="news-edition">
        <span>PRIVATE PILOT EDITION</span>
        <span>{server.name.toUpperCase()} / {editionDate.toUpperCase()}</span>
      </div>

      <section className="news-hero" aria-labelledby="news-title">
        <div>
          <p className="news-eyebrow">IRONCLAD / PERSONAL DISPATCH</p>
          <h1 id="news-title">THE IRONCLAD<br /><em>GAZETTE.</em></h1>
          <p className="news-description">Your fights, equipment activity, and account milestones in one place. This edition belongs to {account.callsign} alone.</p>
          <a className="news-enter" href="/garage">ENTER THE GARAGE <span aria-hidden="true">↗</span></a>
        </div>
        <div className="news-hero-seal" aria-hidden="true"><span>I</span><small>YOUR WORLD<br />YOUR RECORD</small></div>
      </section>

      <section className="news-overview" aria-label="Your recent activity summary">
        <div><span>RECENT FIGHTS</span><strong>{activity?.fightCount ?? 0}</strong></div>
        <div><span>RECORDED INCOME</span><strong>{activity?.income ? `${activity.income.toLocaleString()} silver` : '—'}</strong></div>
        <div><span>RECENT EVENTS</span><strong>{events.length}</strong></div>
      </section>

      <section className="news-ledger" aria-labelledby="ledger-title">
        <div className="news-section-heading">
          <div><span>PILOT LEDGER / {account.callsign.toUpperCase()}</span><h2 id="ledger-title">YOUR RECENT ACTIVITY</h2></div>
          <span className="news-private-badge">PRIVATE TO YOUR ACCOUNT</span>
        </div>
        {events.length
          ? <ol className="news-event-list">{events.map(event => <Activity key={event.id} event={event} />)}</ol>
          : <div className="news-empty"><strong>NO ACTIVITY YET</strong><p>Fight your first match or manage equipment in the Garage. Your activity will appear here.</p><a href="/garage">ENTER THE GARAGE →</a></div>}
        <p className="news-ledger-note">Only your activity is shown. Income appears after a recorded credit transaction; match results come from your saved fight history.</p>
      </section>
    </main>

    <footer className="portal-footer"><span>IRONCLAD / PERSONAL DISPATCH</span><span>YOUR WORLD. YOUR RECORD.</span></footer>
  </div>;
}
