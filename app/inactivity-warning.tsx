'use client';

import { useEffect, useState } from 'react';
import { idleState, meaningfulActivity } from '../public/session-activity';

const KEY = 'ironclad:last-activity:v1';

export default function InactivityWarning() {
  const [remaining, setRemaining] = useState<number | null>(null);
  const [resume, setResume] = useState<(() => void) | null>(null);
  useEffect(() => {
    let lastActivity = Date.now();
    let lastWrite = 0;
    const read = () => {
      try {
        const value = Number(localStorage.getItem(KEY));
        if (Number.isFinite(value) && value > 0 && value <= Date.now()) lastActivity = value;
      } catch { /* Storage can be disabled; this tab still tracks activity. */ }
    };
    read();
    try { localStorage.setItem(KEY, String(lastActivity)); } catch {}
    const tick = () => {
      const state = idleState(lastActivity, Date.now());
      setRemaining(state.warning ? Math.ceil(state.remaining / 1000) : null);
    };
    const active = () => {
      lastActivity = Date.now();
      // Persist at most once per second while keys are being pressed.
      if (lastActivity - lastWrite >= 1000) {
        try { localStorage.setItem(KEY, String(lastActivity)); lastWrite = lastActivity; } catch {}
      }
      tick();
    };
    const input = (event: Event) => { if (meaningfulActivity(event)) active(); };
    const documents = new Set<Document>();
    const attach = (doc: Document) => {
      if (documents.has(doc)) return;
      documents.add(doc);
      doc.addEventListener('pointerdown', input, true);
      doc.addEventListener('keydown', input, true);
    };
    const attachFrames = () => {
      document.querySelectorAll('iframe.garage-frame').forEach(frame => {
        try { const doc = (frame as HTMLIFrameElement).contentDocument; if (doc) attach(doc); } catch {}
      });
    };
    const synchronize = (event: StorageEvent) => { if (event.key === KEY) { read(); tick(); } };
    const visible = () => { read(); tick(); attachFrames(); };
    attach(document);
    attachFrames();
    const timer = window.setInterval(() => { tick(); attachFrames(); }, 1000);
    window.addEventListener('storage', synchronize);
    document.addEventListener('visibilitychange', visible);
    setResume(() => active);
    tick();
    return () => {
      clearInterval(timer);
      window.removeEventListener('storage', synchronize);
      document.removeEventListener('visibilitychange', visible);
      documents.forEach(doc => { doc.removeEventListener('pointerdown', input, true); doc.removeEventListener('keydown', input, true); });
    };
  }, []);
  if (remaining === null) return null;
  return <aside role="status" aria-live="polite" style={{position:'fixed',bottom:16,right:16,zIndex:10000,maxWidth:360,padding:20,background:'#24201b',border:'1px solid #ff6b2d',borderRadius:12,color:'#fff'}}><strong>Still playing?</strong><p>{remaining > 0 ? `You have been inactive for 18 minutes. Stay logged in to continue playing.` : 'You have been inactive for 20 minutes. Resume when you are ready.'}</p><button type="button" onClick={() => resume?.()} className="portal-primary">STAY LOGGED IN</button></aside>;
}
