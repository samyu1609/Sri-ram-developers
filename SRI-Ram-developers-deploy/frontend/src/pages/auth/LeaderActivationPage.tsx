import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { leaderActivationService, type ActivationAddress, type ActivationInfo } from '@/services/leaderService';

/**
 * Leader first login. Opened from the e-mailed, single-use, time-limited link.
 * Steps: 1 confirm personal details -> 2 mobile SMS code -> 3 e-mail code -> 4 choose password.
 * The token is read once from the URL, removed from the address bar/history, kept only in memory,
 * and always sent in a POST body (never in a URL), so it cannot reach access logs or Referer headers.
 * The server enforces every step; this page only guides the order.
 */
const input =
  'mt-1.5 w-full rounded-xl border border-emerald-900/20 px-3.5 py-3 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15';
const btn = 'rounded-lg bg-emerald-800 px-4 py-2 text-xs font-bold text-white disabled:opacity-50';

const rules = (pw: string) => [
  { ok: pw.length >= 12, text: 'At least 12 characters' },
  { ok: /[A-Za-z]/.test(pw), text: 'A letter' },
  { ok: /\d/.test(pw), text: 'A number' },
];

type Channel = 'mobile' | 'email';
type AddressForm = Required<ActivationAddress>;
const ADDRESS_FIELDS: [keyof AddressForm, string][] = [
  ['address_line1', 'Address line 1'],
  ['address_line2', 'Address line 2 (optional)'],
  ['city', 'City'],
  ['state', 'State'],
  ['postal_code', 'PIN code'],
];

const Row: React.FC<{ label: string; value?: string | null }> = ({ label, value }) => (
  <div className="flex justify-between gap-3 border-b border-emerald-100 py-1.5 text-sm last:border-0">
    <span className="text-slate-500">{label}</span>
    <span className="text-right font-semibold text-emerald-950">{value || '—'}</span>
  </div>
);

