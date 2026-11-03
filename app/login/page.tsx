import { chatGPTSignInPath } from '../chatgpt-auth';
import '../portal.css';
import '../credentials.css';
import LoginForm from './login-form';

export const dynamic = 'force-dynamic';
export default async function Login({ searchParams }: { searchParams: Promise<{ return_to?: string }> }) {
  const returnTo = (await searchParams).return_to;
  let destination = '/play';
  if (returnTo?.startsWith('/') && !returnTo.startsWith('//')) {
    try { const url = new URL(returnTo, 'https://ironclad.local'); if (url.origin === 'https://ironclad.local' && !url.pathname.startsWith('/session/') && !['/login','/signup'].includes(url.pathname)) destination = `${url.pathname}${url.search}${url.hash}`; } catch { /* Keep the safe default. */ }
  }
  return <div className="portal-shell"><header className="portal-header"><a className="portal-brand" href="/home"><span>I</span> IRONCLAD</a></header><main className="credentials-main"><div className="portal-eyebrow">IRONCLAD / ACCOUNT ACCESS</div><h1>ENTER THE<br/><em>ARENA.</em></h1><p>Sign in with your game credentials or continue with your ChatGPT account.</p><LoginForm destination={destination}/><div className="credentials-divider"><span>OR</span></div><a className="portal-secondary credentials-provider" href={chatGPTSignInPath(destination)} target="_top">CONTINUE WITH CHATGPT →</a><p className="credentials-foot">New pilot? <a href="/signup">Create an account</a></p></main></div>;
}
