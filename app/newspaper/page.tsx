import { redirect } from 'next/navigation';
import { chatGPTSignOutPath, requireChatGPTUser } from '../chatgpt-auth';
import { getPlayerAccount } from '../../lib/player-account';
import { getPlayableServer as getServer } from '../../lib/servers';
import { isAdministrator } from '../../lib/admin';
import { getNewspaperActivity, type NewsEvent } from '../../lib/newspaper';
import { getPlayContext } from '../../lib/play-context';
import RememberLocation from '../remember-location';
import PresenceHeartbeat from '../presence-heartbeat';
import '../portal.css';
import './newspaper.css';

export const dynamic = 'force-dynamic';

const announcements = [
  { tag: 'SERVER GATEWAY', title: 'Choose Your Front', body: 'Select a server before reading your account dispatch. New fight results carry your chosen server identity.' },
  { tag: 'EXPLORE', title: 'The District Opens Its Gates', body: 'The Bank now holds spare equipment across all three characters. Blacksmith, Gemworks, Trader’s Shop, Bounty Board, and Arena Gate are on the district map.' },
  { tag: 'ENEMY HUNT', title: 'Six Threat Levels Await', body: 'Regular, Elite, Enhanced, Boss, Uber Boss, and World Boss encounters are available from the Bounty Board.' },
];

function eventDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'RECENT' : date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).toUpperCase();
}

function Activity({ event }: { event: NewsEvent }) {
  return <li className="news-event"><span className={`news-event-mark ${event.category}`} aria-hidden="true">{event.category === 'fight' ? '⚔' : event.category === 'income' ? '◇' : event.category === 'account' ? '◎' : '▣'}</span><div><div className="news-event-head"><span>{event.category.toUpperCase()}</span><time dateTime={event.occurredAt}>{eventDate(event.occurredAt)}</time></div><strong>{event.title}</strong><p>{event.detail}</p>{event.amount !== null && event.amount > 0 && <small>+{event.amount.toLocaleString()} SILVER</small>}</div></li>;
}

export default async function Newspaper() {
  const user = await requireChatGPTUser('/newspaper');
  let account;
  let activity;
  try { account = await getPlayerAccount(user.userId); if (account?.serverId) activity = await getNewspaperActivity(user.userId, account.serverId); }
  catch { return <div className="portal-shell portal-message"><h1>THE PRESS IS OFFLINE</h1><p>Your account news could not load. Please try again.</p><a href="/newspaper">RETRY</a></div>; }
  if (!account) redirect('/register');
  const server = await getServer(account.serverId);
  if (!server) redirect('/servers');
  const context=await getPlayContext(user.userId,server.id);if(!context)redirect('/characters');
  const admin = isAdministrator(user.userId);
  const events = activity?.events ?? [];
  return <div className="news-shell"><PresenceHeartbeat /><RememberLocation serverId={server.id} pilot={context.pilot} destination="newspaper" />
    <header className="news-topbar"><a className="portal-brand" href="/"><span>I</span> IRONCLAD <i>™</i></a><nav aria-label="Account navigation"><a href="/servers">SERVER: {server.name.toUpperCase()}</a><a href="/characters">SWITCH CHARACTER</a><a className="current" href="/newspaper">NEWSPAPER</a><a href="/garage">GARAGE</a><a href="/faq">FAQ</a>{admin && <a href="/admin">ADMIN</a>}<a href={chatGPTSignOutPath('/')} target="_top">SIGN OUT</a></nav></header>
    <main className="news-paper"><div className="news-kicker"><span>IRONCLAD / {server.name.toUpperCase()} EDITION</span><span>{new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase()}</span><span>PILOT {account.callsign.toUpperCase()}</span></div>
      <div className="news-masthead"><div className="news-mast-icon">I</div><div><p>THE OFFICIAL ARENA DISPATCH</p><h1>THE IRONCLAD GAZETTE</h1></div><div className="news-mast-line" /></div>
      <div className="news-lead"><div><span className="news-overline">TODAY'S EDITION / YOUR WORLD</span><h2>THE ARENA<br /><em>NEVER SLEEPS.</em></h2><p>Announcements from the district and a running record of what your pilot has done.</p></div><a className="news-enter" href="/garage">ENTER THE GARAGE <b>↗</b></a></div>
      <div className="news-stats"><div><span>RECENT FIGHTS</span><strong>{activity?.fightCount ?? 0}</strong></div><div><span>RECENT RECORDED INCOME</span><strong>{activity?.income ? `${activity.income.toLocaleString()} SILVER` : '—'}</strong></div><div><span>ACCOUNT EVENTS</span><strong>{events.length}</strong></div></div>
      <div className="news-columns"><section className="news-announcements"><div className="news-section-heading"><span>01 / DISTRICT BULLETIN</span><h3>RECENT ANNOUNCEMENTS</h3></div><article className="news-feature"><span>{announcements[0].tag}</span><h4>{announcements[0].title}</h4><p>{announcements[0].body}</p><a href="/garage">GO TO GARAGE ↗</a></article><div className="news-briefs">{announcements.slice(1).map(article => <article key={article.title}><span>{article.tag}</span><h4>{article.title}</h4><p>{article.body}</p></article>)}</div></section>
        <section className="news-activity"><div className="news-section-heading"><span>02 / PILOT LEDGER</span><h3>YOUR RECENT ACTIVITY</h3></div>{events.length ? <ol>{events.map(event => <Activity key={event.id} event={event} />)}</ol> : <div className="news-empty"><span>NO ACTIVITY YET</span><p>Fight your first match or manage equipment in the Garage. Your activity will appear here.</p><a href="/garage">ENTER THE GARAGE →</a></div>}<p className="news-ledger-note">Income appears when a real credit transaction is recorded. Match results come from your saved fight history.</p></section></div>
    </main><footer className="portal-footer"><span>IRONCLAD / THE OFFICIAL ARENA DISPATCH</span><span>YOUR WORLD. YOUR RECORD.</span></footer>
  </div>;
}
