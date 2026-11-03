'use client';

import { useState } from 'react';
import type { ManagedServer, ServerId } from '../../lib/servers';
import type { CharacterSummary } from '../../lib/character-roster';

export default function ServerSelect({ currentServerId, rosters, servers }: { currentServerId: string | null; rosters: Record<ServerId, CharacterSummary[]>; servers: ManagedServer[] }) {
  const [selected, setSelected] = useState<ServerId | null>(servers.find(server => server.id === currentServerId && server.isOpen && server.status === 'online')?.id ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function enter() {
    if (!selected || saving) return;
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/server', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ serverId: selected }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || 'Server selection failed.');
      window.location.assign('/characters');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Try again.'); setSaving(false); }
  }
  return <div className="server-selector"><div className="server-grid">{servers.map(server => {
    const characters = rosters[server.id] || [];
    const unavailable = !server.isOpen || server.status !== 'online';
    return <button type="button" key={server.id} disabled={unavailable} className={`server-card ${selected === server.id ? 'selected' : ''} ${unavailable ? 'unavailable' : ''}`} onClick={() => !unavailable && setSelected(server.id)} aria-pressed={selected === server.id}>
      <span className="server-card-top"><small>SERVER {server.number}</small><span>{currentServerId === server.id ? 'CURRENT · '+server.status.toUpperCase() : server.status.toUpperCase()} · {characters.length}/3 CHARACTERS</span></span>
      <span className="server-mode-badge">{server.mode.toUpperCase()} · {server.rateMultiplier}× RATES</span><span className="server-card-glyph" aria-hidden="true">{server.number}</span>
      <strong>{server.name.toUpperCase()}</strong><span className="server-card-motto">{server.motto}</span><span className="server-card-description">{server.description}</span><span className="server-round-details">{server.cycleEndsAt ? `ROUND ENDS ${new Date(server.cycleEndsAt).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()}` : 'NO RESET · PERMANENT PROGRESS'}</span>
      <span className="server-character-count"><b>{characters.length}</b> / 3 CHARACTERS</span>
      <span className="server-roster">{characters.length ? characters.map(character => <span className="server-character" key={character.slot}>
        <span className="server-character-slot">{String(character.slot).padStart(2, '0')}</span>
        <span><b>{character.name.toUpperCase()}</b><small>LEVEL {character.level} · {character.frame.toUpperCase()} · {character.archetype.toUpperCase()}</small></span>
        <em>{character.battlePower} BP</em>
      </span>) : <span className="server-empty-roster"><b>NO CHARACTERS</b><small>Enter this server to create its first character.</small></span>}</span>
      <span className="server-card-pick">{unavailable ? 'ENTRY CLOSED' : selected === server.id ? '◉ SELECTED' : '○ SELECT SERVER'}</span>
    </button>;
  })}</div>{error && <p className="portal-error" role="alert">{error}</p>}<div className="server-submit"><button className="portal-primary" type="button" disabled={!selected || saving} onClick={enter}>{saving ? 'CONNECTING…' : 'ENTER SELECTED SERVER →'}</button><span>EACH SERVER KEEPS ITS OWN ROSTER AND SHARED BANK.</span></div></div>;
}
