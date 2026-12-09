import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Info, Phone } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { PageHero } from '@/components/public/PageHero';
import { PlanIcon } from '@/components/public/PlanIcon';
import { FUTURE_PLANS, OFFICE, pick } from '@/data/publicContent';

export const FuturePlansPage: React.FC = () => {
  const { language } = useLanguage();
  const ta = language === 'ta';
  const hi = language === 'hi';
  const tx = (en: string, taS: string, hiS?: string) => (ta ? taS : hi ? hiS ?? en : en);
  const [current, ...proposed] = FUTURE_PLANS;

  return (
    <div className="bg-[#f8faf7]">
      <PageHero
        eyebrow={tx('Future plans', 'எதிர்காலத் திட்டங்கள்', 'भविष्य की योजनाएँ')}
        title={tx('Growing beyond land and homes', 'நிலம் மற்றும் வீடுகளுக்கு அப்பால் வளர்ச்சி', 'भूमि और घरों से आगे का विकास')}
        subtitle={tx(
          'Real estate and construction are what we do today. The company profile also lists plans in agriculture, renewable energy, electric mobility, farm houses, exports and aquaculture.',
          'ரியல் எஸ்டேட் மற்றும் கட்டுமானமே இன்று எங்கள் பணி. விவசாயம், புதுப்பிக்கத்தக்க ஆற்றல், மின்சார வாகனம், பண்ணை வீடுகள், ஏற்றுமதி மற்றும் மீன் வளர்ப்புத் திட்டங்களும் நிறுவன சுயவிவரத்தில் பட்டியலிடப்பட்டுள்ளன.',
          'रियल एस्टेट और निर्माण आज हमारा काम है। कंपनी प्रोफ़ाइल में कृषि, नवीकरणीय ऊर्जा, इलेक्ट्रिक मोबिलिटी, फार्म हाउस, निर्यात और जलीय कृषि की योजनाएँ भी हैं।'
        )}
        image="/images/plans/solar.jpg"
      />

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div role="note" className="mb-12 flex gap-3 rounded-2xl border border-aurum-300/60 bg-aurum-50 p-4 text-sm leading-6 text-aurum-700 sm:p-5">
          <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <p>{tx(
            'Items marked “Proposed” are plans from the company profile. They are not completed projects, government approvals or investment offers. Ask the office for the current status.',
            '“முன்மொழிவு” எனக் குறிக்கப்பட்டவை நிறுவன சுயவிவரத்தில் உள்ள திட்டங்கள். அவை முடிக்கப்பட்ட திட்டங்களோ, அரசு அனுமதிகளோ, முதலீட்டு வாய்ப்புகளோ அல்ல. தற்போதைய நிலைக்கு அலுவலகத்தைக் கேளுங்கள்.',
            '“प्रस्तावित” चिह्नित योजनाएँ कंपनी प्रोफ़ाइल से हैं। ये पूरी हुई परियोजनाएँ, सरकारी अनुमोदन या निवेश प्रस्ताव नहीं हैं। वर्तमान स्थिति के लिए कार्यालय से पूछें।'
          )}</p>
        </div>

        {/* Current service */}
        <article className="grid overflow-hidden rounded-3xl bg-[#064e3b] text-white shadow-luxury lg:grid-cols-2">
          <div className="relative min-h-[18rem]">
            <img src={current.image} alt={pick(current.title, language)} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          </div>
          <div className="flex flex-col justify-center gap-5 p-8 sm:p-12">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-200 ring-1 ring-emerald-300/40">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden />{tx('Current service', 'தற்போதைய சேவை', 'वर्तमान सेवा')}
            </span>
            <h2 className="font-serif text-3xl font-semibold sm:text-4xl">{pick(current.title, language)}</h2>
            <p className="text-base leading-7 text-emerald-50/85">{pick(current.summary, language)}</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/properties" className="inline-flex items-center gap-2 rounded-full bg-aurum-300 px-6 py-3 text-sm font-bold text-[#022c22] transition hover:bg-aurum-200">
                {tx('View properties', 'மனைகளைப் பார்க்க', 'संपत्तियाँ देखें')}<ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link to="/construction-guide" className="inline-flex items-center rounded-full border border-white/30 px-6 py-3 text-sm font-semibold transition hover:bg-white/10">
                {tx('Construction guide', 'கட்டுமான வழிகாட்டி', 'निर्माण गाइड')}
              </Link>
            </div>
          </div>
        </article>

        {/* Proposed plans */}
        <h2 className="mt-20 font-serif text-3xl font-semibold tracking-tight text-[#022c22] sm:text-4xl">{tx('Proposed areas', 'முன்மொழியப்பட்ட துறைகள்', 'प्रस्तावित क्षेत्र')}</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {proposed.map((plan) => (
            <article key={plan.id} id={plan.id} className="group flex flex-col overflow-hidden rounded-2xl border border-emerald-950/10 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-luxury">
              <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-[#064e3b] to-[#022c22]">
                {plan.image ? (
                  <img src={plan.image} alt={pick(plan.title, language)} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                ) : (
                  <div className="flex h-full items-center justify-center"><PlanIcon name={plan.icon} className="h-16 w-16 text-aurum-300/80" /></div>
                )}
                <span className="absolute left-3 top-3 rounded-full bg-[#022c22]/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-aurum-200 backdrop-blur">
                  {tx('Proposed', 'முன்மொழிவு', 'प्रस्तावित')}
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-3 p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ecfdf5] text-[#047857]"><PlanIcon name={plan.icon} className="h-5 w-5" /></span>
                  <h3 className="font-serif text-xl font-semibold text-[#022c22]">{pick(plan.title, language)}</h3>
                </div>
                <p className="text-sm leading-6 text-slate-600">{pick(plan.summary, language)}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-20 flex flex-col items-start justify-between gap-6 rounded-3xl bg-gradient-to-r from-[#022c22] to-[#065f46] p-8 text-white sm:flex-row sm:items-center sm:p-10">
          <div>
            <h2 className="font-serif text-2xl font-semibold sm:text-3xl">{tx('Want to know more about a plan?', 'ஒரு திட்டத்தைப் பற்றி மேலும் அறிய வேண்டுமா?', 'किसी योजना के बारे में और जानना चाहते हैं?')}</h2>
            <p className="mt-2 text-sm text-emerald-50/80">{tx('Call or visit the Perundurai office for the latest status.', 'சமீபத்திய நிலைக்கு பெருந்துறை அலுவலகத்தை அழைக்கவும் அல்லது நேரில் வரவும்.', 'नवीनतम स्थिति के लिए पेरुंदुरै कार्यालय को कॉल करें या आएँ।')}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={OFFICE.phoneHref} className="inline-flex items-center gap-2 rounded-full bg-aurum-300 px-6 py-3 text-sm font-bold text-[#022c22] transition hover:bg-aurum-200"><Phone className="h-4 w-4" aria-hidden />{OFFICE.phone}</a>
            <Link to="/contact" className="inline-flex items-center rounded-full border border-white/30 px-6 py-3 text-sm font-semibold transition hover:bg-white/10">{tx('Contact us', 'தொடர்பு கொள்ள', 'संपर्क करें')}</Link>
          </div>
        </div>
      </div>
    </div>
  );
};
