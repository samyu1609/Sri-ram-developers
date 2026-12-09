import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import {
  memberRegistrationApi,
  type InvitationInfo,
  type OtpChannel,
  type OtpIssued,
  type RegistrationStatusOut,
} from '@/services/memberOnboardingService';
import { AuthCardShell } from './AuthCardShell';

/**
 * PUBLIC member registration wizard, opened from a Leader's invitation link / QR
 * (/register/member?invite=...).
 *
 * Security notes
 *  - The invitation token is read once and removed from the address bar (history.replaceState).
 *  - The per-applicant registration token is shown by the server once. It is kept in sessionStorage
 *    (this tab only, cleared on submit) so an accidental reload does not strand a half-finished
 *    draft. It can only drive THIS draft; it grants no login and no access to any other record.
 *  - OTP codes are never stored client-side. Passwords live only in component state.
 *  - Aadhaar / PAN / bank inputs appear ONLY if the server says collection is enabled.
 */

type Lang = 'en' | 'ta' | 'hi';

const T: Record<Lang, Record<string, string>> = {
  en: {
    title: 'Member registration', subtitle: 'Enter your Leader reference ID or open the invitation link shared by your Leader. An Admin reviews every application before activation.',
    enterReference: 'Leader reference ID', referenceHint: 'Example: SM-202612-001', continueReference: 'Find Leader',
    checking: 'Checking your invitation…', invalidTitle: 'Invitation not available', invalidBody: 'This link is invalid, expired or no longer active. Please ask your Leader for a new link.',
    full: 'This Leader is not accepting new registrations right now. Please contact your Leader.', invitedBy: 'Invited by', leaderRef: 'Leader reference',
    s1: 'Your details', s2: 'Verify mobile', s3: 'Verify email', s4: 'Create password', s5: 'Consent & submit',
    fullName: 'Full name', parent: 'Father / spouse name (optional)', dob: 'Date of birth', gender: 'Gender (optional)', male: 'Male', female: 'Female', other: 'Other', select: 'Select',
    mobile: 'Mobile number', mobileHint: '10-digit Indian mobile number', email: 'Email address', addr: 'Address', city: 'City', state: 'State', pin: 'PIN code',
    aadhaar: 'Aadhaar number', pan: 'PAN', bankAcct: 'Bank account number', ifsc: 'IFSC', bankName: 'Bank name',
    sensitiveNote: 'These details are encrypted, masked on screen and visible to the Admin only. Your Leader never sees them.',
    continue: 'Continue', back: 'Back',
    sendCode: 'Send code', resend: 'Resend code', resendIn: 'Resend in {s}s', codeLabel: 'Verification code', verify: 'Verify', sentTo: 'Code sent to {to}.', verified: 'Verified',
    devMode: 'DEVELOPMENT MODE: no real message was sent. The code is written to the server development outbox. This mode cannot run in production.',
    notConfigured: 'Verification by {ch} is not set up on this server yet, so it cannot be completed. Please contact support.',
    pw: 'Create password', pw2: 'Confirm password', pwHint: '8–128 characters with at least one letter and one number. Do not use your name, email or mobile number.', show: 'Show password', hide: 'Hide password', savePw: 'Save password',
    consentIntro: 'What happens next: your Leader can see only your name, masked contact details and application status. The Admin reviews your application and, if approved, activates your Member account and gives you a Member Login ID. Registering earns no commission or reward for you or your Leader.',
    acceptPrivacy: 'I have read and accept the Privacy Notice (version {v}).', acceptTerms: 'I have read and accept the Terms (version {v}).', submit: 'Submit for approval',
    doneTitle: 'Application submitted', doneBody: 'Your application is waiting for Admin/KYC approval. You will be able to sign in after it is approved.',
    approvedTitle: 'Application approved', approvedBody: 'Your Member account is active. Your Member Login ID is shown below. Sign in with it and the password you created.', loginId: 'Member Login ID', signIn: 'Go to sign in',
    rejectedTitle: 'Application not approved', reason: 'Reason', rejectedBody: 'Please contact your Leader or the office for help.', refresh: 'Check status',
    required: 'Please fill in this field.', badMobile: 'Enter a valid 10-digit mobile number.', badEmail: 'Enter a valid email address.', badDob: 'You must be 18 or older.', badPin: 'Enter a 6-digit PIN code.', pwMismatch: 'The two passwords do not match.', pwShort: 'Use 8–128 characters.', consentNeed: 'Accept both to continue.', failed: 'Something went wrong. Please try again.',
    keepOpen: 'Keep this tab open. If you reload, your progress in this tab is kept.', home: 'Back to home',
  },
  ta: {
    title: 'உறுப்பினர் பதிவு', subtitle: 'தலைவரின் குறிப்பு எண்ணை உள்ளிடவும் அல்லது அவர் பகிர்ந்த அழைப்பைத் திறக்கவும். நிர்வாகி விண்ணப்பத்தை மதிப்பாய்வு செய்த பிறகே கணக்கு செயல்படும்.',
    enterReference: 'தலைவர் குறிப்பு எண்', referenceHint: 'உதாரணம்: SM-202612-001', continueReference: 'தலைவரைக் கண்டறி',
    checking: 'உங்கள் அழைப்பைச் சரிபார்க்கிறது…', invalidTitle: 'அழைப்பு கிடைக்கவில்லை', invalidBody: 'இந்த இணைப்பு செல்லாதது, காலாவதியானது அல்லது செயலில் இல்லை. புதிய இணைப்பை உங்கள் தலைவரிடம் கேளுங்கள்.',
    full: 'இந்தத் தலைவர் தற்போது புதிய பதிவுகளை ஏற்கவில்லை. உங்கள் தலைவரைத் தொடர்பு கொள்ளுங்கள்.', invitedBy: 'அழைத்தவர்', leaderRef: 'தலைவர் குறிப்பு எண்',
    s1: 'உங்கள் விவரங்கள்', s2: 'கைபேசி சரிபார்ப்பு', s3: 'மின்னஞ்சல் சரிபார்ப்பு', s4: 'கடவுச்சொல்', s5: 'ஒப்புதல் & சமர்ப்பிப்பு',
    fullName: 'முழுப் பெயர்', parent: 'தந்தை / துணைவர் பெயர் (விருப்பம்)', dob: 'பிறந்த தேதி', gender: 'பாலினம் (விருப்பம்)', male: 'ஆண்', female: 'பெண்', other: 'மற்றவை', select: 'தேர்வு செய்க',
    mobile: 'கைபேசி எண்', mobileHint: '10 இலக்க இந்திய கைபேசி எண்', email: 'மின்னஞ்சல் முகவரி', addr: 'முகவரி', city: 'நகரம்', state: 'மாநிலம்', pin: 'அஞ்சல் குறியீடு',
    aadhaar: 'ஆதார் எண்', pan: 'PAN', bankAcct: 'வங்கிக் கணக்கு எண்', ifsc: 'IFSC', bankName: 'வங்கிப் பெயர்',
    sensitiveNote: 'இந்த விவரங்கள் குறியாக்கம் செய்யப்பட்டு, திரையில் மறைக்கப்பட்டு, நிர்வாகிக்கு மட்டுமே தெரியும். உங்கள் தலைவருக்கு ஒருபோதும் தெரியாது.',
    continue: 'தொடர்க', back: 'பின்செல்',
    sendCode: 'குறியீட்டை அனுப்பு', resend: 'மீண்டும் அனுப்பு', resendIn: '{s} வினாடியில் மீண்டும் அனுப்பலாம்', codeLabel: 'சரிபார்ப்புக் குறியீடு', verify: 'சரிபார்', sentTo: '{to} க்கு குறியீடு அனுப்பப்பட்டது.', verified: 'சரிபார்க்கப்பட்டது',
    devMode: 'மேம்பாட்டு முறை: உண்மையான செய்தி எதுவும் அனுப்பப்படவில்லை. குறியீடு சேவையகத்தின் மேம்பாட்டு அவுட்பாக்ஸில் எழுதப்படும். இந்த முறை உற்பத்தியில் இயங்காது.',
    notConfigured: '{ch} வழி சரிபார்ப்பு இந்தச் சேவையகத்தில் இன்னும் அமைக்கப்படவில்லை, எனவே முடிக்க இயலாது. ஆதரவைத் தொடர்பு கொள்ளுங்கள்.',
    pw: 'கடவுச்சொல்லை உருவாக்கு', pw2: 'கடவுச்சொல்லை உறுதிப்படுத்து', pwHint: '8–128 எழுத்துகள், குறைந்தது ஒரு எழுத்தும் ஒரு எண்ணும். உங்கள் பெயர், மின்னஞ்சல் அல்லது கைபேசி எண்ணைப் பயன்படுத்த வேண்டாம்.', show: 'கடவுச்சொல்லைக் காட்டு', hide: 'கடவுச்சொல்லை மறை', savePw: 'கடவுச்சொல்லைச் சேமி',
    consentIntro: 'அடுத்து என்ன: உங்கள் தலைவருக்கு உங்கள் பெயர், மறைக்கப்பட்ட தொடர்பு விவரங்கள் மற்றும் விண்ணப்ப நிலை மட்டுமே தெரியும். நிர்வாகி உங்கள் விண்ணப்பத்தை மதிப்பாய்வு செய்து, அனுமதித்தால் உங்கள் உறுப்பினர் கணக்கைச் செயல்படுத்தி உறுப்பினர் உள்நுழைவு எண்ணை வழங்குவார். பதிவு செய்வதால் உங்களுக்கோ உங்கள் தலைவருக்கோ கமிஷன் அல்லது வெகுமதி கிடைக்காது.',
    acceptPrivacy: 'தனியுரிமை அறிவிப்பை (பதிப்பு {v}) படித்து ஏற்கிறேன்.', acceptTerms: 'விதிமுறைகளை (பதிப்பு {v}) படித்து ஏற்கிறேன்.', submit: 'அனுமதிக்காகச் சமர்ப்பி',
    doneTitle: 'விண்ணப்பம் சமர்ப்பிக்கப்பட்டது', doneBody: 'உங்கள் விண்ணப்பம் நிர்வாகி/KYC அனுமதிக்காகக் காத்திருக்கிறது. அனுமதிக்குப் பின் நீங்கள் உள்நுழையலாம்.',
    approvedTitle: 'விண்ணப்பம் அனுமதிக்கப்பட்டது', approvedBody: 'உங்கள் உறுப்பினர் கணக்கு செயலில் உள்ளது. உங்கள் உறுப்பினர் உள்நுழைவு எண் கீழே உள்ளது. அதையும் நீங்கள் உருவாக்கிய கடவுச்சொல்லையும் பயன்படுத்தி உள்நுழையவும்.', loginId: 'உறுப்பினர் உள்நுழைவு எண்', signIn: 'உள்நுழைவுக்குச் செல்',
    rejectedTitle: 'விண்ணப்பம் அனுமதிக்கப்படவில்லை', reason: 'காரணம்', rejectedBody: 'உதவிக்கு உங்கள் தலைவர் அல்லது அலுவலகத்தைத் தொடர்பு கொள்ளுங்கள்.', refresh: 'நிலையைப் பார்',
    required: 'இந்தப் புலத்தை நிரப்பவும்.', badMobile: 'சரியான 10 இலக்க கைபேசி எண்ணை உள்ளிடவும்.', badEmail: 'சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.', badDob: 'நீங்கள் 18 வயது அல்லது அதற்கு மேல் இருக்க வேண்டும்.', badPin: '6 இலக்க அஞ்சல் குறியீட்டை உள்ளிடவும்.', pwMismatch: 'இரண்டு கடவுச்சொற்களும் பொருந்தவில்லை.', pwShort: '8–128 எழுத்துகளைப் பயன்படுத்தவும்.', consentNeed: 'தொடர இரண்டையும் ஏற்கவும்.', failed: 'ஏதோ தவறு நடந்தது. மீண்டும் முயற்சிக்கவும்.',
    keepOpen: 'இந்தத் தாவலைத் திறந்தே வைத்திருங்கள். மீண்டும் ஏற்றினாலும் இந்தத் தாவலில் உங்கள் முன்னேற்றம் சேமிக்கப்படும்.', home: 'முகப்புக்குத் திரும்பு',
  },
  hi: {
    title: 'सदस्य पंजीकरण', subtitle: 'लीडर रेफरेंस आईडी दर्ज करें या लीडर द्वारा साझा आमंत्रण खोलें। सक्रिय होने से पहले एडमिन आवेदन की समीक्षा करेगा।',
    enterReference: 'लीडर रेफरेंस आईडी', referenceHint: 'उदाहरण: SM-202612-001', continueReference: 'लीडर खोजें',
    checking: 'आपका आमंत्रण जाँचा जा रहा है…', invalidTitle: 'आमंत्रण उपलब्ध नहीं', invalidBody: 'यह लिंक अमान्य है, समाप्त हो चुका है या अब सक्रिय नहीं है। कृपया अपने लीडर से नया लिंक माँगें।',
    full: 'यह लीडर अभी नए पंजीकरण स्वीकार नहीं कर रहा है। कृपया अपने लीडर से संपर्क करें।', invitedBy: 'आमंत्रित करने वाले', leaderRef: 'लीडर रेफरेंस',
    s1: 'आपका विवरण', s2: 'मोबाइल सत्यापन', s3: 'ईमेल सत्यापन', s4: 'पासवर्ड बनाएँ', s5: 'सहमति और जमा करें',
    fullName: 'पूरा नाम', parent: 'पिता / पति-पत्नी का नाम (वैकल्पिक)', dob: 'जन्म तिथि', gender: 'लिंग (वैकल्पिक)', male: 'पुरुष', female: 'महिला', other: 'अन्य', select: 'चुनें',
    mobile: 'मोबाइल नंबर', mobileHint: '10 अंकों का भारतीय मोबाइल नंबर', email: 'ईमेल पता', addr: 'पता', city: 'शहर', state: 'राज्य', pin: 'पिन कोड',
    aadhaar: 'आधार नंबर', pan: 'पैन', bankAcct: 'बैंक खाता संख्या', ifsc: 'IFSC', bankName: 'बैंक का नाम',
    sensitiveNote: 'ये विवरण एन्क्रिप्ट किए जाते हैं, स्क्रीन पर छिपे रहते हैं और केवल एडमिन को दिखते हैं। आपके लीडर को कभी नहीं दिखते।',
    continue: 'आगे बढ़ें', back: 'वापस',
    sendCode: 'कोड भेजें', resend: 'कोड दोबारा भेजें', resendIn: '{s} सेकंड में दोबारा भेजें', codeLabel: 'सत्यापन कोड', verify: 'सत्यापित करें', sentTo: 'कोड {to} पर भेजा गया।', verified: 'सत्यापित',
    devMode: 'डेवलपमेंट मोड: कोई वास्तविक संदेश नहीं भेजा गया। कोड सर्वर के डेवलपमेंट आउटबॉक्स में लिखा जाता है। यह मोड प्रोडक्शन में नहीं चल सकता।',
    notConfigured: 'इस सर्वर पर {ch} से सत्यापन अभी सेट नहीं है, इसलिए पूरा नहीं हो सकता। कृपया सहायता से संपर्क करें।',
    pw: 'पासवर्ड बनाएँ', pw2: 'पासवर्ड की पुष्टि करें', pwHint: '8–128 अक्षर, कम से कम एक अक्षर और एक अंक। अपना नाम, ईमेल या मोबाइल नंबर उपयोग न करें।', show: 'पासवर्ड दिखाएँ', hide: 'पासवर्ड छिपाएँ', savePw: 'पासवर्ड सहेजें',
    consentIntro: 'आगे क्या होगा: आपके लीडर को केवल आपका नाम, छिपे हुए संपर्क विवरण और आवेदन की स्थिति दिखेगी। एडमिन आपके आवेदन की समीक्षा करता है और स्वीकृत होने पर आपका सदस्य खाता सक्रिय कर सदस्य लॉगिन आईडी देता है। पंजीकरण से आपको या आपके लीडर को कोई कमीशन या इनाम नहीं मिलता।',
    acceptPrivacy: 'मैंने गोपनीयता सूचना (संस्करण {v}) पढ़ ली है और स्वीकार करता/करती हूँ।', acceptTerms: 'मैंने नियम व शर्तें (संस्करण {v}) पढ़ ली हैं और स्वीकार करता/करती हूँ।', submit: 'अनुमोदन हेतु जमा करें',
    doneTitle: 'आवेदन जमा हो गया', doneBody: 'आपका आवेदन एडमिन/KYC अनुमोदन की प्रतीक्षा में है। अनुमोदन के बाद आप साइन इन कर सकेंगे।',
    approvedTitle: 'आवेदन स्वीकृत', approvedBody: 'आपका सदस्य खाता सक्रिय है। आपकी सदस्य लॉगिन आईडी नीचे है। इसी और आपके बनाए पासवर्ड से साइन इन करें।', loginId: 'सदस्य लॉगिन आईडी', signIn: 'साइन इन पर जाएँ',
    rejectedTitle: 'आवेदन स्वीकृत नहीं हुआ', reason: 'कारण', rejectedBody: 'सहायता के लिए अपने लीडर या कार्यालय से संपर्क करें।', refresh: 'स्थिति देखें',
    required: 'कृपया यह फ़ील्ड भरें।', badMobile: 'मान्य 10 अंकों का मोबाइल नंबर दर्ज करें।', badEmail: 'मान्य ईमेल पता दर्ज करें।', badDob: 'आपकी आयु 18 वर्ष या अधिक होनी चाहिए।', badPin: '6 अंकों का पिन कोड दर्ज करें।', pwMismatch: 'दोनों पासवर्ड मेल नहीं खाते।', pwShort: '8–128 अक्षर उपयोग करें।', consentNeed: 'आगे बढ़ने के लिए दोनों स्वीकार करें।', failed: 'कुछ गलत हो गया। कृपया पुनः प्रयास करें।',
    keepOpen: 'यह टैब खुला रखें। पेज रीलोड करने पर भी इस टैब में आपकी प्रगति सुरक्षित रहती है।', home: 'होम पर वापस जाएँ',
  },
};