const Stepper: React.FC<{ steps: { label: string; done: boolean }[]; current: number }> = ({ steps, current }) => (
  <ol className="flex items-center gap-1 text-[11px] font-bold" aria-label="Activation progress">
    {steps.map((s, i) => (
      <li key={s.label} className="flex flex-1 flex-col items-center gap-1">
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs ${
            s.done ? 'border-emerald-700 bg-emerald-700 text-white' : i === current ? 'border-emerald-700 text-emerald-800' : 'border-slate-300 text-slate-400'
          }`}
        >
          {s.done ? '✓' : i + 1}
        </span>
        <span className={s.done || i === current ? 'text-emerald-900' : 'text-slate-400'}>{s.label}</span>
      </li>
    ))}
  </ol>
);

export const LeaderActivationPage: React.FC = () => {
  const [token, setToken] = useState('');
  const [info, setInfo] = useState<ActivationInfo | null>(null);
  const [phase, setPhase] = useState<'checking' | 'ready' | 'invalid' | 'done'>('checking');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loginId, setLoginId] = useState('');

  const [detailsConfirmed, setDetailsConfirmed] = useState(false);
  const [editAddress, setEditAddress] = useState(false);
  const [addr, setAddr] = useState<AddressForm>({ address_line1: '', address_line2: '', city: '', state: '', postal_code: '' });

  const [mobileVerified, setMobileVerified] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [requested, setRequested] = useState<Record<Channel, boolean>>({ mobile: false, email: false });
  const [codes, setCodes] = useState<Record<Channel, string>>({ mobile: '', email: '' });

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('token') || '';
    // Scrub the token from the URL immediately (address bar, history, Referer).
    window.history.replaceState(null, '', window.location.pathname);
    if (!t) {
      setPhase('invalid');
      setError('This activation link is incomplete. Open the link from your e-mail again, or ask your Administrator for a new one.');
      return;
    }
    setToken(t);
    leaderActivationService
      .inspect(t)
      .then((data) => {
        setInfo(data);
        setMobileVerified(data.mobile_verified);
        setEmailVerified(data.email_verified || !data.requires.email_code);
        setDetailsConfirmed(data.details_confirmed || !data.requires.details_confirm);
        setAddr({
          address_line1: data.details.address_line1 || '',
          address_line2: data.details.address_line2 || '',
          city: data.details.city || '',
          state: data.details.state || '',
          postal_code: data.details.postal_code || '',
        });
        setPhase('ready');
      })
      .catch((e: Error) => { setPhase('invalid'); setError(e.message); });
  }, []);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const confirmDetails = () => run(async () => {
    const changed: ActivationAddress = {};
    if (editAddress && info) {
      ADDRESS_FIELDS.forEach(([k]) => {
        const before = (info.details[k] as string | null) || '';
        if (addr[k] !== before && (addr[k] || k === 'address_line2')) changed[k] = addr[k];
      });
    }
    await leaderActivationService.confirmDetails(token, changed);
    setDetailsConfirmed(true);
    setEditAddress(false);
  });

  const sendCode = (ch: Channel) => run(async () => {
    if (ch === 'mobile') await leaderActivationService.sendMobileOtp(token);
    else await leaderActivationService.sendEmailCode(token);
    setRequested((r) => ({ ...r, [ch]: true }));
  });

  const verifyCode = (ch: Channel) => run(async () => {
    if (ch === 'mobile') { await leaderActivationService.verifyMobileOtp(token, codes.mobile); setMobileVerified(true); }
    else { await leaderActivationService.verifyEmailCode(token, codes.email); setEmailVerified(true); }
    setCodes((c) => ({ ...c, [ch]: '' }));
  });

  const checks = rules(password);
  const passwordOk = checks.every((c) => c.ok) && password === confirm;
  const allVerified = detailsConfirmed && mobileVerified && emailVerified;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!passwordOk || !allVerified) return;
    await run(async () => {
      const res = await leaderActivationService.complete(token, password, confirm);
      setLoginId(res.login_id);
      setPassword(''); setConfirm(''); setToken('');
      setPhase('done');
    });
  };

  // A plain render function (not a nested component) so the code input keeps focus while typing.
  const renderCodeBox = (ch: Channel, title: string, target: string, verified: boolean) =>
    verified ? (
      <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">✓ {title} verified</div>
    ) : (
      <section className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
        <h2 className="text-sm font-bold text-emerald-950">Verify your {title.toLowerCase()}</h2>
        <p className="mt-1 text-xs text-slate-600">A one-time code will be sent to {target}.</p>
        {!requested[ch] ? (
          <button type="button" disabled={busy} onClick={() => void sendCode(ch)} className={`mt-3 ${btn}`}>
            {busy ? 'Sending…' : `Send ${ch === 'mobile' ? 'mobile' : 'e-mail'} code`}
          </button>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              className={`${input} mt-0 max-w-40 font-mono tracking-widest`}
              inputMode="numeric" autoComplete="one-time-code" maxLength={8}
              aria-label={`${title} verification code`}
              value={codes[ch]}
              onChange={(e) => setCodes((c) => ({ ...c, [ch]: e.target.value.replace(/\D/g, '') }))}
            />
            <button type="button" disabled={busy || codes[ch].length < 4} onClick={() => void verifyCode(ch)} className={btn}>
              {busy ? 'Verifying…' : 'Verify'}
            </button>
            <button type="button" disabled={busy} onClick={() => void sendCode(ch)} className="text-xs font-semibold text-emerald-800 underline disabled:opacity-50">
              Resend
            </button>
          </div>
        )}
      </section>
    );

  const stepList = [
    { label: 'Details', done: detailsConfirmed },
    { label: 'Mobile', done: mobileVerified },
    { label: 'E-mail', done: emailVerified },
    { label: 'Password', done: false },
  ];
  const current = !detailsConfirmed ? 0 : !mobileVerified ? 1 : !emailVerified ? 2 : 3;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#022c22] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl sm:p-9" aria-live="polite">
        <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-700">Sri Ram City · Leader</div>

        {phase === 'checking' && <p className="mt-6 text-sm text-slate-600">Checking your activation link…</p>}

        {phase === 'invalid' && (
          <>
            <h1 className="mt-2 text-2xl font-extrabold text-emerald-950">Link not valid</h1>
            <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</div>
            <p className="mt-3 text-sm text-slate-600">Links work once and expire after 24 hours. Your Administrator can send a fresh one.</p>
            <Link to="/auth/login" className="mt-6 inline-flex rounded-xl border border-emerald-800 px-5 py-3 text-sm font-bold text-emerald-900">Go to sign in</Link>
          </>
        )}

        {phase === 'ready' && info && (
          <form onSubmit={submit} className="mt-2 space-y-4" noValidate>
            <h1 className="text-2xl font-extrabold text-emerald-950">Activate your account</h1>
            <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
              <div>Welcome, <strong>{info.full_name}</strong></div>
              <div className="mt-1">Login ID: <strong className="font-mono">{info.login_id}</strong></div>
            </div>
            <Stepper steps={stepList} current={current} />
            {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</div>}

            {/* Step 1 - personal details */}
            {!detailsConfirmed ? (
              <section className="rounded-xl border border-emerald-100 p-4">
                <h2 className="text-sm font-bold text-emerald-950">1. Check your details</h2>
                <p className="mt-1 text-xs text-slate-600">These were recorded by the office. Name, mobile, e-mail and PAN can only be changed by the office.</p>
                <div className="mt-2">
                  <Row label="Name" value={info.full_name} />
                  <Row label="Mobile" value={info.mobile_masked} />
                  <Row label="E-mail" value={info.email_masked} />
                  <Row label="Business" value={info.details.business_name} />
                  <Row label="PAN" value={info.details.pan_masked} />
                  {!editAddress && (
                    <Row
                      label="Address"
                      value={[info.details.address_line1, info.details.address_line2, info.details.city, info.details.state, info.details.postal_code].filter(Boolean).join(', ')}
                    />
                  )}
                </div>
                {editAddress && (
                  <div className="mt-2 space-y-2">
                    {ADDRESS_FIELDS.map(([k, label]) => (
                      <label key={k} className="block text-xs font-bold text-emerald-950">{label}
                        <input
                          className={input} value={addr[k] ?? ''} maxLength={k === 'postal_code' ? 6 : 255}
                          inputMode={k === 'postal_code' ? 'numeric' : undefined}
                          onChange={(e) => setAddr((a) => ({ ...a, [k]: k === 'postal_code' ? e.target.value.replace(/\D/g, '') : e.target.value }))}
                        />
                      </label>
                    ))}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button type="button" disabled={busy} onClick={() => void confirmDetails()} className={btn}>
                    {busy ? 'Saving…' : editAddress ? 'Save address and confirm' : 'Yes, my details are correct'}
                  </button>
                  <button type="button" onClick={() => setEditAddress((v) => !v)} className="text-xs font-semibold text-emerald-800 underline">
                    {editAddress ? 'Cancel address edit' : 'Correct my address'}
                  </button>
                </div>
              </section>
            ) : (
              <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">✓ Personal details confirmed</div>
            )}

            {/* Step 2 - mobile, Step 3 - e-mail */}
            {detailsConfirmed && renderCodeBox('mobile', 'Mobile number', info.mobile_masked, mobileVerified)}
            {detailsConfirmed && mobileVerified && renderCodeBox('email', 'E-mail address', info.email_masked, emailVerified)}

            {/* Step 4 - password */}
            {allVerified && (
              <>
                <label className="block text-xs font-bold uppercase tracking-wide text-emerald-950">New password
                  <input className={input} type="password" autoComplete="new-password" maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
                </label>
                <ul className="grid grid-cols-2 gap-1 text-xs" aria-label="Password requirements">
                  {checks.map((c) => (
                    <li key={c.text} className={c.ok ? 'text-emerald-700' : 'text-slate-500'}>{c.ok ? '✓' : '○'} {c.text}</li>
                  ))}
                </ul>
                <p className="text-xs text-slate-500">Do not use your Login ID or e-mail inside the password.</p>
                <label className="block text-xs font-bold uppercase tracking-wide text-emerald-950">Confirm password
                  <input className={input} type="password" autoComplete="new-password" maxLength={128} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
                </label>
                {confirm && password !== confirm && <p role="alert" className="text-xs font-semibold text-red-700">The passwords do not match.</p>}
                <button disabled={!passwordOk || busy} className="w-full rounded-xl bg-emerald-800 px-5 py-3 text-sm font-extrabold text-white hover:bg-emerald-900 disabled:opacity-50" type="submit">
                  {busy ? 'Activating…' : 'Set password and activate'}
                </button>
              </>
            )}
          </form>
        )}

        {phase === 'done' && (
          <>
            <h1 className="mt-2 text-2xl font-extrabold text-emerald-950">Account activated</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Sign in with your Login ID <strong className="font-mono">{loginId}</strong> and the password you just created.
              From your next visit you only need your Login ID and password.
            </p>
            <Link to="/auth/login" className="mt-6 inline-flex rounded-xl bg-emerald-800 px-5 py-3 text-sm font-bold text-white">Go to sign in</Link>
          </>
        )}
      </section>
    </main>
  );
};

export default LeaderActivationPage;
