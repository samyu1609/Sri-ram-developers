import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { useLanguage } from '../../context/LanguageContext';
import { ApiError, authApi } from '../../services/api';
import { AuthCardShell } from './AuthCardShell';

const T = {
  en: { title: 'Set a new password', subtitle: 'Choose a password of 8–128 characters with at least one letter and one number.', pw: 'New password', confirm: 'Confirm new password', submit: 'Update password', back: 'Back to sign in', toLogin: 'Go to sign in',
    done: 'Password updated. All other sessions were signed out. Please sign in with your new password.', missing: 'This reset link is incomplete. Request a new one.', requestNew: 'Request a new link',
    short: 'Use 8–128 characters.', mix: 'Include at least one letter and one number.', mismatch: 'The two passwords do not match.', invalid: 'This reset link is invalid or has expired. Request a new one.', failed: 'Could not update the password. Please try again.', show: 'Show password', hide: 'Hide password' },
  ta: { title: 'புதிய கடவுச்சொல்லை அமைக்கவும்', subtitle: '8–128 எழுத்துகள், குறைந்தது ஒரு எழுத்தும் ஒரு எண்ணும் இருக்க வேண்டும்.', pw: 'புதிய கடவுச்சொல்', confirm: 'புதிய கடவுச்சொல்லை உறுதிப்படுத்தவும்', submit: 'கடவுச்சொல்லைப் புதுப்பி', back: 'உள்நுழைவுக்குத் திரும்பு', toLogin: 'உள்நுழைவுக்குச் செல்',
    done: 'கடவுச்சொல் புதுப்பிக்கப்பட்டது. பிற அனைத்து அமர்வுகளும் வெளியேற்றப்பட்டன. புதிய கடவுச்சொல்லுடன் உள்நுழையவும்.', missing: 'இந்த மீட்டமைப்பு இணைப்பு முழுமையடையவில்லை. புதியதைக் கோரவும்.', requestNew: 'புதிய இணைப்பைக் கோரு',
    short: '8–128 எழுத்துகளைப் பயன்படுத்தவும்.', mix: 'குறைந்தது ஒரு எழுத்தும் ஒரு எண்ணும் சேர்க்கவும்.', mismatch: 'இரண்டு கடவுச்சொற்களும் பொருந்தவில்லை.', invalid: 'இந்த மீட்டமைப்பு இணைப்பு செல்லாதது அல்லது காலாவதியானது. புதியதைக் கோரவும்.', failed: 'கடவுச்சொல்லைப் புதுப்பிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.', show: 'கடவுச்சொல்லைக் காட்டு', hide: 'கடவுச்சொல்லை மறை' },
  hi: { title: 'नया पासवर्ड सेट करें', subtitle: '8–128 अक्षर चुनें, जिनमें कम से कम एक अक्षर और एक अंक हो।', pw: 'नया पासवर्ड', confirm: 'नए पासवर्ड की पुष्टि करें', submit: 'पासवर्ड अपडेट करें', back: 'साइन इन पर वापस जाएँ', toLogin: 'साइन इन पर जाएँ',
    done: 'पासवर्ड अपडेट हो गया। अन्य सभी सत्र साइन आउट कर दिए गए। कृपया नए पासवर्ड से साइन इन करें।', missing: 'यह रीसेट लिंक अधूरा है। नया लिंक मँगवाएँ।', requestNew: 'नया लिंक मँगवाएँ',
    short: '8–128 अक्षर उपयोग करें।', mix: 'कम से कम एक अक्षर और एक अंक शामिल करें।', mismatch: 'दोनों पासवर्ड मेल नहीं खाते।', invalid: 'यह रीसेट लिंक अमान्य है या समाप्त हो चुका है। नया लिंक मँगवाएँ।', failed: 'पासवर्ड अपडेट नहीं हो सका। पुनः प्रयास करें।', show: 'पासवर्ड दिखाएँ', hide: 'पासवर्ड छिपाएँ' },
} as const;

export const ResetPasswordPage: React.FC = () => {
  const { language } = useLanguage();
  const t = T[language as keyof typeof T] || T.en;
  const [params] = useSearchParams();
  // Capture once, then scrub the secret from the address bar / history and stop sending a Referer.
  const [token] = useState(() => params.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [linkDead, setLinkDead] = useState(false);

  useEffect(() => {
    if (window.location.search.includes('token=')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    const meta = document.createElement('meta');
    meta.name = 'referrer';
    meta.content = 'no-referrer';
    document.head.appendChild(meta);
    return () => { document.head.removeChild(meta); };
  }, []);

  const validate = (): string => {
    if (password.length < 8 || password.length > 128) return t.short;
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return t.mix;
    if (password !== confirm) return t.mismatch;
    return '';
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const problem = validate();
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError('');
    try {
      await authApi.resetPassword(token, password);
      setPassword(''); setConfirm('');
      setDone(true);
    } catch (e) {
      const err = e as ApiError;
      if (err.code === 'RESET_TOKEN_INVALID') { setLinkDead(true); setError(t.invalid); }
      else if (err.code === 'WEAK_PASSWORD') setError(err.message || t.mix);
      else setError(t.failed);
    } finally {
      setBusy(false);
    }
  };

  if (!token || linkDead) {
    return (
      <AuthCardShell title={t.title} backTo={{ to: '/auth/login', label: t.back }}>
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm font-semibold text-rose-900"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" /><span>{linkDead ? t.invalid : t.missing}</span></div>
        <Link to="/auth/forgot-password" className="inline-block text-sm font-bold text-emerald-700 underline underline-offset-2 hover:text-emerald-900">{t.requestNew}</Link>
      </AuthCardShell>
    );
  }

  if (done) {
    return (
      <AuthCardShell title={t.title}>
        <div role="status" className="flex items-start gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /><span>{t.done}</span></div>
        <Link to="/auth/login" className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-800 px-4 py-3 text-sm font-extrabold text-white hover:bg-emerald-900">{t.toLogin}</Link>
      </AuthCardShell>
    );
  }

  return (
    <AuthCardShell title={t.title} subtitle={t.subtitle} backTo={{ to: '/auth/login', label: t.back }}>
      <form onSubmit={submit} className="space-y-4">
        {error && <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-900"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" /><span>{error}</span></div>}
        <div className="relative">
          <Input label={t.pw} type={show ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)} leftIcon={<Lock className="h-4 w-4" />} autoComplete="new-password" className="pr-12" />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? t.hide : t.show} aria-pressed={show} className="absolute right-3 top-[34px] rounded-md p-1.5 text-emerald-800 hover:bg-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-600">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
        </div>
        <Input label={t.confirm} type={show ? 'text' : 'password'} required value={confirm} onChange={(e) => setConfirm(e.target.value)} leftIcon={<Lock className="h-4 w-4" />} autoComplete="new-password" />
        <Button variant="gold" size="lg" type="submit" isLoading={busy} className="w-full py-3 text-sm font-extrabold">{t.submit}</Button>
      </form>
    </AuthCardShell>
  );
};

export default ResetPasswordPage;
