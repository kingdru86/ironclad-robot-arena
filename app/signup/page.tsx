import { env } from 'cloudflare:workers';
import { getChatGPTUser, chatGPTSignInPath } from '../chatgpt-auth';
import { getPlayerAccount } from '../../lib/player-account';
import PublicSiteHeader from '../public-site-header';
import SignupForm from './signup-form';
import '../portal.css';
import '../credentials.css';
import '../welcome.css';

export const dynamic = 'force-dynamic';

export default async function Signup() {
  const selfHosted = process.env.IRONCLAD_SELF_HOSTED === '1';
  const user = await getChatGPTUser();
  const account = user ? await getPlayerAccount(user.userId) : null;
  const linked = user && await env.DB?.prepare('SELECT user_id FROM player_credentials WHERE user_id=?').bind(user.userId).first();

  return <div className="portal-shell welcome-shell account-entry-shell">
    <PublicSiteHeader guestAction="login" />
    <main className="welcome-main account-entry-main">
      <div className="welcome-hero-backdrop" aria-hidden="true" />
      <section className="welcome-copy welcome-story-panel account-entry-story">
        <div className="welcome-round-line"><span>PILOT REGISTRY</span><strong>ONE ACCOUNT · THREE WORLDS</strong></div>
        <div className="portal-eyebrow">IRONCLAD / ACCOUNT ACCESS</div>
        <h1>{account ? <>LINK YOUR<br /><em>ACCOUNT.</em></> : <>BUILD YOUR<br /><em>LEGACY.</em></>}</h1>
        <p className="welcome-description">{account ? <>Add password sign-in to <strong>{account.callsign}</strong> and keep your existing characters and equipment together.</> : <>Create a pilot account, choose your robot, and <strong>forge a machine</strong> that can climb the Hall of Fame.</>}</p>
        <p className="welcome-subcopy">Your account can enter Seasonal, Blitz, and Eternal. Each world keeps its own characters and rankings.</p>
        <div className="welcome-story-links"><a href="/hall-of-fame">VIEW HALL OF FAME</a><a href="/actives">VIEW ACTIVE PILOTS</a></div>
      </section>
      <section className="welcome-access-panel account-entry-panel" aria-label="Pilot registration">
        <div className="welcome-access-accent" aria-hidden="true" />
        <div className="welcome-access-heading"><div><span>SECURE PILOT NETWORK</span><h2>{account ? 'LINK SIGN-IN' : 'REGISTER NOW'}</h2></div><i aria-hidden="true">◆</i></div>
        <p className="welcome-access-intro">{account ? 'Connect a username and password to your current game account.' : 'Register with a username, email, and password. One game account is allowed per connection.'}</p>
        {linked
          ? <div className="credentials-linked"><strong>PASSWORD SIGN-IN ALREADY LINKED</strong><a className="portal-primary" href="/play">CONTINUE PLAYING →</a></div>
          : <SignupForm defaultUsername={account?.callsign.toLowerCase() ?? ''} defaultEmail={user?.email ?? ''} linked={Boolean(account)} lockedEmail={Boolean(user)} />}
        <div className="welcome-provider-divider"><span>OR</span></div>
        {!selfHosted&&<a className="portal-secondary welcome-chatgpt-login" href={chatGPTSignInPath('/play')} target="_top">CONTINUE WITH CHATGPT →</a>}
        <div className="welcome-panel-links"><a href="/login">ALREADY HAVE AN ACCOUNT? SIGN IN</a></div>
      </section>
    </main>
    <footer className="portal-footer"><span>IRONCLAD / PILOT REGISTRY</span><span>BUILD · EXPLORE · FIGHT</span></footer>
  </div>;
}
