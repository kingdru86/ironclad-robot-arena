import AccountActions from './account-actions';
import { getChatGPTUser } from './chatgpt-auth';

type PublicSection = 'home' | 'hall' | 'actives';

export default async function PublicSiteHeader({
  current,
  guestAction = 'register',
}: {
  current?: PublicSection;
  guestAction?: 'register' | 'login';
}) {
  const user = await getChatGPTUser();

  return <header className="portal-header welcome-header public-site-header">
    <a className="portal-brand" href={user ? '/newspaper' : '/'} aria-label="Ironclad home">
      <span>I</span> IRONCLAD <i>™</i>
    </a>
    <nav className="welcome-nav" aria-label="Public navigation">
      <a className={current === 'home' ? 'is-current' : undefined} aria-current={current === 'home' ? 'page' : undefined} href="/">HOME</a>
      <a className={current === 'hall' ? 'is-current' : undefined} aria-current={current === 'hall' ? 'page' : undefined} href="/hall-of-fame">HOF</a>
      <a className={current === 'actives' ? 'is-current' : undefined} aria-current={current === 'actives' ? 'page' : undefined} href="/actives">ACTIVES</a>
    </nav>
    <div className="portal-header-right welcome-header-action">
      {user ? <>
        <a className="welcome-register" href="/play">ENTER ARENA</a>
        <AccountActions userId={user.userId} className="portal-text-link" />
      </> : guestAction === 'login'
        ? <a className="welcome-register" href="/login">SIGN IN</a>
        : <a className="welcome-register" href="/signup">REGISTER NOW</a>}
    </div>
  </header>;
}
