import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { CrestMark } from '@/components/common/BrandLogos';
import { BRAND_NAMES } from '@/components/common/BrandName';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { LanguageSwitcher } from '../../components/common/LanguageSwitcher';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { permissionService } from '../../services/permissionService';
import type { ApiError } from '../../services/api';

const EXTRA = {
  en: { caps: 'Caps Lock is on', aside: 'Property services, member resources and account support in one place.', points: ['Secure account access', 'Clear account information', 'Help when you need it'] },
  ta: { caps: 'Caps Lock இயக்கத்தில் உள்ளது', aside: 'சொத்து சேவைகள், உறுப்பினர் தகவல்கள் மற்றும் கணக்கு உதவி அனைத்தும் ஒரே இடத்தில்.', points: ['பாதுகாப்பான கணக்கு அணுகல்', 'தெளிவான கணக்கு விவரங்கள்', 'தேவையான நேரத்தில் உதவி'] },
  hi: { caps: 'Caps Lock चालू है', aside: 'संपत्ति सेवाएँ, सदस्य जानकारी और खाता सहायता—सब एक ही जगह।', points: ['सुरक्षित खाता प्रवेश', 'खाते की स्पष्ट जानकारी', 'ज़रूरत पड़ने पर सहायता'] },
};

// Server error codes -> localized, non-leaky messages. Anything unmapped falls back to the generic text.
const ERRORS = {
  en: {
    PORTAL_MISMATCH: (mine: string) => `This account cannot sign in to the selected portal. Use the ${mine} portal.`,
    TOO_MANY_ATTEMPTS: 'Too many failed sign-in attempts. Please wait a few minutes and try again.',
    ACCOUNT_INACTIVE: 'This account is inactive. Contact the administrator.',
    ACCOUNT_PENDING_APPROVAL: 'Your membership is pending approval.',
    NO_PORTAL_ROLE: 'This account has no portal access assigned. Contact the administrator.',
    NETWORK: 'Could not reach the server. Check your connection and try again.',
  },
  ta: {
    PORTAL_MISMATCH: (mine: string) => `இந்தக் கணக்கு தேர்ந்தெடுத்த தளத்தில் உள்நுழைய முடியாது. ${mine} தளத்தைப் பயன்படுத்தவும்.`,
    TOO_MANY_ATTEMPTS: 'பல முறை தவறான உள்நுழைவு முயற்சிகள். சில நிமிடங்கள் காத்திருந்து மீண்டும் முயற்சிக்கவும்.',
    ACCOUNT_INACTIVE: 'இந்தக் கணக்கு செயலில் இல்லை. நிர்வாகியைத் தொடர்புகொள்ளவும்.',
    ACCOUNT_PENDING_APPROVAL: 'உங்கள் உறுப்பினர் சேர்க்கை அனுமதிக்காகக் காத்திருக்கிறது.',
    NO_PORTAL_ROLE: 'இந்தக் கணக்கிற்கு தள அணுகல் ஒதுக்கப்படவில்லை. நிர்வாகியைத் தொடர்புகொள்ளவும்.',
    NETWORK: 'சேவையகத்தை அணுக முடியவில்லை. இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.',
  },
  hi: {
    PORTAL_MISMATCH: (mine: string) => `यह खाता चुने गए पोर्टल में साइन इन नहीं कर सकता। ${mine} पोर्टल का उपयोग करें।`,
    TOO_MANY_ATTEMPTS: 'कई बार गलत साइन-इन प्रयास हुए। कुछ मिनट रुककर पुनः प्रयास करें।',
    ACCOUNT_INACTIVE: 'यह खाता निष्क्रिय है। प्रशासक से संपर्क करें।',
    ACCOUNT_PENDING_APPROVAL: 'आपकी सदस्यता स्वीकृति की प्रतीक्षा में है।',
    NO_PORTAL_ROLE: 'इस खाते को कोई पोर्टल एक्सेस नहीं दिया गया है। प्रशासक से संपर्क करें।',
    NETWORK: 'सर्वर तक नहीं पहुँच सके। अपना कनेक्शन जाँचकर पुनः प्रयास करें।',
  },
} as const;

const IDENTIFIER = {
  en: { label: 'Phone number, email or Login ID', placeholder: 'Enter phone number, email or Login ID', subtitle: 'Sign in to your Sri Ram City account.' },
  ta: { label: 'தொலைபேசி எண், மின்னஞ்சல் அல்லது உள்நுழைவு ஐடி', placeholder: 'தொலைபேசி எண், மின்னஞ்சல் அல்லது ஐடியை உள்ளிடவும்', subtitle: 'உங்கள் ஸ்ரீ ராம் சிட்டி கணக்கில் நுழையவும்.' },
  hi: { label: 'फ़ोन नंबर, ईमेल या लॉगिन आईडी', placeholder: 'फ़ोन नंबर, ईमेल या लॉगिन आईडी दर्ज करें', subtitle: 'अपने श्री राम सिटी खाते में साइन इन करें।' },
} as const;

