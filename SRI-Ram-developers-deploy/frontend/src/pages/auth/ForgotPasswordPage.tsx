import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { useLanguage } from '../../context/LanguageContext';
import { authApi } from '../../services/api';
import { AuthCardShell } from './AuthCardShell';

const T = {
  en: { title: 'Forgot your password?', subtitle: 'Enter your Login ID or registered email. If an account matches, we will email a reset link.', label: 'Login ID or email', submit: 'Send reset link', back: 'Back to sign in',
    done: 'If an account matches, a password reset link has been sent to its registered email. The link works once and expires soon.', failed: 'We could not process this request. Please try again in a moment.' },
  ta: { title: 'கடவுச்சொல்லை மறந்துவிட்டீர்களா?', subtitle: 'உங்கள் உள்நுழைவு ஐடி அல்லது பதிவு செய்த மின்னஞ்சலை உள்ளிடவும். கணக்கு பொருந்தினால் மீட்டமைப்பு இணைப்பை மின்னஞ்சலில் அனுப்புவோம்.', label: 'உள்நுழைவு ஐடி அல்லது மின்னஞ்சல்', submit: 'மீட்டமைப்பு இணைப்பை அனுப்பு', back: 'உள்நுழைவுக்குத் திரும்பு',
    done: 'கணக்கு பொருந்தினால், கடவுச்சொல் மீட்டமைப்பு இணைப்பு பதிவு செய்த மின்னஞ்சலுக்கு அனுப்பப்பட்டிருக்கும். இணைப்பு ஒரு முறை மட்டுமே செயல்படும்; விரைவில் காலாவதியாகும்.', failed: 'இந்தக் கோரிக்கையைச் செயல்படுத்த முடியவில்லை. சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.' },
  hi: { title: 'पासवर्ड भूल गए?', subtitle: 'अपनी लॉगिन आईडी या पंजीकृत ईमेल दर्ज करें। खाता मिलने पर हम रीसेट लिंक ईमेल करेंगे।', label: 'लॉगिन आईडी या ईमेल', submit: 'रीसेट लिंक भेजें', back: 'साइन इन पर वापस जाएँ',
    done: 'यदि कोई खाता मेल खाता है, तो उसके पंजीकृत ईमेल पर पासवर्ड रीसेट लिंक भेज दिया गया है। लिंक एक ही बार काम करता है और जल्द समाप्त हो जाता है।', failed: 'यह अनुरोध पूरा नहीं हो सका। कृपया थोड़ी देर बाद पुनः प्रयास करें।' },
} as const;

export const ForgotPasswordPage: React.FC = () => {
  const { language } = useLanguage();
  const t = T[language as keyof typeof T] || T.en;
  const [identifier, setIdentifier] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || identifier.trim().length < 3) return;
    setBusy(true);
    setError('');
    try {
      await authApi.forgotPassword(identifier.trim());
      setSent(true); // identical outcome for known and unknown accounts
    } catch {
      setError(t.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCardShell title={t.title} subtitle={sent ? undefined : t.subtitle} backTo={{ to: '/auth/login', label: t.back }}>
      {sent ? (
        <div role="status" className="flex items-start gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /><span>{t.done}</span>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-900"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" /><span>{error}</span></div>}
          <Input label={t.label} type="text" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} leftIcon={<Mail className="h-4 w-4" />} autoComplete="username" autoCapitalize="none" spellCheck={false} />
          <Button variant="gold" size="lg" type="submit" isLoading={busy} className="w-full py-3 text-sm font-extrabold">{t.submit}</Button>
        </form>
      )}
    </AuthCardShell>
  );
};

export default ForgotPasswordPage;
