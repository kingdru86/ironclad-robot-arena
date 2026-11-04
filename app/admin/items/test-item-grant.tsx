'use client';

import { useState } from 'react';

export default function TestItemGrant({ callsign, serverName, characterSlot }: { callsign: string | null; serverName: string | null; characterSlot: number | null }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const ready = Boolean(callsign && serverName && characterSlot);
  async function grant() {
    if (!ready || busy) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/items/test-grant', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: true }) });
      const result = await response.json() as { error?: string; alreadyPresent?: boolean; itemName?: string; character?: string };
      if (!response.ok) throw new Error(result.error || 'Could not grant item.');
      setMessage(result.alreadyPresent ? `${result.itemName} is already in this server’s inventory or vault.` : `${result.itemName} added to ${result.character}’s backpack. Open the Garage to inspect it.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not grant item.'); }
    finally { setBusy(false); }
  }
  return <section className="admin-test-item" id="give" aria-labelledby="test-item-title">
    <span>03.4 / ADMINISTRATOR TEST GRANT</span>
    <h2 id="test-item-title">LEVEL 1 COMMON ITEM</h2>
    <p>Grant one <strong>Iron Test Visor</strong> to your selected character. It has no affixes and is not equipped automatically. Repeating the grant will not create a duplicate.</p>
    <div className="admin-test-target">TARGET · {ready ? `${callsign} / ${serverName} / CHARACTER ${characterSlot}` : 'Select a server and character to enable this grant.'}</div>
    <button className="portal-primary" type="button" disabled={!ready || busy} onClick={grant}>{busy ? 'GRANTING…' : 'GIVE TEST ITEM'}</button>
    <p role="status" aria-live="polite">{message}</p>
  </section>;
}
