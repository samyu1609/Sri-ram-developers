import React from 'react';
import { ArrowRight, Building2, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '@/context/LanguageContext';

export const AboutHeritageSection: React.FC = () => {
  const { language } = useLanguage();
  const ta = language === 'ta';
  const hi = language === 'hi';
  return <section id="company-introduction" className="bg-[#f8faf7] py-20 sm:py-28">
    <div className="mx-auto grid max-w-[1400px] items-center gap-12 px-6 sm:px-10 lg:grid-cols-12 lg:px-16">
      <div className="relative lg:col-span-6">
        <div className="aspect-[4/5] max-h-[680px] overflow-hidden rounded-[2rem] bg-[#064e3b]">
          <img src="/images/about-masterplan-estate.jpg" alt={ta ? 'நவீன கட்டிட வடிவமைப்பு — விளக்கப் படம்' : hi ? 'आधुनिक वास्तुकला — उदाहरण चित्र' : 'Contemporary architecture, illustrative company imagery'} loading="lazy" className="h-full w-full object-cover" />
        </div>
        <div className="absolute -bottom-5 right-4 max-w-xs rounded-2xl bg-[#064e3b] p-5 text-white shadow-xl sm:right-8">
          <p className="text-xs uppercase tracking-[.18em] text-emerald-200">{ta ? 'தலைமை அலுவலகம்' : hi ? 'मुख्य कार्यालय' : 'Head office'}</p>
          <p className="mt-2 font-serif text-lg">Kumaran Building</p>
          <p className="mt-1 text-sm text-emerald-50/85">Chinna Madathupalayam, Perundurai – 638 052</p>
          <p className="mt-2 border-t border-white/15 pt-2 font-mono text-xs text-emerald-100">{ta ? 'அரசு பதிவு எண்' : hi ? 'पंजीकरण संख्या' : 'Reg No'}: 2012/357</p>
        </div>
      </div>
      <div className="space-y-6 lg:col-span-6 lg:pl-8">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-[#065f46]">{ta ? 'நிறுவன அறிமுகம்' : hi ? 'कंपनी परिचय' : 'A company rooted in Perundurai'}</p>
        <h2 className="font-serif text-4xl font-medium leading-tight tracking-tight text-[#022c22] sm:text-5xl">{ta ? 'நிலம், வீடு மற்றும் வளர்ச்சிக்கான நீண்ட பார்வை.' : hi ? 'भूमि, घर और विकास के लिए एक स्पष्ट दृष्टि।' : 'A considered approach to land, homes and development.'}</h2>
        <p className="max-w-2xl text-base leading-7 text-slate-700">{ta ? 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ் பெருந்துறையில் அமைந்துள்ள நிறுவனம். சொத்து மேம்பாடு மற்றும் கட்டுமானம் அதன் முக்கியப் பணிகள்; விவசாயம், புதுப்பிக்கத்தக்க ஆற்றல் மற்றும் மின்சார வாகனத் துறைகளிலும் அதன் செயல்பாட்டு நோக்கம் விரிகிறது.' : hi ? 'श्री राम सिटी होम डेवलपर्स पेरुंदुरै स्थित कंपनी है। संपत्ति विकास और निर्माण इसके मुख्य कार्य हैं; कृषि, नवीकरणीय ऊर्जा और इलेक्ट्रिक मोबिलिटी भी इसके कार्यक्षेत्र में शामिल हैं।' : 'Sri Ram City Home Developers is based in Perundurai. Property development and construction are central to the company, alongside its stated areas of activity in agriculture, renewable energy and electric mobility.'}</p>
        <p className="text-sm leading-6 text-slate-600">{ta ? 'திட்ட விவரங்கள் மற்றும் ஆவணங்கள் வெளியிடப்பட்ட பதிவுகளின் அடிப்படையில் காட்டப்படும். கிடைப்புத் தகவலை எங்கள் குழுவிடம் உறுதிப்படுத்தவும்.' : hi ? 'परियोजना विवरण और दस्तावेज़ प्रकाशित अभिलेखों के आधार पर दिखाए जाते हैं। उपलब्धता की पुष्टि हमारी टीम से करें।' : 'Project details and documents are shown from published records. Please confirm current availability with our team.'}</p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/about" className="inline-flex items-center gap-2 rounded-full bg-[#064e3b] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#065f46]">{ta ? 'நிறுவனத்தைப் பற்றி' : hi ? 'कंपनी के बारे में' : 'About the company'}<ArrowRight className="h-4 w-4" /></Link>
          <Link to="/approvals" className="inline-flex items-center rounded-full border border-[#064e3b]/30 px-6 py-3.5 text-sm font-semibold text-[#064e3b] transition hover:bg-emerald-50">{ta ? 'வெளியிடப்பட்ட ஆவணங்கள்' : hi ? 'प्रकाशित दस्तावेज़' : 'Published documents'}</Link>
        </div>
      </div>
    </div>
  </section>;
};

export const VisionMissionSection: React.FC = () => {
  const { t } = useLanguage();
  return <section id="vision-mission" className="bg-white pb-20 sm:pb-24">
    <div className="mx-auto grid max-w-[1400px] gap-6 px-6 sm:px-10 md:grid-cols-2 lg:px-16">
      <article className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-8 shadow-[0_8px_30px_rgba(4,32,23,0.05)] transition-colors hover:border-[#34d399]/60">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#34d399]/45 bg-[#ecfdf5] text-[#047857]"><Compass className="h-6 w-6" /></span>
        <h3 className="font-serif text-xl font-bold text-[#042017]">{t('vision.title')}</h3>
        <p className="text-sm font-normal leading-relaxed text-slate-600">{t('vision.desc')}</p>
      </article>
      <article className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-8 shadow-[0_8px_30px_rgba(4,32,23,0.05)] transition-colors hover:border-[#1b5e20]/50">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-[#1b5e20]"><Building2 className="h-6 w-6" /></span>
        <h3 className="font-serif text-xl font-bold text-[#042017]">{t('mission.title')}</h3>
        <p className="text-sm font-normal leading-relaxed text-slate-600">{t('mission.desc')}</p>
      </article>
    </div>
  </section>;
};
