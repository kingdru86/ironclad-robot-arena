'use client';

import { useState, type FormEvent } from 'react';
import type { ServerAnnouncement } from '../../../lib/newspaper';
import type { ManagedServer } from '../../../lib/servers';

export default function AnnouncementsEditor({ initialAnnouncements, servers }: { initialAnnouncements: ServerAnnouncement[]; servers: ManagedServer[] }) {
  const [announcements, setAnnouncements] = useState(initialAnnouncements);
  const [serverId, setServerId] = useState('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/announcements', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ serverId: serverId === 'all' ? null : serverId, title, body }) });
      const result = await response.json() as { error?: string; announcement?: ServerAnnouncement };
      if (!response.ok || !result.announcement) throw new Error(result.error || 'Could not publish.');
      setAnnouncements(current => [result.announcement!, ...current].slice(0, 50));
      setTitle(''); setBody(''); setMessage('Announcement published.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not publish.'); }
    finally { setBusy(false); }
  }

  async function remove(id: string) {
    if (busy || !confirm('Remove this announcement from the newspaper?')) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/announcements', { method: 'DELETE', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || 'Could not remove.');
      setAnnouncements(current => current.filter(entry => entry.id !== id));
      setMessage('Announcement removed.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not remove.'); }
    finally { setBusy(false); }
  }

  return <div className="announcement-admin">
    <form onSubmit={publish} className="announcement-form">
      <h2>PUBLISH AN UPDATE</h2>
      <label>Audience<select value={serverId} onChange={event => setServerId(event.target.value)}><option value="all">All worlds</option>{servers.map(server => <option key={server.id} value={server.id}>{server.name}</option>)}</select></label>
      <label>Headline<input value={title} onChange={event => setTitle(event.target.value)} minLength={3} maxLength={100} required /></label>
      <label>Announcement<textarea value={body} onChange={event => setBody(event.target.value)} minLength={10} maxLength={1000} rows={5} required /></label>
      <div className="announcement-submit"><button className="portal-primary" disabled={busy}>{busy ? 'SAVING…' : 'PUBLISH ANNOUNCEMENT'}</button><span role="status">{message}</span></div>
    </form>
    <section className="announcement-list" aria-label="Published announcements"><h2>PUBLISHED NOTICES</h2>{announcements.length ? announcements.map(entry => <article key={entry.id}>
      <div><span>{entry.serverId ? servers.find(server => server.id === entry.serverId)?.name || entry.serverId : 'All worlds'} · {new Date(entry.publishedAt).toLocaleDateString()}</span><h3>{entry.title}</h3><p>{entry.body}</p></div>
      <button type="button" disabled={busy} onClick={() => remove(entry.id)}>REMOVE</button>
    </article>) : <p>No announcements have been published.</p>}</section>
  </div>;
}
