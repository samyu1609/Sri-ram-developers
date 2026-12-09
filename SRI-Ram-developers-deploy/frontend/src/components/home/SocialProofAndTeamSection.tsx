import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ChevronDown, Home
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { getFaqs } from '@/data/homeContent';

/* ── 3. Mid-Page Conversion CTA Banner (.bb-cta style) ───────────────────────── */
export const MidPageCtaBanner: React.FC = () => {
  const { language } = useLanguage();
  const isTa = language === 'ta';

  return (
    <section
      className="relative py-20 overflow-hidden text-white"
      style={{
        background: 'linear-gradient(135deg, #2e7d32 0%, #1b5e20 55%, #042017 100%)',
      }}
    >
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%2310b981' fill-opacity='0.10'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}
      />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center relative z-10 space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-[#6ee7b7]">
          <Home className="w-8 h-8" />
        </div>

        <span className="inline-block px-4 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-bold uppercase tracking-[0.16em] text-[#6ee7b7]">
          {isTa ? 'இன்றே இணையுங்கள்' : (language === 'hi' ? 'हमारी लॉन्च यात्रा से जुड़ें' : 'Join Our Launch Journey')}
        </span>

        <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white leading-tight">
          {isTa
            ? 'ஸ்ரீ ராம் சிட்டியில் வீட்டுமனை வாங்கும் பயணத்தைத் தொடங்குங்கள்'
            : (language === 'hi' ? 'अपनी भूमि स्वामित्व यात्रा शुरू करें' : 'Start Your Land Ownership Journey')}
        </h2>

        <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-xl mx-auto font-normal">
          {isTa
            ? 'கிடைக்கும் வீட்டுமனைகள் மற்றும் தளப் பார்வை நேரம் குறித்து எங்கள் அலுவலகத்தைத் தொடர்பு கொள்ளுங்கள்.'
            : (language === 'hi' ? 'उपलब्ध प्लॉट और साइट विज़िट के समय के लिए हमारे कार्यालय से संपर्क करें।' : 'Contact our office for available plots and site visit appointments.')}
        </p>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2">
          <Link
            to="/properties"
            className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-white text-[#1b5e20] hover:bg-[#ecfdf5] font-bold text-sm shadow-lg hover:-translate-y-0.5 transition-all inline-flex items-center justify-center gap-2 text-center"
          >
            <span>{isTa ? 'வீட்டுமனைகளைப் பாருங்கள்' : (language === 'hi' ? 'प्लॉट देखें' : 'Explore Properties')}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </Link>

          <a
            href="#contact"
            className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-transparent border-2 border-white/40 hover:border-white hover:bg-white/10 text-white font-bold text-sm hover:-translate-y-0.5 transition-all inline-flex items-center justify-center text-center"
          >
            {isTa ? 'தலைமை அலுவலகத்தைத் தொடர்பு கொள்ள' : (language === 'hi' ? 'पेरुंदुरै कार्यालय से संपर्क करें' : 'Contact Perundurai Office')}
          </a>
        </div>
      </div>
    </section>
  );
};

/* ── 4. Compact FAQ Accordion (.bb-faq style) ────────────────────────────────── */
export const CompactFaqSection: React.FC = () => {
  const { t, language } = useLanguage();
  const isTa = language === 'ta';
  const faqs = getFaqs(language);
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="py-20 bg-[#f8faf7]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="text-center space-y-3 mb-10">
          <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-100/80 text-[11px] font-bold uppercase tracking-[0.15em] text-[#1b5e20]">
            {isTa ? 'பொதுவான சந்தேகங்கள்' : (language === 'hi' ? 'सामान्य प्रश्न' : 'Common Questions')}
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl font-extrabold text-[#042017]">
            {t('sec.faq_title')}
          </h2>
          <p className="text-sm text-slate-600 font-normal">{t('sec.faq_sub')}</p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                className={`bg-white rounded-2xl border transition-all overflow-hidden ${
                  isOpen
                    ? 'border-[#1b5e20] shadow-[0_6px_24px_rgba(27,94,32,0.08)]'
                    : 'border-emerald-900/10 hover:border-emerald-900/30'
                }`}
              >
                <button
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 font-serif font-bold text-[#042017] text-sm sm:text-base hover:text-[#1b5e20] transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 transition-transform duration-300 ${
                      isOpen ? 'rotate-180 text-[#1b5e20]' : 'text-slate-400'
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-6 pb-5 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3 font-normal animate-fade-in">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="text-center mt-10 pt-8 border-t border-emerald-900/10 space-y-3">
          <p className="text-xs sm:text-sm text-slate-600 font-normal">
            {isTa ? 'மேலும் விபரங்கள் தேவையா?' : (language === 'hi' ? 'प्लॉट या संपत्ति दस्तावेज़ों पर जानकारी चाहिए?' : 'Need details about plots or property documents?')}
          </p>
          <a
            href="#contact"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1b5e20] hover:bg-[#064e3b] text-white font-bold text-xs shadow-sm transition-all"
          >
            <span>{isTa ? 'நேரடியாக தொடர்பு கொள்ள' : (language === 'hi' ? 'कॉर्पोरेट डेस्क से संपर्क करें' : 'Contact Corporate Desk')}</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#6ee7b7]" />
          </a>
        </div>
      </div>
    </section>
  );
};
