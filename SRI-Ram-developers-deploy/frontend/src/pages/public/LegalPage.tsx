import React from 'react';
import { AlertTriangle, Mail, MapPin, Phone } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { PageHero } from '@/components/public/PageHero';
import { OFFICE, pick, type L10n } from '@/data/publicContent';

type Section = { heading: L10n; body: L10n[] };

const PRIVACY: Section[] = [
  { heading: { en: 'What we collect', ta: 'நாங்கள் சேகரிப்பவை' }, body: [
    { en: 'Enquiry and site-visit forms: your name, phone number, e-mail and message.', ta: 'விசாரணை மற்றும் தளப் பார்வை படிவங்கள்: உங்கள் பெயர், தொலைபேசி எண், மின்னஞ்சல் மற்றும் செய்தி.' },
    { en: 'Portal accounts: identity, address, nominee and KYC documents, bank-transfer references and the receipts issued to you.', ta: 'போர்ட்டல் கணக்குகள்: அடையாளம், முகவரி, நாமினி மற்றும் KYC ஆவணங்கள், வங்கிப் பரிமாற்றக் குறிப்புகள் மற்றும் உங்களுக்கு வழங்கப்பட்ட ரசீதுகள்.' },
  ] },
  { heading: { en: 'How we use it', ta: 'எவ்வாறு பயன்படுத்துகிறோம்' }, body: [
    { en: 'To answer enquiries, arrange site visits, verify identity, match payments to bank statements, issue receipts and keep the records the law requires.', ta: 'விசாரணைகளுக்குப் பதிலளிக்க, தளப் பார்வைகளை ஏற்பாடு செய்ய, அடையாளத்தைச் சரிபார்க்க, பணத்தை வங்கி அறிக்கையுடன் பொருத்த, ரசீதுகளை வழங்க மற்றும் சட்டம் கோரும் பதிவுகளை வைத்திருக்க.' },
    { en: 'We do not sell your personal data.', ta: 'உங்கள் தனிப்பட்ட தரவை நாங்கள் விற்பதில்லை.' },
  ] },
  { heading: { en: 'Who can see it', ta: 'யார் பார்க்க முடியும்' }, body: [
    { en: 'Only staff whose role needs it. Every portal checks the signed-in role, and sensitive actions are recorded in an audit log.', ta: 'தேவைப்படும் பங்குடைய பணியாளர்கள் மட்டுமே. ஒவ்வொரு போர்ட்டலும் உள்நுழைந்த பங்கைச் சரிபார்க்கிறது; முக்கியச் செயல்கள் தணிக்கைப் பதிவில் சேமிக்கப்படுகின்றன.' },
  ] },
  { heading: { en: 'Your choices', ta: 'உங்கள் தேர்வுகள்' }, body: [
    { en: 'You can ask the office to show, correct or update the details we hold about you.', ta: 'நாங்கள் வைத்திருக்கும் உங்கள் விவரங்களைக் காட்ட, திருத்த அல்லது புதுப்பிக்க அலுவலகத்தைக் கேட்கலாம்.' },
  ] },
];

const TERMS: Section[] = [
  { heading: { en: 'Website information', ta: 'இணையதளத் தகவல்' }, body: [
    { en: 'Plot details, prices and availability come from the company’s records and can change. Confirm them with the office before you pay. Images marked illustrative do not show a specific project.', ta: 'மனை விவரங்கள், விலைகள் மற்றும் கிடைப்பு நிறுவனப் பதிவுகளிலிருந்து வருகின்றன; மாறலாம். பணம் செலுத்தும் முன் அலுவலகத்தில் உறுதிசெய்யவும். விளக்கப் படங்கள் குறிப்பிட்ட திட்டத்தைக் காட்டாது.' },
  ] },
  { heading: { en: 'Payments', ta: 'பணம் செலுத்துதல்' }, body: [
    { en: 'Pay only to the company’s bank account. A payment counts once the Accounts team has verified it and issued an official receipt.', ta: 'நிறுவனத்தின் வங்கிக் கணக்கிற்கு மட்டுமே செலுத்தவும். கணக்குக் குழு சரிபார்த்து அதிகாரப்பூர்வ ரசீது வழங்கிய பின்னரே பணம் கணக்கில் சேரும்.' },
    { en: 'The website and portals do not promise guaranteed returns, guaranteed income or automatic payouts.', ta: 'இணையதளமும் போர்ட்டல்களும் உறுதியான வருமானம், உறுதியான வருவாய் அல்லது தானியங்கி பணவழங்கலை உறுதியளிப்பதில்லை.' },
  ] },
  { heading: { en: 'Accounts', ta: 'கணக்குகள்' }, body: [
    { en: 'Keep your login details private. Staff will never ask for your password or one-time code.', ta: 'உங்கள் உள்நுழைவு விவரங்களை ரகசியமாக வைத்திருங்கள். பணியாளர்கள் ஒருபோதும் உங்கள் கடவுச்சொல் அல்லது ஒருமுறைக் குறியீட்டைக் கேட்க மாட்டார்கள்.' },
  ] },
  { heading: { en: 'Future plans', ta: 'எதிர்காலத் திட்டங்கள்' }, body: [
    { en: 'Agriculture, energy, EV, farm house, export and aquaculture plans are proposals, not offers or completed projects.', ta: 'விவசாயம், ஆற்றல், EV, பண்ணை வீடு, ஏற்றுமதி மற்றும் மீன் வளர்ப்புத் திட்டங்கள் முன்மொழிவுகள்; வாய்ப்புகளோ முடிக்கப்பட்ட திட்டங்களோ அல்ல.' },
  ] },
];

