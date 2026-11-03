import { redirect } from 'next/navigation';
import { requireChatGPTUser } from '../chatgpt-auth';
import { getPlayerAccount } from '../../lib/player-account';
import RegisterForm from './register-form';
import AccountActions from '../account-actions';
import '../portal.css';

export const dynamic = 'force-dynamic';

export default async function Register() {
  const user = await requireChatGPTUser('/register');
  let account;
  try { account = await getPlayerAccount(user.userId); }
  catch { return <div className="portal-shell portal-message"><h1>ACCOUNT SERVICE OFFLINE</h1><p>Please try again soon.</p><a href="/">RETURN HOME</a></div>; }
  if (account) redirect('/play');
  return <div className="portal-shell"><header className="portal-header"><a className="portal-brand" href="/home"><span>I</span> IRONCLAD <i>™</i></a><nav className="portal-header-right"><AccountActions userId={user.userId} className="portal-text-link" /></nav></header><main className="register-main"><div className="portal-eyebrow">ACCOUNT REGISTRATION / FINAL STEP</div><h1>NAME YOUR<br /><em>PILOT.</em></h1><p>You’re signed in as <strong>{user.email}</strong>. Choose a callsign for your IRONCLAD account. Each account can build three characters and share equipment through one bank. Registration is limited to one account per connection IP.</p><RegisterForm /></main><footer className="portal-footer"><span>IRONCLAD / PILOT REGISTRY</span><span>READY WHEN YOU ARE.</span></footer></div>;
}
