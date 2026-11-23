'use client';

import { useEffect, useState, type MouseEvent } from 'react';
import { gameDestinations } from '../lib/game-destinations';

type Link = { section: string; label: string; href: string };

export default function SiteNav({ links, current, inGame = false }: { links: readonly Link[]; current?: string; inGame?: boolean }) {
  const [active, setActive] = useState(current);

  useEffect(() => {
    const update = () => {
      const path = window.location.pathname;
      setActive(links.find(link => link.href === path)?.section ?? (inGame && gameDestinations[path.slice(1)] ? 'explore' : undefined));
    };
    window.addEventListener('popstate', update);
    window.addEventListener('ironclad:site-navigation', update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener('ironclad:site-navigation', update);
    };
  }, [links, current, inGame]);

  const navigate = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!inGame || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const view = gameDestinations[href.slice(1)];
    const frame = document.querySelector<HTMLIFrameElement>('.garage-frame');
    if (!view || !frame?.contentWindow) return;
    event.preventDefault();
    if (window.location.pathname !== href) window.history.pushState(null, '', href);
    window.dispatchEvent(new Event('ironclad:site-navigation'));
    frame.contentWindow.postMessage({ type: 'ironclad:restore-view', view }, window.location.origin);
  };

  return <nav className="welcome-nav" aria-label="Site navigation">
    {links.map(link => <a key={link.section} className={active === link.section ? 'is-current' : undefined} aria-current={active === link.section ? 'page' : undefined} href={link.href} onClick={event => navigate(event, link.href)}>{link.label}</a>)}
  </nav>;
}