const copy = {
  en: {
    title: 'Welcome back', subtitle: 'Sign in with your phone number, email or Login ID.', email: 'Email address', password: 'Password', remember: 'Remember me',
    forgot: 'Need help signing in?', submit: 'Sign in securely', home: 'Home',
    invalid: 'Sign-in failed. Check your email and password.', show: 'Show password', hide: 'Hide password',
  },
  ta: {
    title: 'மீண்டும் வரவேற்கிறோம்', subtitle: 'தொலைபேசி எண், மின்னஞ்சல் அல்லது உள்நுழைவு ஐடியுடன் நுழையவும்.', email: 'மின்னஞ்சல் முகவரி', password: 'கடவுச்சொல்', remember: 'என்னை நினைவில் கொள்',
    forgot: 'உள்நுழைய உதவி வேண்டுமா?', submit: 'பாதுகாப்பாக உள்நுழை', home: 'முகப்பு',
    invalid: 'உள்நுழைவு தோல்வியடைந்தது. மின்னஞ்சல் மற்றும் கடவுச்சொல்லைச் சரிபார்க்கவும்.', show: 'கடவுச்சொல்லைக் காட்டு', hide: 'கடவுச்சொல்லை மறை',
  },
  hi: {
    title: 'वापसी पर स्वागत है', subtitle: 'फ़ोन नंबर, ईमेल या लॉगिन आईडी से साइन इन करें।', email: 'ईमेल पता', password: 'पासवर्ड', remember: 'मुझे याद रखें',
    forgot: 'साइन इन में सहायता चाहिए?', submit: 'सुरक्षित रूप से साइन इन करें', home: 'मुख्य पृष्ठ',
    invalid: 'साइन इन विफल हुआ। ईमेल और पासवर्ड जाँचें।', show: 'पासवर्ड दिखाएँ', hide: 'पासवर्ड छिपाएँ',
  },
};

