import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../chatgpt-auth';
import { getPlayerAccount } from '../../lib/player-account';
import PublicSiteHeader from '../public-site-header';
import RegisterForm from './register-form';
import '../portal.css';
import '../credentials.css';
import '../welcome.css';

export const dynamic = 'force-dynamic';

export default async function Register() {
  const user = await requireChatGPTUser('/register');
  let account;
  try { account = await getPlayerAccount(user.userId); }
  catch { return <div className="portal-shell portal-message"><h1>ACCOUNT SERVICE OFFLINE</h1><p>Please try again soon.</p><a href="/">RETURN HOME</a></div>; }
  if (account) redirect('/play');

  return <div className="portal-shell welcome-shell account-entry-shell">
    <PublicSiteHeader />
    <main className="welcome-main account-entry-main register-entry-main">
      <div className="welcome-hero-backdrop" aria-hidden="true" />
      <section className="welcome-copy welcome-story-panel account-entry-story">
        <div className="welcome-round-line"><span>PILOT REGISTRY</span><strong>FINAL STEP</strong></div>
        <div className="portal-eyebrow">IRONCLAD / ACCOUNT REGISTRATION</div>
        <h1>NAME YOUR<br /><em>PILOT.</em></h1>
        <p className="welcome-description">Your ChatGPT sign-in is connected. Choose a <strong>pilot callsign</strong> to enter Ironclad.</p>
        <p className="welcome-subcopy">One account can build up to three characters in each world and share equipment through its bank.</p>
        <div className="welcome-story-links"><a href="/hall-of-fame">VIEW HALL OF FAME</a></div>
      </section>
      <section className="welcome-access-panel account-entry-panel" aria-label="Finish account registration">
        <div className="welcome-access-accent" aria-hidden="true" />
        <div className="welcome-access-heading"><div><span>SECURE PILOT NETWORK</span><h2>CREATE PILOT</h2></div><i aria-hidden="true">◆</i></div>
        <p className="welcome-access-intro">Signed in as <strong>{user.email}</strong>. Registration is limited to one game account per connection IP.</p>
        <RegisterForm />
      </section>
    </main>
    <footer className="portal-footer"><span>IRONCLAD / PILOT REGISTRY</span><span>READY WHEN YOU ARE.</span></footer>
  </div>;
}
