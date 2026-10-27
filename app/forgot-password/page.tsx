import { chatGPTSignInPath } from '../chatgpt-auth';
import '../portal.css';
import '../welcome.css';

export default function ForgotPassword() {
  return <div className="portal-shell recovery-shell">
    <header className="portal-header"><a className="portal-brand" href="/"><span>I</span> IRONCLAD <i>™</i></a><a className="portal-text-link" href="/">← WELCOME</a></header>
    <main className="recovery-main">
      <div className="portal-eyebrow">ACCOUNT ACCESS / RECOVERY</div>
      <h1>RECOVER YOUR<br /><em>ACCESS.</em></h1>
      <p>IRONCLAD uses your ChatGPT account for secure login. Open the login screen and use its password recovery option for your account.</p>
      <div className="recovery-actions">
        <a className="portal-primary" href={chatGPTSignInPath('/servers')} target="_top">OPEN LOGIN &amp; RECOVERY →</a>
        <a className="portal-secondary" href="/">RETURN HOME</a>
      </div>
      <p className="recovery-note">Your pilot, characters, equipment, bank, and activity remain tied to the same account after recovery.</p>
    </main>
    <footer className="portal-footer"><span>IRONCLAD / ACCOUNT RECOVERY</span><span>YOUR DATA REMAINS SAVED.</span></footer>
  </div>;
}
