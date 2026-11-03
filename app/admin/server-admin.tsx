'use client';

import { useState } from 'react';
import type { ManagedServer, ServerStatus } from '../../lib/servers';

export default function ServerAdmin({ initialServers }: { initialServers: ManagedServer[] }) {
  const [managedServers, setManagedServers] = useState(initialServers);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const update = (index: number, field: keyof ManagedServer, value: string | boolean) => setManagedServers(current => current.map((server, position) => position === index ? { ...server, [field]: value } : server));

  async function save() {
    if (saving) return;
    setSaving(true); setMessage('');
    try {
      const servers = managedServers.map(({ id, number, name, motto, description, status, isOpen }) => ({ id, number, name, motto, description, status, isOpen }));
      const response = await fetch('/api/admin/servers', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ servers }) });
      const result = await response.json() as { error?: string; servers?: ManagedServer[] };
      if (!response.ok) throw new Error(result.error || 'Could not save server settings.');
      if (result.servers) setManagedServers(result.servers);
      setMessage('✓ Server information saved. Changes are now live.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save server settings.'); }
    finally { setSaving(false); }
  }

  return <section className="admin-section">
    <div className="admin-section-title"><div><span>01</span><h2>SERVER INFORMATION</h2></div><p>Three fixed worlds. Names and availability can be edited; round rules cannot.</p></div>
    <div className="admin-server-tools"><strong>3 FIXED SERVERS</strong><span>SEASONAL · BLITZ · ETERNAL</span></div>
    <div className="admin-server-list">{managedServers.map((server, index) => <article className="admin-server-card" key={server.id}>
      <div className="admin-server-id"><span>{server.mode.toUpperCase()} SERVER</span><strong>{server.id.toUpperCase()}</strong><small>{server.durationMonths ? `${server.durationMonths} MONTHS · ${server.rateMultiplier}× XP & CREDITS` : 'PERMANENT · 1× XP & CREDITS'}</small></div>
      <div className="admin-fields">
        <label><span>SERVER NUMBER</span><input value={server.number} maxLength={4} onChange={event => update(index, 'number', event.target.value)} /></label>
        <label><span>DISPLAY NAME</span><input value={server.name} maxLength={24} onChange={event => update(index, 'name', event.target.value)} /></label>
        <label className="wide"><span>MOTTO</span><input value={server.motto} maxLength={100} onChange={event => update(index, 'motto', event.target.value)} /></label>
        <label className="wide"><span>DESCRIPTION</span><textarea value={server.description} maxLength={240} rows={3} onChange={event => update(index, 'description', event.target.value)} /></label>
        <label><span>STATUS</span><select value={server.status} onChange={event => update(index, 'status', event.target.value as ServerStatus)}><option value="online">Online</option><option value="maintenance">Maintenance</option><option value="offline">Offline</option></select></label>
        <label className="admin-toggle"><span>ALLOW ENTRY</span><button type="button" className={server.isOpen ? 'open' : ''} aria-pressed={server.isOpen} onClick={() => update(index, 'isOpen', !server.isOpen)}>{server.isOpen ? 'OPEN' : 'CLOSED'}</button></label>
      </div>
    </article>)}</div>
    <div className="admin-save"><button type="button" className="portal-primary" disabled={saving} onClick={save}>{saving ? 'SAVING…' : 'SAVE SERVER SETTINGS →'}</button><p className={message.startsWith('✓') ? 'success' : ''} role="status">{message || 'Completed Seasonal and Blitz rounds are archived under their original IDs. Eternal never rolls over.'}</p></div>
  </section>;
}
