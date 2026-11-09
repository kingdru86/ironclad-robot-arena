import { chatGPTSignInPath } from '../chatgpt-auth';
import PublicSiteHeader from '../public-site-header';
import '../portal.css';
import '../credentials.css';
import '../welcome.css';

export default function ForgotPassword() {
  return <div className="portal-shell welcome-shell account-entry-shell">
    <PublicSiteHeader guestAction="login" />
    <main className="welcome-main account-entry-main register-entry-main">
      <div className="welcome-hero-backdrop" aria-hidden="true" />
      <section className="welcome-copy welcome-story-panel account-entry-story">
        <div className="welcome-round-line"><span>PILOT NETWORK</span><strong>ACCOUNT ACCESS</strong></div>
        <div className="portal-eyebrow">IRONCLAD / ACCESS RECOVERY</div>
        <h1>RETURN TO<br /><em>THE ARENA.</em></h1>
        <p className="welcome-description">Your pilot, robots, and equipment remain tied to <strong>your game account</strong>.</p>
        <p className="welcome-subcopy">Choose the sign-in method you used to create your account. Your saved progress will load after you reconnect.</p>
        <div className="welcome-story-links"><a href="/hall-of-fame">VIEW HALL OF FAME</a><a href="/">RETURN HOME</a></div>
      </section>
      <section className="welcome-access-panel account-entry-panel" aria-label="Account recovery options">
        <div className="welcome-access-accent" aria-hidden="true" />
        <div className="welcome-access-heading"><div><span>SECURE PILOT NETWORK</span><h2>RECOVER ACCESS</h2></div><i aria-hidden="true">◆</i></div>
        <p className="welcome-access-intro">ChatGPT-linked pilots can use their ChatGPT account to sign in again.</p>
        <a className="portal-primary account-entry-action" href={chatGPTSignInPath('/play')} target="_top">CONTINUE WITH CHATGPT →</a>
        <div className="welcome-provider-divider"><span>OR</span></div>
        <p className="account-entry-note">Password reset for username and email accounts is not available yet. If you still know your password, use the sign-in page.</p>
        <a className="portal-secondary welcome-chatgpt-login" href="/login">RETURN TO SIGN IN →</a>
      </section>
    </main>
    <footer className="portal-footer"><span>IRONCLAD / ACCOUNT RECOVERY</span><span>YOUR DATA REMAINS SAVED.</span></footer>
  </div>;
}
