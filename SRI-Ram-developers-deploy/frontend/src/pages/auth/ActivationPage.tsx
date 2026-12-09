import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { membershipApi } from '../../services/api';

export const ActivationPage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [activated, setActivated] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!token) return setError('The activation token is missing from this link.');
    if (password.length < 12) return setError('Choose a password with at least 12 characters.');
    if (password !== confirmPassword) return setError('The passwords do not match.');
    setBusy(true);
    try {
      await membershipApi.activateAccount({ token, password });
      setActivated(true);
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || err?.message || 'This activation link is invalid or expired. Contact an Admin for a replacement link.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#022c22] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl sm:p-9">
        <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-700">Sri Ram City</div>
        <h1 className="mt-2 text-2xl font-extrabold text-emerald-950">{activated ? 'Account activated' : 'Set your password'}</h1>
        {activated ? (
          <><p className="mt-3 text-sm leading-6 text-slate-600">Your approved account is active. Sign in using your registered email and the password you just created.</p><Link to="/auth/login" className="mt-6 inline-flex rounded-xl bg-emerald-800 px-5 py-3 text-sm font-bold text-white">Go to sign in</Link></>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <p className="text-sm leading-6 text-slate-600">Choose a new password to activate your approved account. This link can be used once and expires after 24 hours.</p>
            {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</div>}
            <label className="block text-xs font-bold uppercase tracking-wide text-emerald-950">New password
              <input className="mt-1.5 w-full rounded-xl border border-emerald-900/20 px-3.5 py-3 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15" type="password" required minLength={12} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label className="block text-xs font-bold uppercase tracking-wide text-emerald-950">Confirm password
              <input className="mt-1.5 w-full rounded-xl border border-emerald-900/20 px-3.5 py-3 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15" type="password" required minLength={12} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </label>
            <button disabled={busy} className="w-full rounded-xl bg-emerald-800 px-5 py-3 text-sm font-extrabold text-white hover:bg-emerald-900 disabled:opacity-60" type="submit">{busy ? 'Activating…' : 'Set password and activate'}</button>
          </form>
        )}
      </section>
    </main>
  );
};

export default ActivationPage;
