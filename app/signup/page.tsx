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
  const user = await getChatGPTUser();
  const account = user ? await getPlayerAccount(user.userId) : null;
  const linked = user && await env.DB?.prepare('SELECT user_id FROM player_credentials WHERE user_id=?').bind(user.userId).first();

  return <div className="portal-shell welcome-shell">
    <PublicSiteHeader guestAction="login" />
    <main className="credentials-main">
      <div className="portal-eyebrow">IRONCLAD / PILOT REGISTRY</div>
      <h1>{account ? 'LINK YOUR' : 'CREATE YOUR'}<br/><em>ACCOUNT.</em></h1>
      <p>{account ? `Link password sign-in to ${account.callsign}. Your existing characters and equipment stay with this account.` : 'Register with a username, email, and password. One game account is allowed per connection.'}</p>
      {linked
        ? <div className="credentials-linked"><strong>PASSWORD SIGN-IN ALREADY LINKED</strong><a className="portal-primary" href="/play">CONTINUE PLAYING →</a></div>
        : <SignupForm defaultUsername={account?.callsign.toLowerCase() ?? ''} defaultEmail={user?.email ?? ''} linked={Boolean(account)} lockedEmail={Boolean(user)} />}
      <div className="credentials-divider"><span>OR</span></div>
      <a className="portal-secondary credentials-provider" href={chatGPTSignInPath('/play')} target="_top">CONTINUE WITH CHATGPT →</a>
    </main>
  </div>;
}
