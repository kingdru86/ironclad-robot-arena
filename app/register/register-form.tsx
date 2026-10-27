'use client';

import { useState, type FormEvent } from 'react';

export default function RegisterForm() {
  const [callsign, setCallsign] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const response = await fetch('/api/account', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ callsign: callsign.trim() }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || 'Registration failed.');
      window.location.assign('/servers');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Registration failed. Try again.'); setSaving(false); }
  }
  return <form className="register-form" onSubmit={submit}><label htmlFor="callsign">PILOT CALLSIGN</label><input id="callsign" name="callsign" value={callsign} onChange={event => setCallsign(event.target.value)} minLength={3} maxLength={18} pattern="[A-Za-z][A-Za-z0-9_-]{2,17}" autoComplete="nickname" placeholder="e.g. IRONWOLF" required /><small>3–18 characters. Start with a letter; use letters, numbers, _ or -.</small>{error && <p className="portal-error" role="alert">{error}</p>}<button className="portal-primary" disabled={saving}>{saving ? 'CREATING ACCOUNT…' : 'CREATE GAME ACCOUNT →'}</button></form>;
}
