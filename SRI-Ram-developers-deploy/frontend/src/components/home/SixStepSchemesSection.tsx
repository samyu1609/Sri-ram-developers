import React from 'react';
import { Building2, Hammer, Leaf, Sun, Wind, Zap } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

export const EightSectorsSection: React.FC = () => {
  const { language } = useLanguage();
  const ta = language === 'ta';
  const hi = language === 'hi';
  const cards = [
    { Icon: Building2, title: ta ? 'குடியிருப்பு சொத்து மேம்பாடு' : hi ? 'आवासीय संपत्ति विकास' : 'Residential property development', body: ta ? 'வெளியிடப்பட்ட பதிவுகளின்படி நிலம் மற்றும் சொத்து விவரங்களைப் பாருங்கள்.' : hi ? 'प्रकाशित अभिलेखों के अनुसार भूमि और संपत्ति का विवरण देखें।' : 'Review land and property details from published records.' },
    { Icon: Hammer, title: ta ? 'கட்டிடக்கலை & கட்டுமானம்' : hi ? 'वास्तुकला और निर्माण' : 'Architecture & construction', body: ta ? 'வீடு மற்றும் கட்டுமானத் திட்டச் சேவைகள்.' : hi ? 'घर और निर्माण परियोजना सेवाएँ।' : 'Home and construction project services.' },
    { Icon: Leaf, title: ta ? 'விவசாயம் & பண்ணைத் திட்டங்கள்' : hi ? 'कृषि और फार्म परियोजनाएँ' : 'Agriculture & farmhouse projects', body: ta ? 'விவசாயம் மற்றும் பண்ணை மேம்பாடு தொடர்பான செயல்பாட்டுத் துறைகள்.' : hi ? 'कृषि और फार्म विकास से जुड़े कार्यक्षेत्र।' : 'Business activities related to agriculture and farm development.' },
    { Icon: Sun, title: ta ? 'சூரிய ஆற்றல்' : hi ? 'सौर ऊर्जा' : 'Solar energy', body: ta ? 'சூரிய ஆற்றல் சார்ந்த மேம்பாட்டு துறை.' : hi ? 'सौर ऊर्जा से जुड़ा कार्यक्षेत्र।' : 'The company’s stated area of activity in solar energy.' },
    { Icon: Wind, title: ta ? 'காற்றாலை ஆற்றல்' : hi ? 'पवन ऊर्जा' : 'Wind energy', body: ta ? 'காற்றாலை ஆற்றல் சார்ந்த மேம்பாட்டு துறை.' : hi ? 'पवन ऊर्जा से जुड़ा कार्यक्षेत्र।' : 'The company’s stated area of activity in wind energy.' },
    { Icon: Zap, title: ta ? 'EV சார்ஜிங் & போக்குவரத்து' : hi ? 'EV चार्जिंग और मोबिलिटी' : 'EV charging & mobility', body: ta ? 'மின்சார வாகன உள்கட்டமைப்பு மற்றும் இயக்கம் சார்ந்த துறை.' : hi ? 'इलेक्ट्रिक वाहन अवसंरचना और मोबिलिटी से जुड़ा क्षेत्र।' : 'Business activity related to electric mobility and charging infrastructure.' },
  ];
  return <section id="business-sectors" className="border-y border-emerald-950/10 bg-[#f8faf7] py-20 sm:py-28">
    <div className="mx-auto max-w-[1400px] px-6 sm:px-10 lg:px-16">
      <div className="mb-12 max-w-3xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#065f46]">{ta ? 'செயல்பாட்டுத் துறைகள்' : hi ? 'कार्य क्षेत्र' : 'Areas of activity'}</p><h2 className="mt-4 font-serif text-4xl font-medium tracking-tight text-[#022c22] sm:text-5xl">{ta ? 'இடத்தையும் எதிர்காலத்தையும் இணைக்கும் பணிகள்' : hi ? 'स्थान और भविष्य को जोड़ने वाले कार्य' : 'Work that connects place and possibility'}</h2><p className="mt-4 text-base leading-7 text-slate-600">{ta ? 'இவை நிறுவனத்தின் வணிகத் துறைகள்; குறிப்பிட்ட திட்டங்கள் அல்லது செயல்பாடுகளின் நிறைவு நிலையை இந்தப் பட்டியல் குறிக்காது.' : hi ? 'ये कंपनी के कार्यक्षेत्र हैं; यह सूची किसी विशिष्ट परियोजना या कार्य की पूर्णता का दावा नहीं करती।' : 'These are the company’s stated business areas. This list does not claim specific projects or completed operations.'}</p></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{cards.map(({ Icon, title, body }) => <article key={title} className="group rounded-2xl border border-emerald-950/10 bg-white p-7 transition duration-300 hover:-translate-y-1 hover:border-emerald-800/25 hover:shadow-lg"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#064e3b] text-emerald-100"><Icon className="h-5 w-5" /></span><h3 className="mt-6 font-serif text-xl text-[#022c22]">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{body}</p></article>)}</div>
    </div>
  </section>;
};
