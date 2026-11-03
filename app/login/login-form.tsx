'use client';
import { useState, type FormEvent } from 'react';

export default function LoginForm({ destination }: { destination: string }) {
  const [identifier, setIdentifier] = useState(''), [password, setPassword] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return; setBusy(true); setError('');
    try {
      const response = await fetch('/api/credentials/login', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: identifier.trim(), password }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || 'Sign in failed.');
      window.location.assign(destination);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Sign in failed.'); setBusy(false); }
  }
  return <form className="credentials-form" onSubmit={submit}><label htmlFor="login-identifier">USERNAME OR EMAIL</label><input id="login-identifier" autoComplete="username" required value={identifier} onChange={event => setIdentifier(event.target.value)} /><label htmlFor="login-password">PASSWORD</label><input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} />{error && <p className="portal-error" role="alert">{error}</p>}<button className="portal-primary" disabled={busy}>{busy ? 'SIGNING IN…' : 'SIGN IN →'}</button></form>;
}
