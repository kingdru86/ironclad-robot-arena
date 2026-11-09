'use client';

import { useState } from 'react';

export default function KingdruMythicGrant({ callsign, serverName, characterSlot }: { callsign: string | null; serverName: string | null; characterSlot: number | null }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (callsign?.toUpperCase() !== 'KINGDRU') return null;
  const ready = Boolean(serverName && characterSlot);
  async function grant() {
    if (!ready || busy) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/items/kingdru-mythic', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: true }) });
      const result = await response.json() as { error?: string; alreadyPresent?: boolean; itemName?: string; character?: string };
      if (!response.ok) throw new Error(result.error || 'Could not grant weapon.');
      setMessage(result.alreadyPresent ? `${result.itemName} is already in your inventory or vault.` : `${result.itemName} was added to ${result.character}'s backpack. Equip it in the Garage.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not grant weapon.'); }
    finally { setBusy(false); }
  }
  return <section className="admin-test-item" aria-labelledby="kingdru-mythic-title">
    <span>03.5 / OWNER MYTHIC GRANT</span>
    <h2 id="kingdru-mythic-title">KINGDRU MYTHIC ARMAMENT</h2>
    <p>Grant one class-compatible Mythic weapon with 15,000 normal attack damage before critical effects and enemy defenses. Your current weapon stays in your backpack.</p>
    <div className="admin-test-target">TARGET · {ready ? `${callsign} / ${serverName} / CHARACTER ${characterSlot}` : 'Select a server and character first.'}</div>
    <button className="portal-primary" type="button" disabled={!ready || busy} onClick={grant}>{busy ? 'GRANTING…' : 'GIVE MYTHIC WEAPON'}</button>
    <p role="status" aria-live="polite">{message}</p>
  </section>;
}
