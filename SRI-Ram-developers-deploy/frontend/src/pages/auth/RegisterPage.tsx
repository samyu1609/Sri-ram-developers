import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { CrestMark, LionMark } from '@/components/common/BrandLogos';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { membershipApi } from '../../services/api';

export const RegisterPage: React.FC = () => {
  const [form, setForm] = useState({
    full_name: '', father_or_spouse_name: '', email: '', mobile_number: '', address: '',
    city: 'Perundurai', district: 'Erode', pincode: '', aadhaar_number: '', pan_number: '',
    referral_reference_id: '', aadhaar_document_url: '', address_document_url: '', pan_document_url: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [application, setApplication] = useState<{ application_id: string; member_id: string } | null>(null);

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const inputClass = 'w-full rounded-xl border border-emerald-900/20 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15';
  const labelClass = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-950';

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const response: any = await membershipApi.submitApplication({
        ...form,
        pan_number: form.pan_number.trim() || undefined,
        pan_document_url: form.pan_document_url.trim() || undefined,
      });
      const data = response?.data;
      setApplication({ application_id: String(data?.application_id || ''), member_id: String(data?.member_id || '') });
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || err?.message || 'Unable to submit the application. Check the details and try again.');
    } finally {
      setBusy(false);
    }
  };

  if (application) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-emerald-100 p-4 sm:p-8">
        <section className="mx-auto max-w-6xl overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-[0_25px_60px_-15px_rgba(6,95,70,0.3)] lg:grid lg:grid-cols-12">
          <aside className="bg-gradient-to-b from-[#065f46] via-[#064e3b] to-[#022c22] p-7 text-white sm:p-10 lg:col-span-5 lg:p-12 flex flex-col justify-between">
            <Link to="/" className="flex items-center gap-3"><CrestMark size="md" className="h-12 w-auto" /><div><div className="font-serif text-xl font-black uppercase">SRI RAM CITY</div><div className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-200">Home Developers</div></div><LionMark size="md" className="h-12 w-auto" /></Link>
            <div className="my-10"><div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-emerald-200"><ShieldCheck className="h-4 w-4" />Member onboarding</div><h2 className="mt-3 text-3xl font-extrabold">Join Sri Ram City</h2><p className="mt-3 text-sm leading-6 text-emerald-50">Complete your member application. Your account is activated after referral and document review.</p><ul className="mt-6 space-y-3">{['Referral verification', 'Secure document review', 'Password setup after approval'].map((item) => <li key={item} className="flex items-center gap-3 text-sm"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400/25"><Check className="h-3 w-3" /></span>{item}</li>)}</ul></div>
            <p className="border-t border-white/20 pt-4 text-xs font-semibold text-emerald-100">Tamil Nadu · Erode</p>
          </aside>
          <div className="p-6 sm:p-9 lg:col-span-7 lg:p-12">
          <div className="mb-6 flex items-center justify-between gap-3"><Link to="/" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-50"><ArrowLeft className="h-3.5 w-3.5" />Home</Link><LanguageSwitcher variant="light" /></div>
          <div className="mx-auto max-w-2xl">
          <div className="mb-4 inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-emerald-900">Application received</div>
          <h1 className="text-2xl font-extrabold text-emerald-950">Your application is pending review</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">A verified Leader reviews the referral and application first. Admin then verifies your submitted documents. You can set your password only after both approval steps are complete.</p>
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
            <div><strong>Application ID:</strong> {application.application_id}</div>
            <div className="mt-1"><strong>Member ID:</strong> {application.member_id} (pending)</div>
          </div>
          <p className="mt-5 text-xs leading-5 text-slate-500">No membership-fee payment is required for this application. After approval, the company will provide a time-limited activation link through its approved contact process.</p>
          <Link to="/auth/login" className="mt-7 inline-flex rounded-xl bg-emerald-800 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-900">Return to sign in</Link>
          </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-emerald-100 p-4 sm:p-8">
      <section className="mx-auto max-w-6xl overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-[0_25px_60px_-15px_rgba(6,95,70,0.3)] lg:grid lg:grid-cols-12">
        <aside className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#065f46] via-[#064e3b] to-[#022c22] p-7 text-white sm:p-10 lg:col-span-5 lg:p-12">
          <Link to="/" className="flex items-center gap-3"><CrestMark size="md" className="h-12 w-auto" /><div><div className="font-serif text-xl font-black uppercase">SRI RAM CITY</div><div className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-200">Home Developers</div></div><LionMark size="md" className="h-12 w-auto" /></Link>
          <div className="my-10"><div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-emerald-200"><ShieldCheck className="h-4 w-4" />Member onboarding</div><h2 className="mt-3 text-3xl font-extrabold">Join Sri Ram City</h2><p className="mt-3 text-sm leading-6 text-emerald-50">Your application is reviewed before account activation. Use the referral ID shared by your Leader.</p><ul className="mt-6 space-y-3">{['Referral verification', 'Secure document review', 'Password setup after approval'].map((item) => <li key={item} className="flex items-center gap-3 text-sm"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400/25"><Check className="h-3 w-3" /></span>{item}</li>)}</ul></div>
          <p className="border-t border-white/20 pt-4 text-xs font-semibold text-emerald-100">Tamil Nadu · Erode</p>
        </aside>
        <div className="p-6 sm:p-9 lg:col-span-7 lg:p-12">
        <div className="mb-6 flex items-center justify-between gap-3"><Link to="/" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-50"><ArrowLeft className="h-3.5 w-3.5" />Home</Link><LanguageSwitcher variant="light" /></div>
        <div className="mb-6 border-b border-emerald-100 pb-5">
          <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-700">Create account</div>
          <h1 className="mt-2 text-3xl font-extrabold text-emerald-950">Member application</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Share your details and referral reference to begin. Your account stays inactive until Leader and Admin approvals are complete; password setup happens later through a secure expiring link.</p>
          <p className="mt-3 text-xs font-semibold text-slate-600">Already have an account? <Link to="/auth/login" className="font-extrabold text-emerald-800 underline underline-offset-2">Sign in</Link></p>
        </div>
        {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
        <form onSubmit={submit} className="space-y-8">
          <div>
            <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wide text-emerald-900">Your details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={`${labelClass} sm:col-span-2`}>Leader / member referral ID
                <input className={inputClass} required type="text" autoComplete="off" value={form.referral_reference_id} onChange={update('referral_reference_id')} placeholder="Enter sponsor ID or referral code" />
              </label>
              {([
                ['full_name', 'Full name'], ['father_or_spouse_name', 'Father or spouse name'],
                ['email', 'Email address'], ['mobile_number', 'Mobile number'],
              ] as const).map(([key, label]) => (
                <label key={key} className={labelClass}>{label}
                  <input className={inputClass} required type={key === 'email' ? 'email' : 'text'} value={form[key]} onChange={update(key)} />
                </label>
              ))}
              <label className={`${labelClass} sm:col-span-2`}>Residential address
                <textarea className={inputClass} required minLength={5} rows={2} value={form.address} onChange={update('address')} />
              </label>
              {([
                ['city', 'City'], ['district', 'District'], ['pincode', 'PIN code'],
                ['aadhaar_number', 'Aadhaar number (12 digits)'], ['pan_number', 'PAN number (optional)'],
              ] as const).map(([key, label]) => (
                <label key={key} className={labelClass}>{label}
                  <input className={inputClass} required={key !== 'pan_number'} type="text" value={form[key]} onChange={update(key)} />
                </label>
              ))}
            </div>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-emerald-900">Private document links</h2>
            <p className="mb-4 text-xs leading-5 text-slate-500">Use private, access-controlled document URLs from the company’s approved document store. Do not enter a public link.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {([
                ['aadhaar_document_url', 'Aadhaar proof URL'],
                ['address_document_url', 'Address proof URL'],
                ['pan_document_url', 'PAN proof URL (optional)'],
              ] as const).map(([key, label]) => (
                <label key={key} className={`${labelClass} ${key === 'pan_document_url' ? 'sm:col-span-2' : ''}`}>{label}
                  <input className={inputClass} required={key !== 'pan_document_url'} type="url" value={form[key]} onChange={update(key)} placeholder="https://private-document-store/..." />
                </label>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-4 border-t border-emerald-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-xs leading-5 text-slate-500">Submitting does not create an active login. No membership-fee payment is requested.</p>
            <button disabled={busy} type="submit" className="rounded-xl bg-emerald-800 px-6 py-3 text-sm font-extrabold text-white transition hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-60">{busy ? 'Submitting…' : 'Submit application'}</button>
          </div>
        </form>
        </div>
      </section>
    </main>
  );
};

export default RegisterPage;
