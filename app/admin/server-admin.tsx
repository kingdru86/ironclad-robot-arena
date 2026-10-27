'use client';

import { useState } from 'react';
import type { ManagedServer, ServerStatus } from '../../lib/servers';

export default function ServerAdmin({ initialServers }: { initialServers: ManagedServer[] }) {
  const [managedServers, setManagedServers] = useState(initialServers);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const update = (index: number, field: keyof ManagedServer, value: string | boolean) => setManagedServers(current => current.map((server, position) => position === index ? { ...server, [field]: value } : server));
  function addServer() {
    if (managedServers.length >= 24) { setMessage('Maximum of 24 servers reached.'); return; }
    const usedNumbers = new Set(managedServers.map(server => server.number));
    const number = String(Array.from({ length: 24 }, (_, index) => String(index + 1).padStart(2, '0')).find(candidate => !usedNumbers.has(candidate)) ?? managedServers.length + 1).padStart(2, '0');
    setManagedServers(current => [...current, { id: `server-${crypto.randomUUID().slice(0, 8)}`, number, name: `Server ${number}`, motto: 'A new IRONCLAD world.', description: 'Configure this server before opening it to players.', status: 'offline', isOpen: false }]);
    setMessage('New server added locally. Save settings to create it.');
  }
  function removeServer(index: number) {
    if (managedServers.length <= 1) { setMessage('IRONCLAD must keep at least one server.'); return; }
    const server = managedServers[index];
    if (!window.confirm(`Remove ${server.name} from Server Select? Its saved characters and history will be preserved.`)) return;
    setManagedServers(current => current.filter((_, position) => position !== index));
    setMessage(`${server.name} will be removed when you save. Its stored data will be preserved.`);
  }
  async function save() {
    if (saving) return;
    setSaving(true); setMessage('');
    try {
      const response = await fetch('/api/admin/servers', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ servers: managedServers }) });
      const result = await response.json() as { error?: string; servers?: ManagedServer[] };
      if (!response.ok) throw new Error(result.error || 'Could not save server settings.');
      if (result.servers) setManagedServers(result.servers);
      setMessage('✓ Server information saved. Changes are now live.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save server settings.'); }
    finally { setSaving(false); }
  }
  return <section className="admin-section"><div className="admin-section-title"><div><span>01</span><h2>SERVER INFORMATION</h2></div><p>Edit server information and maintain between 1 and 24 worlds.</p></div><div className="admin-server-tools"><strong>{managedServers.length} / 24 SERVERS</strong><button type="button" className="portal-secondary" disabled={managedServers.length >= 24 || saving} onClick={addServer}>+ ADD SERVER</button></div><div className="admin-server-list">{managedServers.map((server, index) => <article className="admin-server-card" key={server.id}><div className="admin-server-id"><span>SERVER ID</span><strong>{server.id.toUpperCase()}</strong><small>PERMANENT</small><button type="button" className="admin-remove" disabled={managedServers.length <= 1 || saving} onClick={() => removeServer(index)}>REMOVE SERVER</button></div><div className="admin-fields"><label><span>SERVER NUMBER</span><input value={server.number} maxLength={4} onChange={event => update(index, 'number', event.target.value)} /></label><label><span>DISPLAY NAME</span><input value={server.name} maxLength={24} onChange={event => update(index, 'name', event.target.value)} /></label><label className="wide"><span>MOTTO</span><input value={server.motto} maxLength={100} onChange={event => update(index, 'motto', event.target.value)} /></label><label className="wide"><span>DESCRIPTION</span><textarea value={server.description} maxLength={240} rows={3} onChange={event => update(index, 'description', event.target.value)} /></label><label><span>STATUS</span><select value={server.status} onChange={event => update(index, 'status', event.target.value as ServerStatus)}><option value="online">Online</option><option value="maintenance">Maintenance</option><option value="offline">Offline</option></select></label><label className="admin-toggle"><span>ALLOW ENTRY</span><button type="button" className={server.isOpen ? 'open' : ''} aria-pressed={server.isOpen} onClick={() => update(index, 'isOpen', !server.isOpen)}>{server.isOpen ? 'OPEN' : 'CLOSED'}</button></label></div></article>)}</div><div className="admin-save"><button type="button" className="portal-primary" disabled={saving} onClick={save}>{saving ? 'SAVING…' : 'SAVE SERVER SETTINGS →'}</button><p className={message.startsWith('✓') ? 'success' : ''} role="status">{message || 'Removed servers disappear from selection, while their characters, banks, and history remain stored.'}</p></div></section>;
}
