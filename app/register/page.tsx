import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../chatgpt-auth';
import { getPlayerAccount } from '../../lib/player-account';
import PublicSiteHeader from '../public-site-header';
import RegisterForm from './register-form';
import '../portal.css';
import '../welcome.css';

export const dynamic = 'force-dynamic';

export default async function Register() {
  const user = await requireChatGPTUser('/register');
  let account;
  try { account = await getPlayerAccount(user.userId); }
  catch { return <div className="portal-shell portal-message"><h1>ACCOUNT SERVICE OFFLINE</h1><p>Please try again soon.</p><a href="/">RETURN HOME</a></div>; }
  if (account) redirect('/play');

  return <div className="portal-shell welcome-shell">
    <PublicSiteHeader />
    <main className="register-main">
      <div className="portal-eyebrow">ACCOUNT REGISTRATION / FINAL STEP</div>
      <h1>NAME YOUR<br /><em>PILOT.</em></h1>
      <p>You’re signed in as <strong>{user.email}</strong>. Choose a callsign for your IRONCLAD account. Each account can build three characters and share equipment through one bank. Registration is limited to one account per connection IP.</p>
      <RegisterForm />
    </main>
    <footer className="portal-footer"><span>IRONCLAD / PILOT REGISTRY</span><span>READY WHEN YOU ARE.</span></footer>
  </div>;
}
