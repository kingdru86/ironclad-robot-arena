'use client';

import { useEffect } from 'react';
import InactivityWarning from './inactivity-warning';

export default function PresenceHeartbeat() {
  useEffect(() => {
    const ping = () => { if (document.visibilityState === 'visible') void fetch('/api/presence', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => undefined); };
    ping();
    const timer = window.setInterval(ping, 45_000);
    document.addEventListener('visibilitychange', ping);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', ping); };
  }, []);
  return <InactivityWarning />;
}
