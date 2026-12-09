import React from 'react';
import { ArrowRight, Building2, Leaf, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '@/context/LanguageContext';

const copy = {
  en: {
    eyebrow: 'Sri Ram City Home Developers',
    title: 'Property development and construction in Perundurai',
    description: 'Explore residential plots, land development, home construction and the company’s agriculture and sustainable infrastructure activities.',
    property: 'Explore properties',
    contact: 'Contact our office',
    realEstate: 'Real estate and plotted communities',
    construction: 'Home construction and project services',
    sustainability: 'Agriculture and sustainable infrastructure',
  },
  ta: {
    eyebrow: 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ்',
    title: 'பெருந்துறையில் சொத்து மேம்பாடு மற்றும் கட்டுமானம்',
    description: 'வீட்டுமனைகள், நில மேம்பாடு, வீடு கட்டுமானம் மற்றும் நிறுவனத்தின் விவசாயம், நிலையான உள்கட்டமைப்பு செயல்பாடுகளைப் பாருங்கள்.',
    property: 'சொத்துகளைப் பார்க்க',
    contact: 'அலுவலகத்தைத் தொடர்புகொள்ள',
    realEstate: 'ரியல் எஸ்டேட் மற்றும் வீட்டுமனைத் திட்டங்கள்',
    construction: 'வீடு கட்டுமானம் மற்றும் திட்டச் சேவைகள்',
    sustainability: 'விவசாயம் மற்றும் நிலையான உள்கட்டமைப்பு',
  },
  hi: {
    eyebrow: 'श्री राम सिटी होम डेवलपर्स',
    title: 'पेरुंदुरै में संपत्ति विकास और निर्माण',
    description: 'आवासीय प्लॉट, भूमि विकास, घर निर्माण और कंपनी की कृषि तथा सतत अवसंरचना गतिविधियाँ देखें।',
    property: 'संपत्तियाँ देखें',
    contact: 'हमारे कार्यालय से संपर्क करें',
    realEstate: 'रियल एस्टेट और प्लॉटेड समुदाय',
    construction: 'घर निर्माण और परियोजना सेवाएँ',
    sustainability: 'कृषि और सतत अवसंरचना',
  },
};

export const WelcomeMessageSection: React.FC = () => {
  const { language } = useLanguage();
  const c = copy[language === 'ta' ? 'ta' : language === 'hi' ? 'hi' : 'en'];
  const activities = [
    { Icon: Building2, label: c.realEstate },
    { Icon: ArrowRight, label: c.construction },
    { Icon: Leaf, label: c.sustainability },
  ];

  return (
    <section id="welcome" className="bg-page py-14 sm:py-20">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">{c.eyebrow}</p>
          <h2 className="mt-3 text-3xl font-extrabold leading-tight text-brand-950 sm:text-4xl">{c.title}</h2>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-700">{c.description}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/properties" className="inline-flex items-center gap-2 rounded-xl bg-brand-800 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
              {c.property}<ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/contact" className="inline-flex items-center gap-2 rounded-xl border border-brand-800 px-5 py-3 text-sm font-bold text-brand-900 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
              {c.contact}
            </Link>
          </div>
        </div>
        <div className="grid gap-3">
          {activities.map(({ Icon, label }) => (
            <div key={label} className="flex items-center gap-4 rounded-2xl border border-line bg-card p-5 shadow-sm">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-800">
                <Icon className="h-5 w-5" />
              </span>
              <span className="font-semibold text-slate-800">{label}</span>
            </div>
          ))}
          <div className="flex items-center gap-4 rounded-2xl border border-line bg-card p-5 shadow-sm">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-800"><Sun className="h-5 w-5" /></span>
            <span className="font-semibold text-slate-800">{language === 'ta' ? 'சூரிய மற்றும் காற்றாலை ஆற்றல்' : language === 'hi' ? 'सौर और पवन ऊर्जा' : 'Solar and wind energy'}</span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default WelcomeMessageSection;
