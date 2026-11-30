import AccountActions from './account-actions';
import { getChatGPTUser } from './chatgpt-auth';
import SiteNav from './site-nav';

type SiteSection = 'home' | 'hall' | 'actives' | 'servers' | 'characters' | 'newspaper' | 'garage' | 'explore' | 'arena' | 'rivals' | 'manual' | 'admin';

const publicLinks = [
  { section: 'home', label: 'HOME', href: '/' },
  { section: 'hall', label: 'HOF', href: '/hall-of-fame' },
  { section: 'actives', label: 'ACTIVES', href: '/actives' },
] as const;
const gameLinks = [
  { section: 'newspaper', label: 'NEWSPAPER', href: '/newspaper' },
  { section: 'garage', label: 'GARAGE', href: '/garage' },
  { section: 'explore', label: 'EXPLORE', href: '/explore' },
  { section: 'hall', label: 'HOF', href: '/hall-of-fame' },
  { section: 'actives', label: 'ACTIVES', href: '/actives' },
] as const;

export default async function PublicSiteHeader({
  current,
  variant = 'public',
  userId,
  callsign,
}: {
  current?: SiteSection;
  guestAction?: 'register' | 'login';
  variant?: 'public' | 'selection' | 'game' | 'admin';
  userId?: string;
  callsign?: string;
}) {
  const user = userId ? { userId } : await getChatGPTUser();
  const headerVariant = user ? 'game' : variant;
  const links = user ? gameLinks : publicLinks;

  return <header className={`portal-header welcome-header public-site-header site-header-${headerVariant}`} data-auth={user ? 'player' : 'guest'}>
    <a className="portal-brand" href={user ? '/newspaper' : '/'} aria-label="Ironclad home">
      <span>I</span> IRONCLAD <i>™</i>
    </a>
    <SiteNav links={links} current={current} inGame={headerVariant === 'game'} />
    <div className="portal-header-right welcome-header-action">
      {user ? <>
        {callsign && <span className="site-pilot-label">PILOT / {callsign.toUpperCase()}</span>}
        <details className="site-account-menu"><summary>ACCOUNT</summary><nav aria-label="Account and help">
          <a href="/servers">SWITCH WORLD</a><a href="/characters">SWITCH ROBOT</a><a href="/field-manual">FIELD MANUAL</a>
          <AccountActions userId={user.userId} />
        </nav></details>
      </> : <nav className="site-guest-actions" aria-label="Account access">
        <a className="welcome-login" href="/login">LOGIN</a>
        <a className="welcome-register" href="/signup">REGISTER NOW</a>
      </nav>}
    </div>
  </header>;
}