const STORE_KEY = 'srr.memberReg.v1';
interface Stored { id: string; token: string }
const readStored = (): Stored | null => {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    const v = raw ? (JSON.parse(raw) as Stored) : null;
    return v && v.id && v.token ? v : null;
  } catch { return null; }
};
const writeStored = (v: Stored | null) => {
  try { if (v) sessionStorage.setItem(STORE_KEY, JSON.stringify(v)); else sessionStorage.removeItem(STORE_KEY); } catch { /* storage may be blocked */ }
};

type Step = 'loading' | 'reference' | 'invalid' | 'details' | 'mobile' | 'email' | 'password' | 'consent' | 'done';

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
const inputCls = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200 disabled:bg-slate-50';
const btnCls = 'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50';
const ghostBtnCls = 'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50';

const Field: React.FC<{ label: string; hint?: string; error?: string; children: React.ReactElement }> = ({ label, hint, error, children }) => {
  const id = React.useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-bold text-slate-700">{label}</label>
      {React.cloneElement(children as React.ReactElement<Record<string, unknown>>, { id, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-e` : hint ? `${id}-h` : undefined })}
      {error ? <p id={`${id}-e`} role="alert" className="mt-1 text-xs text-rose-700">{error}</p> : hint ? <p id={`${id}-h`} className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
};

const emptyForm = {
  full_name: '', father_or_spouse_name: '', dob: '', gender: '', mobile: '', email: '', address_line1: '', city: '', state: '', postal_code: '',
  aadhaar_number: '', pan_number: '', bank_account_number: '', bank_ifsc: '', bank_name: '',
};

export const MemberRegistrationPage: React.FC = () => {
  const { language } = useLanguage();
  const t = T[(language as Lang) in T ? (language as Lang) : 'en'];
  const [params] = useSearchParams();
  // Capture the invitation token once and scrub it from the address bar / history.
  const [invite, setInvite] = useState(() => params.get('invite') || '');
  const [leaderReference, setLeaderReference] = useState('');
  useEffect(() => {
    if (params.get('invite')) window.history.replaceState(null, '', window.location.pathname);
  }, [params]);

  const [step, setStep] = useState<Step>('loading');
  const [info, setInfo] = useState<InvitationInfo | null>(null);
  const [reg, setReg] = useState<Stored | null>(null);
  const [status, setStatus] = useState<RegistrationStatusOut | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [providerModes, setProviderModes] = useState<{ sms?: string; email?: string }>({});

  // OTP state (per channel the user is on)
  const [code, setCode] = useState('');
  const [otp, setOtp] = useState<OtpIssued | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const cooldownRef = useRef<number | undefined>(undefined);

  // password + consent
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [okPrivacy, setOkPrivacy] = useState(false);
  const [okTerms, setOkTerms] = useState(false);

  const stepFromStatus = (s: RegistrationStatusOut): Step =>
    s.status !== 'DRAFT' ? 'done' : !s.mobile_verified ? 'mobile' : !s.email_verified ? 'email' : !s.password_set ? 'password' : 'consent';

  // Boot: resume a stored draft if there is one, otherwise validate the invitation.
  useEffect(() => {
    let alive = true;
    (async () => {
      memberRegistrationApi.providerStatus().then((p: any) => alive && setProviderModes({ sms: p?.sms?.mode, email: p?.email?.mode })).catch(() => undefined);
      const stored = readStored();
      if (stored) {
        try {
          const s = await memberRegistrationApi.status(stored.id, stored.token);
          if (!alive) return;
          setReg(stored); setStatus(s); setStep(stepFromStatus(s));
          if (s.status !== 'DRAFT') writeStored(stored);
          // Consent versions are needed to submit; fetch them with the invitation when we still have it.
          if (invite) memberRegistrationApi.inspectInvitation(invite).then((i) => alive && setInfo(i)).catch(() => undefined);
          return;
        } catch { writeStored(null); }
      }
      if (!invite) { if (alive) setStep('reference'); return; }
      try {
        const i = await memberRegistrationApi.inspectInvitation(invite);
        if (!alive) return;
        setInfo(i); setStep(i.accepting_registrations ? 'details' : 'invalid');
      } catch { if (alive) setStep('invalid'); }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => window.clearInterval(cooldownRef.current), []);
  const startCooldown = useCallback((secs: number) => {
    window.clearInterval(cooldownRef.current);
    setCooldown(secs);
    cooldownRef.current = window.setInterval(() => setCooldown((c) => { if (c <= 1) { window.clearInterval(cooldownRef.current); return 0; } return c - 1; }), 1000);
  }, []);

  const set = (k: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const sens = info?.sensitive_fields;

  const validateDetails = (): boolean => {
    const e: Record<string, string> = {};
    (['full_name', 'dob', 'address_line1', 'city', 'state'] as const).forEach((k) => { if (!form[k].trim()) e[k] = t.required; });
    const mob = form.mobile.replace(/[\s\-()]/g, '').replace(/^(\+91|91)(?=\d{10}$)/, '');
    if (!/^[6-9]\d{9}$/.test(mob)) e.mobile = t.badMobile;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = t.badEmail;
    if (!/^\d{6}$/.test(form.postal_code.trim())) e.postal_code = t.badPin;
    if (form.dob) {
      const d = new Date(form.dob); const now = new Date();
      let age = now.getFullYear() - d.getFullYear();
      if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age--;
      if (Number.isNaN(age) || age < 18 || age > 110) e.dob = t.badDob;
    }
    setFieldErr(e);
    return Object.keys(e).length === 0;
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await fn(); } catch (err) { setError((err as Error).message || t.failed); } finally { setBusy(false); }
  };

  const findLeader = () => void run(async () => {
    const found = await memberRegistrationApi.invitationByReference(leaderReference);
    const token = new URL(found.invitation_link, window.location.origin).searchParams.get('invite');
    if (!token) throw new Error(t.failed);
    const invitation = await memberRegistrationApi.inspectInvitation(token);
    setInvite(token);
    setInfo(invitation);
    setStep(invitation.accepting_registrations ? 'details' : 'invalid');
  });

  const submitDetails = () => {
    if (!validateDetails()) return;
    void run(async () => {
      const body: Record<string, unknown> = { token: invite };
      (Object.keys(emptyForm) as (keyof typeof emptyForm)[]).forEach((k) => {
        const v = form[k].trim();
        if (v) body[k] = v;
      });
      // Only send sensitive values the server said it collects.
      if (!sens?.aadhaar) delete body.aadhaar_number;
      if (!sens?.pan) delete body.pan_number;
      if (!sens?.bank) { delete body.bank_account_number; delete body.bank_ifsc; delete body.bank_name; }
      const started = await memberRegistrationApi.start(body as never);
      const r = { id: started.registration_id, token: started.registration_token };
      writeStored(r); setReg(r);
      setForm(emptyForm); // do not keep sensitive values in memory longer than needed
      const s = await memberRegistrationApi.status(r.id, r.token);
      setStatus(s); setStep('mobile'); setCode(''); setOtp(null);
    });
  };

  const channelOf = (st: Step): OtpChannel => (st === 'mobile' ? 'MOBILE' : 'EMAIL');
  const sendOtp = () => reg && run(async () => {
    const r = await memberRegistrationApi.sendOtp(reg.id, reg.token, channelOf(step));
    setOtp(r); startCooldown(r.resend_after_seconds || 30);
  });
  const verifyOtp = () => reg && run(async () => {
    const s = await memberRegistrationApi.verifyOtp(reg.id, reg.token, channelOf(step), code.trim());
    setStatus(s); setCode(''); setOtp(null); window.clearInterval(cooldownRef.current); setCooldown(0);
    setStep(stepFromStatus(s));
  });
  const savePassword = () => {
    if (pw.length < 8 || pw.length > 128) { setError(t.pwShort); return; }
    if (pw !== pw2) { setError(t.pwMismatch); return; }
    if (!reg) return;
    void run(async () => {
      const s = await memberRegistrationApi.setPassword(reg.id, reg.token, pw, pw2);
      setPw(''); setPw2(''); setStatus(s); setStep('consent');
    });
  };
  const submitConsent = () => {
    if (!okPrivacy || !okTerms) { setError(t.consentNeed); return; }
    const privacy = status?.privacy_notice_version ?? info?.privacy_notice_version;
    const terms = status?.terms_version ?? info?.terms_version;
    if (!reg || !privacy || !terms) { setError(t.failed); return; }
    void run(async () => {
      const s = await memberRegistrationApi.submit(reg.id, reg.token, { privacy, terms });
      setStatus(s); setStep('done');
    });
  };
  const refreshStatus = () => reg && run(async () => { setStatus(await memberRegistrationApi.status(reg.id, reg.token)); });

  const steps: { id: Step; label: string }[] = useMemo(() => ([
    { id: 'details', label: t.s1 }, { id: 'mobile', label: t.s2 }, { id: 'email', label: t.s3 }, { id: 'password', label: t.s4 }, { id: 'consent', label: t.s5 },
  ]), [t]);
  const idx = steps.findIndex((s) => s.id === step);

  const Err = error ? <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span></div> : null;

  if (step === 'loading') {
    return <AuthCardShell title={t.title}><div className="flex items-center gap-2 text-sm text-slate-600" role="status"><Loader2 className="h-4 w-4 animate-spin" />{t.checking}</div></AuthCardShell>;
  }
  if (step === 'reference') {
    return (
      <AuthCardShell title={t.title} subtitle={t.subtitle} backTo={{ to: '/', label: t.home }}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); findLeader(); }}>
          <Field label={t.enterReference} hint={t.referenceHint}>
            <input className={inputCls} value={leaderReference} onChange={(e) => setLeaderReference(e.target.value.toUpperCase())}
              autoComplete="off" maxLength={30} required />
          </Field>
          {Err}
          <button type="submit" className={btnCls} disabled={busy || !leaderReference.trim()}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}{t.continueReference}
          </button>
        </form>
      </AuthCardShell>
    );
  }
  if (step === 'invalid') {
    return (
      <AuthCardShell title={t.invalidTitle} backTo={{ to: '/', label: t.home }}>
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{info && !info.accepting_registrations ? t.full : t.invalidBody}</div>
      </AuthCardShell>
    );
  }

  if (step === 'done' && status) {
    return (
      <AuthCardShell title={status.status === 'APPROVED' ? t.approvedTitle : status.status === 'REJECTED' ? t.rejectedTitle : t.doneTitle}>
        {status.status === 'APPROVED' ? (
          <>
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />{t.approvedBody}</div>
            <div><div className="text-xs font-bold uppercase text-slate-500">{t.loginId}</div><div className="mt-1 font-mono text-xl font-extrabold text-emerald-900">{status.member_login_id}</div></div>
            <Link to="/auth/login" className={btnCls}>{t.signIn}</Link>
          </>
        ) : status.status === 'REJECTED' ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
            <p>{t.rejectedBody}</p>{status.status_reason && <p className="mt-2"><strong>{t.reason}:</strong> {status.status_reason}</p>}
          </div>
        ) : (
          <>
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />{t.doneBody}</div>
            {Err}
            <button type="button" className={ghostBtnCls} onClick={refreshStatus} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{t.refresh}</button>
          </>
        )}
      </AuthCardShell>
    );
  }

  const consentPrivacy = status?.privacy_notice_version ?? info?.privacy_notice_version ?? '';
  const consentTerms = status?.terms_version ?? info?.terms_version ?? '';
  const isOtpStep = step === 'mobile' || step === 'email';
  const chLabel = step === 'mobile' ? 'SMS' : 'Email';
  const mode = step === 'mobile' ? providerModes.sms : providerModes.email;

  return (
    <AuthCardShell title={t.title} subtitle={t.subtitle}>
      {info && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900"><ShieldCheck className="mr-1 inline h-4 w-4" />{t.invitedBy}: <strong>{info.leader_name}</strong> · {t.leaderRef}: <span className="font-mono">{info.leader_reference_id}</span></p>}
      <ol className="flex flex-wrap gap-1.5 text-[11px] font-bold" aria-label="Progress">
        {steps.map((s, i) => (
          <li key={s.id} aria-current={i === idx ? 'step' : undefined} className={`rounded-full px-2.5 py-1 ${i === idx ? 'bg-emerald-800 text-white' : i < idx ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>{i + 1}. {s.label}</li>
        ))}
      </ol>

      {step === 'details' && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submitDetails(); }} noValidate>
          <Field label={t.fullName} error={fieldErr.full_name}><input className={inputCls} value={form.full_name} onChange={set('full_name')} autoComplete="name" maxLength={150} /></Field>
          <Field label={t.parent}><input className={inputCls} value={form.father_or_spouse_name} onChange={set('father_or_spouse_name')} maxLength={150} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.dob} error={fieldErr.dob}><input type="date" className={inputCls} value={form.dob} onChange={set('dob')} autoComplete="bday" /></Field>
            <Field label={t.gender}>
              <select className={inputCls} value={form.gender} onChange={set('gender')}><option value="">{t.select}</option><option value="MALE">{t.male}</option><option value="FEMALE">{t.female}</option><option value="OTHER">{t.other}</option></select>
            </Field>
          </div>
          <Field label={t.mobile} hint={t.mobileHint} error={fieldErr.mobile}><input type="tel" inputMode="numeric" className={inputCls} value={form.mobile} onChange={set('mobile')} autoComplete="tel" /></Field>
          <Field label={t.email} error={fieldErr.email}><input type="email" className={inputCls} value={form.email} onChange={set('email')} autoComplete="email" /></Field>
          <Field label={t.addr} error={fieldErr.address_line1}><input className={inputCls} value={form.address_line1} onChange={set('address_line1')} autoComplete="street-address" maxLength={255} /></Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t.city} error={fieldErr.city}><input className={inputCls} value={form.city} onChange={set('city')} /></Field>
            <Field label={t.state} error={fieldErr.state}><input className={inputCls} value={form.state} onChange={set('state')} /></Field>
            <Field label={t.pin} error={fieldErr.postal_code}><input inputMode="numeric" maxLength={6} className={inputCls} value={form.postal_code} onChange={set('postal_code')} autoComplete="postal-code" /></Field>
          </div>
          {(sens?.aadhaar || sens?.pan || sens?.bank) && (
            <fieldset className="space-y-4 rounded-xl border border-slate-200 p-3">
              <p className="text-xs text-slate-600">{t.sensitiveNote}</p>
              {sens?.aadhaar && <Field label={t.aadhaar}><input inputMode="numeric" autoComplete="off" className={inputCls} value={form.aadhaar_number} onChange={set('aadhaar_number')} maxLength={14} /></Field>}
              {sens?.pan && <Field label={t.pan}><input autoComplete="off" className={`${inputCls} uppercase`} value={form.pan_number} onChange={set('pan_number')} maxLength={10} /></Field>}
              {sens?.bank && (
                <>
                  <Field label={t.bankName}><input autoComplete="off" className={inputCls} value={form.bank_name} onChange={set('bank_name')} maxLength={100} /></Field>
                  <Field label={t.bankAcct}><input inputMode="numeric" autoComplete="off" className={inputCls} value={form.bank_account_number} onChange={set('bank_account_number')} maxLength={18} /></Field>
                  <Field label={t.ifsc}><input autoComplete="off" className={`${inputCls} uppercase`} value={form.bank_ifsc} onChange={set('bank_ifsc')} maxLength={11} /></Field>
                </>
              )}
            </fieldset>
          )}
          {Err}
          <button type="submit" className={btnCls} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{t.continue}</button>
          <p className="text-xs text-slate-500">{t.keepOpen}</p>
        </form>
      )}

      {isOtpStep && status && (
        <div className="space-y-4">
          <p className="text-sm text-slate-700">{fill(t.sentTo, { to: step === 'mobile' ? status.mobile_masked : status.email_masked })}</p>
          {mode === 'LOCAL_DEV' && <div role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">{t.devMode}</div>}
          {mode === 'NOT_CONFIGURED' ? (
            <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{fill(t.notConfigured, { ch: chLabel })}</div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={ghostBtnCls} onClick={sendOtp} disabled={busy || cooldown > 0}>
                  {otp ? (cooldown > 0 ? fill(t.resendIn, { s: cooldown }) : t.resend) : t.sendCode}
                </button>
              </div>
              {otp && (
                <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void verifyOtp(); }}>
                  <Field label={t.codeLabel}><input inputMode="numeric" autoComplete="one-time-code" className={`${inputCls} tracking-[0.4em]`} value={code} maxLength={10} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></Field>
                  <button type="submit" className={btnCls} disabled={busy || code.length < 4}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{t.verify}</button>
                </form>
              )}
            </>
          )}
          {Err}
        </div>
      )}

      {step === 'password' && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); savePassword(); }}>
          <Field label={t.pw} hint={t.pwHint}>
            <input type={showPw ? 'text' : 'password'} autoComplete="new-password" className={inputCls} value={pw} onChange={(e) => setPw(e.target.value)} maxLength={128} />
          </Field>
          <Field label={t.pw2}><input type={showPw ? 'text' : 'password'} autoComplete="new-password" className={inputCls} value={pw2} onChange={(e) => setPw2(e.target.value)} maxLength={128} /></Field>
          <button type="button" className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 underline" onClick={() => setShowPw((v) => !v)}>
            {showPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}{showPw ? t.hide : t.show}
          </button>
          {Err}
          <button type="submit" className={btnCls} disabled={busy || !pw || !pw2}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{t.savePw}</button>
        </form>
      )}

      {step === 'consent' && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submitConsent(); }}>
          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{t.consentIntro}</p>
          <label className="flex items-start gap-2 text-sm text-slate-800"><input type="checkbox" className="mt-1 h-4 w-4" checked={okPrivacy} onChange={(e) => setOkPrivacy(e.target.checked)} />{fill(t.acceptPrivacy, { v: consentPrivacy })}</label>
          <label className="flex items-start gap-2 text-sm text-slate-800"><input type="checkbox" className="mt-1 h-4 w-4" checked={okTerms} onChange={(e) => setOkTerms(e.target.checked)} />{fill(t.acceptTerms, { v: consentTerms })}</label>
                    {Err}
          <button type="submit" className={btnCls} disabled={busy || !okPrivacy || !okTerms || !consentPrivacy || !consentTerms}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{t.submit}</button>
        </form>
      )}
    </AuthCardShell>
  );
};
