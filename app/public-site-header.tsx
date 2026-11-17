import AccountActions from './account-actions';
import { getChatGPTUser } from './chatgpt-auth';
import SiteNav from './site-nav';

type SiteSection = 'home' | 'hall' | 'actives' | 'servers' | 'characters' | 'newspaper' | 'garage' | 'explore' | 'arena' | 'rivals' | 'manual' | 'admin';

const publicLinks = [
  { section: 'home', label: 'HOME', href: '/' },
  { section: 'hall', label: 'HOF', href: '/hall-of-fame' },
  { section: 'actives', label: 'ACTIVES', href: '/actives' },
] as const;
const selectionLinks = [
  { section: 'servers', label: 'SERVERS', href: '/servers' },
  { section: 'characters', label: 'CHARACTERS', href: '/characters' },
  { section: 'hall', label: 'HOF', href: '/hall-of-fame' },
  { section: 'actives', label: 'ACTIVES', href: '/actives' },
] as const;
const gameLinks = [
  { section: 'newspaper', label: 'NEWSPAPER', href: '/newspaper' },
  { section: 'garage', label: 'GARAGE', href: '/garage' },
  { section: 'explore', label: 'EXPLORE', href: '/explore' },
  { section: 'arena', label: 'ARENA', href: '/arena' },
  { section: 'rivals', label: 'RIVALS', href: '/rivals' },
  { section: 'manual', label: 'FIELD MANUAL', href: '/field-manual' },
  { section: 'servers', label: 'SERVERS', href: '/servers' },
  { section: 'characters', label: 'CHARACTERS', href: '/characters' },
  { section: 'hall', label: 'HOF', href: '/hall-of-fame' },
  { section: 'actives', label: 'ACTIVES', href: '/actives' },
] as const;

export default async function PublicSiteHeader({
  current,
  guestAction = 'register',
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
  const links = variant === 'selection' ? selectionLinks : variant === 'public' ? publicLinks : variant === 'admin' ? [...gameLinks, { section: 'admin', label: 'ADMIN', href: '/admin' }] : gameLinks;

  return <header className={`portal-header welcome-header public-site-header site-header-${variant}`} data-auth={user ? 'player' : 'guest'}>
    <a className="portal-brand" href={user ? '/newspaper' : '/'} aria-label="Ironclad home">
      <span>I</span> IRONCLAD <i>™</i>
    </a>
    <SiteNav links={links} current={current} inGame={variant === 'game'} />
    <div className="portal-header-right welcome-header-action">
      {user ? <>
        {variant === 'public' && <a className="welcome-register" href="/play">ENTER ARENA</a>}
        {callsign && <span className="site-pilot-label">PILOT / {callsign.toUpperCase()}</span>}
        <AccountActions userId={user.userId} className="portal-text-link" showAdmin={variant !== 'admin'} />
      </> : guestAction === 'login'
        ? <a className="welcome-register" href="/login">SIGN IN</a>
        : <a className="welcome-register" href="/signup">REGISTER NOW</a>}
    </div>
  </header>;
}