export const LoginPage: React.FC = () => {
  const { login, isAuthenticated, user, loading: sessionLoading } = useAuth();
  const { language } = useLanguage();
  const text = copy[language as keyof typeof copy] || copy.en;
  const errors = ERRORS[language as keyof typeof ERRORS] || ERRORS.en;
  const idText = IDENTIFIER[language as keyof typeof IDENTIFIER] || IDENTIFIER.en;
  const brand = BRAND_NAMES[language];
  const extra = EXTRA[language];
  const [capsOn, setCapsOn] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Already signed in (e.g. session restored from the refresh cookie): go straight to the dashboard.
  useEffect(() => {
    if (!sessionLoading && isAuthenticated && user) {
      navigate(permissionService.getDashboardRouteForRole(user.role), { replace: true });
    }
  }, [sessionLoading, isAuthenticated, user, navigate]);

  const describe = (error: ApiError): string => {
    switch (error?.code) {
      case 'PORTAL_MISMATCH': {
        const eligible: string[] = Array.isArray(error.details?.eligible_portals) ? error.details.eligible_portals : [];
        return errors.PORTAL_MISMATCH(eligible.join(' / ') || 'your account');
      }
      case 'TOO_MANY_ATTEMPTS': return errors.TOO_MANY_ATTEMPTS;
      case 'ACCOUNT_INACTIVE': return errors.ACCOUNT_INACTIVE;
      case 'ACCOUNT_PENDING_APPROVAL': return errors.ACCOUNT_PENDING_APPROVAL;
      case 'NO_PORTAL_ROLE': return errors.NO_PORTAL_ROLE;
      default:
        if (!error?.status) return errors.NETWORK;
        // 401 bad credentials and everything else: one generic message, never which part was wrong.
        return text.invalid;
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setErrorMsg('');
    setLoading(true);
    try {
      // Let the server resolve the account role; credentials are never shown in this page.
      const session = await login(identifier, password);
      const home = permissionService.getDashboardRouteForRole(session.user.role);
      const base = '/' + home.split('/')[1];
      const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
      const target = from?.pathname && from.pathname.startsWith(base + '/') ? `${from.pathname}${from.search || ''}` : home;
      navigate(target, { replace: true });
    } catch (error) {
      setPassword('');
      setErrorMsg(describe(error as ApiError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={`min-h-screen bg-gradient-to-br from-emerald-50 via-white to-emerald-100 p-4 sm:p-8 flex items-center justify-center ${language === 'ta' ? 'font-tamil' : ''}`}>
      <section className="w-full max-w-7xl min-h-[min(88vh,820px)] overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-[0_25px_60px_-15px_rgba(6,95,70,0.3)] lg:grid lg:grid-cols-12">
        <aside className="relative overflow-hidden bg-gradient-to-b from-[#065f46] via-[#064e3b] to-[#022c22] p-7 text-white sm:p-10 lg:col-span-5 lg:p-12 flex flex-col justify-between min-h-64 lg:min-h-[min(88vh,820px)]">
          <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div className="relative">
            <div className="flex items-center gap-3">
              <CrestMark size="xs" className="h-8 w-auto" />
              <div><div className="font-serif text-lg font-black uppercase tracking-wide">{brand.main}</div><div className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-200">{brand.sub}</div></div>
            </div>
            <div className="my-5 h-1 w-14 rounded-full bg-white/80" />
            <p className="max-w-sm text-base leading-relaxed text-emerald-50 sm:text-lg">{extra.aside}</p>
          </div>
          <div className="relative my-8 hidden lg:block">
            <p className="max-w-md font-serif text-3xl font-bold leading-snug text-white">{language === 'ta' ? 'உங்கள் கணக்கு. உங்கள் சேவைகள்.' : language === 'hi' ? 'आपका खाता। आपकी सेवाएँ।' : 'Your account. Your services.'}</p>
            <ul className="mt-6 space-y-4">
              {extra.points.map((point) => (
                <li key={point} className="flex items-start gap-3 text-base leading-relaxed text-emerald-50"><span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-300" />{point}</li>
              ))}
            </ul>
          </div>
          <div className="relative hidden border-t border-white/20 pt-4 text-xs font-semibold text-emerald-100 lg:block">{language === 'ta' ? 'தமிழ்நாடு · ஈரோடு' : language === 'hi' ? 'तमिलनाडु · इरोड' : 'Tamil Nadu · Erode'}</div>
        </aside>

        <div className="flex items-center p-7 sm:p-10 lg:col-span-7 lg:p-16">
          <div className="mx-auto w-full max-w-2xl space-y-8">
            <header className="flex flex-col-reverse gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0"><div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-emerald-700"><ShieldCheck className="h-4 w-4" />{language === 'ta' ? 'பாதுகாப்பான நுழைவு' : language === 'hi' ? 'सुरक्षित प्रवेश' : 'Secure access'}</div><h1 className="mt-2 text-3xl font-extrabold text-emerald-950 sm:text-4xl">{text.title}</h1><p className="mt-2 text-base text-slate-600 sm:text-lg">{idText.subtitle}</p></div>
              <div className="flex shrink-0 items-center justify-between gap-2 sm:flex-col sm:items-end"><Link to="/" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-50"><ArrowLeft className="h-3.5 w-3.5" />{text.home}</Link><LanguageSwitcher variant="light" /></div>
            </header>

            {errorMsg && <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm font-semibold text-rose-900"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" /><span>{errorMsg}</span></div>}

            <form onSubmit={submit} className="space-y-6">
              <Input label={idText.label} type="text" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder={idText.placeholder} leftIcon={<Mail className="h-4 w-4" />} autoComplete="username" autoCapitalize="none" spellCheck={false} />
              <div className="relative"><Input label={text.password} type={showPassword ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)} onKeyUp={(e) => setCapsOn(e.getModifierState('CapsLock'))} placeholder="••••••••••••" leftIcon={<Lock className="h-4 w-4" />} autoComplete="current-password" className="pr-12" /><button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? text.hide : text.show} aria-pressed={showPassword} className="absolute right-3 top-[34px] rounded-md p-1.5 text-emerald-800 hover:bg-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-600">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
              {capsOn && <p role="status" className="text-xs font-bold text-amber-700">{extra.caps}</p>}
              <div className="flex flex-wrap items-center justify-end gap-3 text-xs">

                <Link to="/auth/forgot-password" className="font-bold text-emerald-700 underline underline-offset-2 hover:text-emerald-900">{text.forgot}</Link>
              </div>
              <Button variant="gold" size="lg" type="submit" isLoading={loading} rightIcon={<ArrowRight className="h-4 w-4 shrink-0" />} className="mt-2 w-full py-4 text-base font-extrabold tracking-wide">{text.submit}</Button>
            </form>
            <div className="flex items-center justify-between gap-3 border-t border-emerald-50 pt-4 text-xs font-semibold text-slate-700"><span>{language === 'ta' ? 'புதியவரா?' : language === 'hi' ? 'पहली बार आए हैं?'  : 'New here?'}</span><Link to="/auth/register" className="flex items-center gap-1 font-extrabold text-emerald-700 underline underline-offset-2 hover:text-emerald-900">{language === 'ta' ? 'பதிவு செய்க' : language === 'hi' ? 'पंजीकरण करें' : 'Register'}<ArrowRight className="h-4 w-4" /></Link></div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default LoginPage;
