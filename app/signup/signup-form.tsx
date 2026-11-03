'use client';
import { useState, type FormEvent } from 'react';

export default function SignupForm({ defaultUsername, defaultEmail, linked, lockedEmail }: { defaultUsername: string; defaultEmail: string; linked: boolean; lockedEmail: boolean }) {
  const [username, setUsername] = useState(defaultUsername), [email, setEmail] = useState(defaultEmail), [password, setPassword] = useState(''), [confirm, setConfirm] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/credentials/register', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: username.trim(), email: email.trim(), password }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || 'Registration failed.');
      window.location.assign('/play');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Registration failed.'); setBusy(false); }
  }
  return <form className="credentials-form" onSubmit={submit}><label htmlFor="signup-username">USERNAME</label><input id="signup-username" name="username" autoComplete="username" minLength={3} maxLength={18} pattern="[A-Za-z][A-Za-z0-9_-]{2,17}" required value={username} onChange={event => setUsername(event.target.value)} /><small>3–18 characters. Start with a letter; use letters, numbers, _ or -.</small><label htmlFor="signup-email">EMAIL</label><input id="signup-email" name="email" type="email" autoComplete="email" required readOnly={lockedEmail} value={email} onChange={event => setEmail(event.target.value)} /><label htmlFor="signup-password">PASSWORD</label><input id="signup-password" name="new-password" type="password" autoComplete="new-password" minLength={15} maxLength={128} required value={password} onChange={event => setPassword(event.target.value)} /><small>At least 15 characters. Password managers and pasted passwords work.</small><label htmlFor="signup-confirm">CONFIRM PASSWORD</label><input id="signup-confirm" type="password" autoComplete="new-password" minLength={15} maxLength={128} required value={confirm} onChange={event => setConfirm(event.target.value)} />{error && <p className="portal-error" role="alert">{error}</p>}<button className="portal-primary" disabled={busy}>{busy ? 'SAVING…' : linked ? 'LINK PASSWORD SIGN-IN →' : 'CREATE ACCOUNT →'}</button></form>;
}
