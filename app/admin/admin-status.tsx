'use client';

import { useEffect, useState } from 'react';
import type { AdminStatus } from '../../lib/admin-status';

function uptime(since: string | null, now: number) {
  if (!since) return '—';
  const seconds = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds % 86400 / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  return days ? `${days}d ${hours}h` : hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

export default function AdminStatusRail({ initialStatus }: { initialStatus: AdminStatus }) {
  const [status, setStatus] = useState(initialStatus);
  const [now, setNow] = useState(() => new Date(initialStatus.sampledAt).getTime());
  useEffect(() => {
    const clock = window.setInterval(() => setNow(Date.now()), 30_000);
    const refresh = window.setInterval(async () => { try { const response = await fetch('/api/admin/status', { credentials:'same-origin', cache:'no-store' }); if (response.ok) setStatus(await response.json() as AdminStatus); } catch {} }, 30_000);
    return () => { window.clearInterval(clock); window.clearInterval(refresh); };
  }, []);
  return <aside className="admin-status-rail" aria-label="Live game status"><header><span>LIVE STATUS</span><strong>GAME SERVERS</strong></header><div className="admin-status-total"><span>PLAYERS ONLINE</span><strong>{status.playersOnline}</strong><small>Active within 2 minutes</small></div><div className="admin-status-list">{status.servers.map(server => <section key={server.id}><div className="admin-status-name"><i className={server.status} /><div><strong>{server.name}</strong><span>{server.status.toUpperCase()}{server.isOpen ? ' / OPEN' : ' / CLOSED'}</span></div></div><dl><div><dt>Players</dt><dd>{server.playersOnline}</dd></div><div><dt>Uptime</dt><dd>{server.status === 'online' ? uptime(server.onlineSince, now) : '—'}</dd></div><div><dt>Agency AI</dt><dd>{server.agencyPilots}/6 · {server.status==='online'&&server.isOpen?(server.agencyHealthy?'ACTIVE':'STALLED'):'PAUSED'}</dd></div></dl>{server.agencyLastActionAt&&<small>Last agency action {uptime(server.agencyLastActionAt,now)} ago</small>}</section>)}</div><footer><span>LAST SAMPLE</span><time dateTime={status.sampledAt}>{new Date(status.sampledAt).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}</time></footer></aside>;
}
