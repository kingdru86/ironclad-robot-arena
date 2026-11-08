import { chatGPTSignInPath } from '../chatgpt-auth';
import '../portal.css';
import '../welcome.css';
import LoginForm from './login-form';

export const dynamic = 'force-dynamic';
export default async function Login({ searchParams }: { searchParams: Promise<{ return_to?: string }> }) {
  const returnTo = (await searchParams).return_to;
  let destination = '/play';
  if (returnTo?.startsWith('/') && !returnTo.startsWith('//')) {
    try { const url = new URL(returnTo, 'https://ironclad.local'); if (url.origin === 'https://ironclad.local' && !url.pathname.startsWith('/session/') && !['/login','/signup'].includes(url.pathname)) destination = `${url.pathname}${url.search}${url.hash}`; } catch { /* Keep the safe default. */ }
  }
  return <div className="portal-shell welcome-shell login-welcome-shell">
    <header className="portal-header welcome-header">
      <a className="portal-brand" href="/home"><span>I</span> IRONCLAD <i>™</i></a>
      <nav className="welcome-nav" aria-label="Public navigation">
        <a href="/">HOME</a><a href="/hall-of-fame">HOF</a><a href="/actives">ACTIVES</a>
      </nav>
      <div className="portal-header-right welcome-header-action"><a className="welcome-register" href="/signup">REGISTER NOW</a></div>
    </header>
    <main className="welcome-main welcome-login-layout login-welcome-main">
      <div className="welcome-hero-backdrop" aria-hidden="true" />
      <section className="welcome-copy welcome-story-panel login-story-panel">
        <div className="welcome-round-line"><span>PILOT NETWORK</span><strong>SECURE ARENA ACCESS</strong></div>
        <div className="welcome-countdown">SYSTEM ONLINE</div>
        <div className="portal-eyebrow">RETURN TO / IRONCLAD</div>
        <h1>ENTER THE<br/><em>ARENA.</em></h1>
        <p className="welcome-description"><strong>Your machine is waiting.</strong> Reconnect to your characters, equipment, world progress, and active combat operations.</p>
        <p className="welcome-subcopy">One account provides access to Seasonal, Blitz, and Eternal worlds. Your selected world and character remain separated and server-authoritative.</p>
        <div className="welcome-story-links"><a href="/hall-of-fame">VIEW HALL OF FAME</a><a href="/actives">VIEW ACTIVE PILOTS</a></div>
      </section>
      <aside className="welcome-access-panel" aria-label="Account login">
        <div className="welcome-access-accent" aria-hidden="true" />
        <div className="welcome-access-heading"><div><span>SECURE PILOT NETWORK</span><h2>ACCOUNT LOGIN</h2></div><i aria-hidden="true">◆</i></div>
        <p className="welcome-access-intro">Sign in with your game credentials or continue through your existing ChatGPT account.</p>
        <LoginForm destination={destination}/>
        <div className="welcome-connection"><span><b /> SYSTEM ONLINE</span><span>SECURE CONNECTION</span></div>
        <div className="welcome-provider-divider"><span>OR</span></div>
        <a className="portal-secondary welcome-chatgpt-login" href={chatGPTSignInPath(destination)} target="_top">CONTINUE WITH CHATGPT →</a>
        <div className="welcome-panel-links"><a href="/forgot-password">RECOVER ACCOUNT</a><a href="/signup">CREATE NEW PILOT</a></div>
      </aside>
    </main>
    <footer className="portal-footer"><span>IRONCLAD / SECURE PILOT ACCESS</span><span>THREE WORLDS · ONE ACCOUNT</span></footer>
  </div>;
}
