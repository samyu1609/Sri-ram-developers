import React from 'react';
import { ArrowRight, Building2, Car, Compass, Hammer, Leaf, Ship, Sun, Wind, Zap } from 'lucide-react';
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

export const ServicesAndTurnkeySection: React.FC = () => {
  const { language } = useLanguage();
  const ta = language === 'ta';
  const hi = language === 'hi';
  const title = ta ? 'ஒருங்கிணைந்த வளர்ச்சிக்கான துறைகள்' : hi ? 'विकास के लिए कार्यक्षेत्र' : 'Areas of work, connected by place';
  const intro = ta ? 'நிறுவனத்தின் வணிகத் துறைகள்; இங்கு உள்ள படங்கள் விளக்கத்திற்கானவை, குறிப்பிட்ட திட்டங்களைக் குறிக்காது.' : hi ? 'कंपनी के कार्यक्षेत्र; यहाँ की तस्वीरें उदाहरण के लिए हैं और किसी विशिष्ट परियोजना को नहीं दर्शातीं।' : 'The company’s stated business areas. Images are illustrative and do not represent specific projects.';
  const cards = [
    { icon: Building2, title: ta ? 'சொத்து மேம்பாடு' : hi ? 'संपत्ति विकास' : 'Property development', body: ta ? 'குடியிருப்பு நிலங்கள் மற்றும் தளத் திட்டங்கள்.' : hi ? 'आवासीय भूमि और साइट योजना।' : 'Residential land and site planning.' },
    { icon: Hammer, title: ta ? 'கட்டிடக்கலை & கட்டுமானம்' : hi ? 'वास्तुकला और निर्माण' : 'Architecture & construction', body: ta ? 'வீடு மற்றும் கட்டுமானத் திட்டச் சேவைகள்.' : hi ? 'घर और निर्माण परियोजना सेवाएँ।' : 'Home and construction project services.' },
    { icon: Leaf, title: ta ? 'விவசாயம் & பண்ணை வீடுகள்' : hi ? 'कृषि और फार्म हाउस' : 'Agriculture & farm houses', body: ta ? 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் விவசாயம் மற்றும் பண்ணை வீடுகள் பட்டியலிடப்பட்டுள்ளன. நடப்பு திட்டங்களை அலுவலகத்தில் உறுதிசெய்யவும்.' : hi ? 'दिए गए कंपनी प्रोफ़ाइल में कृषि और फार्म हाउस सूचीबद्ध हैं। वर्तमान परियोजनाओं की पुष्टि कार्यालय से करें।' : 'Agriculture and farm houses are listed in the supplied company profile. Confirm current projects with the office.' },
    { icon: Sun, title: ta ? 'சூரிய மின் நிலையங்கள்' : hi ? 'सौर ऊर्जा संयंत्र' : 'Solar plants', body: ta ? 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் சூரிய மின் நிலையங்கள் பட்டியலிடப்பட்டுள்ளன. நடப்பு திட்டங்களை அலுவலகத்தில் உறுதிசெய்யவும்.' : hi ? 'दिए गए कंपनी प्रोफ़ाइल में सौर संयंत्र सूचीबद्ध हैं। वर्तमान परियोजनाओं की पुष्टि कार्यालय से करें।' : 'Solar plants are listed in the supplied company profile. Confirm current projects with the office.' },
    { icon: Wind, title: ta ? 'காற்றாலைகள்' : hi ? 'पवन चक्कियाँ' : 'Wind mills', body: ta ? 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் காற்றாலைகள் பட்டியலிடப்பட்டுள்ளன. நடப்பு திட்டங்களை அலுவலகத்தில் உறுதிசெய்யவும்.' : hi ? 'दिए गए कंपनी प्रोफ़ाइल में पवन चक्कियाँ सूचीबद्ध हैं। वर्तमान परियोजनाओं की पुष्टि कार्यालय से करें।' : 'Wind mills are listed in the supplied company profile. Confirm current projects with the office.' },
    { icon: Zap, title: ta ? 'EV சார்ஜர்கள்' : hi ? 'EV चार्जर' : 'EV chargers', body: ta ? 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் EV சார்ஜர்கள் பட்டியலிடப்பட்டுள்ளன. நடப்பு சேவைகளை அலுவலகத்தில் உறுதிசெய்யவும்.' : hi ? 'दिए गए कंपनी प्रोफ़ाइल में EV चार्जर सूचीबद्ध हैं। वर्तमान सेवाओं की पुष्टि कार्यालय से करें।' : 'EV chargers are listed in the supplied company profile. Confirm current services with the office.' },
    { icon: Car, title: ta ? 'EV பைக்குகள் & கார்கள்' : hi ? 'EV बाइक और कारें' : 'EV bikes & cars', body: ta ? 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் EV பைக் மற்றும் கார்கள் பட்டியலிடப்பட்டுள்ளன. நடப்பு சேவைகளை அலுவலகத்தில் உறுதிசெய்யவும்.' : hi ? 'दिए गए कंपनी प्रोफ़ाइल में EV बाइक और कारें सूचीबद्ध हैं। वर्तमान सेवाओं की पुष्टि कार्यालय से करें।' : 'EV bikes and cars are listed in the supplied company profile. Confirm current services with the office.' },
    { icon: Ship, title: ta ? 'ஏற்றுமதி' : hi ? 'निर्यात' : 'Exports', body: ta ? 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் ஏற்றுமதி பட்டியலிடப்பட்டுள்ளது. நடப்பு வணிக விவரங்களுக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்.' : hi ? 'दिए गए कंपनी प्रोफ़ाइल में निर्यात सूचीबद्ध है। वर्तमान व्यावसायिक जानकारी के लिए कार्यालय से संपर्क करें।' : 'Exports are listed in the supplied company profile. Contact the office for current business information.' },
  ];
  return <section id="turnkey-interiors" className="bg-white py-20 sm:py-28">
    <div className="mx-auto max-w-[1400px] px-6 sm:px-10 lg:px-16">
      <div className="mb-12 max-w-3xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#065f46]">{ta ? 'செயல்பாட்டுத் துறைகள்' : hi ? 'कार्य क्षेत्र' : 'Business areas'}</p><h2 className="mt-4 font-serif text-4xl font-medium tracking-tight text-[#022c22] sm:text-5xl">{title}</h2><p className="mt-4 text-base leading-7 text-slate-600">{intro}</p></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{cards.map(({ icon: Icon, title: cardTitle, body }, index) => <article key={cardTitle} className="group rounded-2xl border border-emerald-950/10 bg-[#f8faf7] p-7 transition duration-300 hover:-translate-y-1 hover:border-emerald-800/25 hover:shadow-lg" style={{ animationDelay: `${index * 70}ms` }}><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#064e3b] text-emerald-100"><Icon className="h-5 w-5" /></span><h3 className="mt-6 font-serif text-xl text-[#022c22]">{cardTitle}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{body}</p></article>)}</div>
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