export const LegalPage: React.FC<{ kind: 'privacy' | 'terms' }> = ({ kind }) => {
  const { language } = useLanguage();
  const tx = (en: string, ta: string, hi?: string) => (language === 'ta' ? ta : language === 'hi' ? hi ?? en : en);
  const sections = kind === 'privacy' ? PRIVACY : TERMS;
  const title = kind === 'privacy' ? tx('Privacy policy', 'தனியுரிமைக் கொள்கை', 'गोपनीयता नीति') : tx('Terms of use', 'பயன்பாட்டு விதிமுறைகள்', 'उपयोग की शर्तें');

  return (
    <div className="bg-[#f8faf7]">
      <PageHero eyebrow={tx('Legal', 'சட்டத் தகவல்', 'कानूनी')} title={title} />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
        <div role="note" className="mb-10 flex gap-3 rounded-2xl border border-aurum-300/60 bg-aurum-50 p-4 text-sm leading-6 text-aurum-700">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <p>{tx('Draft summary of how this website and its portals work. It is awaiting review by the company’s legal adviser and is not a substitute for your agreement documents.', 'இந்த இணையதளமும் போர்ட்டல்களும் எவ்வாறு செயல்படுகின்றன என்பதன் வரைவுச் சுருக்கம். நிறுவனச் சட்ட ஆலோசகரின் மதிப்பாய்வுக்குக் காத்திருக்கிறது; உங்கள் ஒப்பந்த ஆவணங்களுக்கு மாற்றல்ல.')}</p>
        </div>
        <div className="space-y-10">
          {sections.map((s) => (
            <section key={s.heading.en}>
              <h2 className="font-serif text-2xl font-semibold text-[#022c22]">{pick(s.heading, language)}</h2>
              <div className="mt-3 space-y-3 text-[15px] leading-7 text-slate-700">{s.body.map((b) => <p key={b.en}>{pick(b, language)}</p>)}</div>
            </section>
          ))}
          <section id="grievance" className="scroll-mt-28 rounded-2xl border border-emerald-950/10 bg-white p-6 sm:p-8">
            <h2 className="font-serif text-2xl font-semibold text-[#022c22]">{tx('Grievances and contact', 'புகார்கள் மற்றும் தொடர்பு', 'शिकायत और संपर्क')}</h2>
            <p className="mt-3 text-[15px] leading-7 text-slate-700">{tx('For a complaint about a plot, payment, receipt or your data, contact the head office. Quote your Member ID or receipt number if you have one.', 'மனை, பணம், ரசீது அல்லது உங்கள் தரவு குறித்த புகாருக்கு, தலைமை அலுவலகத்தைத் தொடர்பு கொள்ளவும். உறுப்பினர் அடையாள எண் அல்லது ரசீது எண் இருந்தால் குறிப்பிடவும்.')}</p>
            <ul className="mt-5 space-y-3 text-sm text-slate-700">
              <li className="flex gap-3"><Phone className="h-5 w-5 shrink-0 text-[#047857]" aria-hidden /><a href={OFFICE.phoneHref} className="font-semibold hover:text-[#047857]">{OFFICE.phone}</a></li>
              <li className="flex gap-3"><Mail className="h-5 w-5 shrink-0 text-[#047857]" aria-hidden /><a href={`mailto:${OFFICE.email}`} className="break-all font-semibold hover:text-[#047857]">{OFFICE.email}</a></li>
              <li className="flex gap-3"><MapPin className="h-5 w-5 shrink-0 text-[#047857]" aria-hidden /><span>{pick(OFFICE.address, language)}</span></li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
