'use client';

import { useEffect, useRef } from 'react';
import { gameDestinations } from '../lib/game-destinations';

export default function GameFrame({ view, title, pilot, serverId }: { view: string; title: string; pilot:number; serverId:string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  // Keep the live game/save session mounted during district navigation.
  const initialView = useRef(view);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type !== 'ironclad:navigate') return;
      const slug = Object.keys(gameDestinations).find(key => gameDestinations[key] === event.data.view);
      if (slug && window.location.pathname !== `/${slug}`) {
        window.history.pushState(null, '', `/${slug}`);
        window.dispatchEvent(new Event('ironclad:site-navigation'));
      }
    };
    const back = () => {
      const next = gameDestinations[window.location.pathname.slice(1)];
      if (next) frame.current?.contentWindow?.postMessage({ type: 'ironclad:restore-view', view: next }, window.location.origin);
    };
    window.addEventListener('message', receive);
    window.addEventListener('popstate', back);
    return () => { window.removeEventListener('message', receive); window.removeEventListener('popstate', back); };
  }, []);
  return <iframe ref={frame} title={title} src={`/game/index.html?view=${encodeURIComponent(initialView.current)}&pilot=${pilot}&server=${encodeURIComponent(serverId)}&embedded=1`} className="garage-frame" />;
}
