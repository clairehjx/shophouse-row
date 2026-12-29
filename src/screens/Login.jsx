import { useState } from 'react';
import api from '../data/api.js';

// Two-step kid-friendly login: name, then secret code. Matches the game plan's
// onboarding (name is case-insensitive; code is checked against the hash).
export default function Login({ onLoggedIn }) {
  const [step, setStep] = useState('name');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submitName(e) {
    e.preventDefault();
    setError('');
    if (!name.trim()) return;
    setBusy(true);
    const ok = await api.nameExists(name).catch(() => true);
    setBusy(false);
    if (!ok) {
      setError("Hmm, I don't have that name on the list. Check the spelling?");
      return;
    }
    setStep('code');
  }

  async function submitCode(e) {
    e.preventDefault();
    setError('');
    if (!code.trim()) return;
    setBusy(true);
    const res = await api.login(name, code).catch(() => ({ ok: false, error: 'offline' }));
    setBusy(false);
    if (!res.ok) {
      setError({
        code: 'That secret code isn’t right. Try again!',
        name: 'That name isn’t on the list. Go back and check the spelling?',
        offline: 'Can’t reach the street. Check the internet and try again.',
      }[res.error] || 'Something went wrong on the street. Try again in a moment.');
      return;
    }
    onLoggedIn(res.player);
  }

  return (
    <div className="fixed inset-0 z-10 flex items-end sm:items-center justify-center p-4 pointer-events-none">
      <div className="panel pop pointer-events-auto w-full max-w-md p-7">
                <h1 className="heading !text-[44px] text-teal">Shophouse Row</h1>
        <p className="text-inksoft text-sm mt-1 mb-6">Your shop, your street, your friends.</p>

        {step === 'name' ? (
          <form onSubmit={submitName} className="space-y-4">
            <label className="block text-left">
              <span className="label">Your name</span>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Chloe"
                className="mt-1 field"
              />
            </label>
            <button type="submit" disabled={busy} className="btn btn-go w-full">
              {busy ? '…' : 'Next'}
            </button>
          </form>
        ) : (
          <form onSubmit={submitCode} className="space-y-4">
            <p className="text-inksoft text-sm">
              Hi <strong>{name}</strong>! What's your secret code?
            </p>
            <label className="block text-left">
              <span className="label">Secret code</span>
              <input
                autoFocus
                type="password"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="••••••"
                className="mt-1 field"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { setStep('name'); setError(''); setCode(''); }}
                className="btn flex-1"
              >
                Back
              </button>
              <button type="submit" disabled={busy} className="btn btn-go flex-1">
                {busy ? '…' : 'Open up'}
              </button>
            </div>
          </form>
        )}

        {error && <p className="mt-4 text-sm text-rose font-semibold">{error}</p>}
      </div>
    </div>
  );
}
