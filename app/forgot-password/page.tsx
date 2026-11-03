import { chatGPTSignInPath } from '../chatgpt-auth';
import '../portal.css';
import '../welcome.css';

export default function ForgotPassword() {
  return <div className="portal-shell recovery-shell">
    <header className="portal-header"><a className="portal-brand" href="/home"><span>I</span> IRONCLAD <i>™</i></a><a className="portal-text-link" href="/">← WELCOME</a></header>
    <main className="recovery-main">
      <div className="portal-eyebrow">ACCOUNT ACCESS / RECOVERY</div>
      <h1>RECOVER YOUR<br /><em>ACCESS.</em></h1>
      <p>ChatGPT-linked accounts can recover access through ChatGPT. Password-only account recovery is not available yet; keep your password manager entry safe.</p>
      <div className="recovery-actions">
        <a className="portal-primary" href={chatGPTSignInPath('/servers')} target="_top">OPEN LOGIN &amp; RECOVERY →</a>
        <a className="portal-secondary" href="/">RETURN HOME</a>
      </div>
      <p className="recovery-note">Your pilot, characters, equipment, bank, and activity remain tied to the same account after recovery.</p>
    </main>
    <footer className="portal-footer"><span>IRONCLAD / ACCOUNT RECOVERY</span><span>YOUR DATA REMAINS SAVED.</span></footer>
  </div>;
}
