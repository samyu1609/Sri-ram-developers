import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Check, CheckCircle2, FileCheck2, FlaskConical,
  Hammer, Layers, Ruler, ShieldCheck
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import {
  getBuildingMaterials,
  getConstructionStages,
  getSoilOverview,
} from '@/data/homeContent';

type HubTab = 'soil' | 'stages' | 'audit' | 'materials';

export const EngineeringKnowledgeHub: React.FC = () => {
  const { t, language } = useLanguage();
  const isTa = language === 'ta';
  const [activeTab, setActiveTab] = useState<HubTab>('soil');

  const soilTypes = getSoilOverview(language);
  const stages = getConstructionStages(language);
  const materials = getBuildingMaterials(language);

  const tabs: { id: HubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    {
      id: 'soil',
      label: isTa ? 'மண் & அஸ்திவாரம்' : (language === 'hi' ? 'मिट्टी और नींव' : 'Soil & Foundation'),
      icon: FlaskConical,
    },
    {
      id: 'stages',
      label: isTa ? '15 கட்டுமான நிலைகள்' : (language === 'hi' ? '15-चरण सिविल रोडमैप' : '15-Stage Civil Roadmap'),
      icon: Hammer,
    },
    {
      id: 'audit',
      label: isTa ? 'ஆவண & DTCP சரிபார்ப்பு' : (language === 'hi' ? 'दस्तावेज़ और DTCP जाँच' : 'Document & DTCP Audit'),
      icon: FileCheck2,
    },
    {
      id: 'materials',
      label: isTa ? 'பொருட்கள் & முன்-சோதனை' : (language === 'hi' ? 'सामग्री और पूर्व-जाँच' : 'Materials & Pre-Check'),
      icon: Layers,
    },
  ];

  return (
    <section id="soil-info" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold uppercase tracking-[0.15em] text-[#1b5e20]">
            {isTa ? 'பொறியியல் & சட்ட அறிவு மையம்' : (language === 'hi' ? 'खरीदार सलाह और इंजीनियरिंग केंद्र' : 'Buyer Advisory & Engineering Hub')}
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl font-extrabold text-[#042017]">
            {isTa
              ? 'நிலம் வாங்குதல், மண் பரிசோதனை & கட்டுமான வழிகாட்டி'
              : (language === 'hi' ? 'मृदा विज्ञान, कानूनी जाँच और सिविल इंजीनियरिंग गाइड' : 'Soil Science, Legal Audit & Civil Engineering Guide')}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed font-normal">
            {isTa
              ? 'வீட்டுமனை வாங்குவதற்கும் பாதுகாப்பாக வீடு கட்டுவதற்கும் தேவையான அனைத்து தொழில்நுட்ப மற்றும் சட்ட வழிகாட்டுதல்களும் ஒரே இடத்தில்.'
              : (language === 'hi' ? 'तमिलनाडु की मिट्टी की भार वहन क्षमता, 30 वर्षीय दस्तावेज़ सत्यापन, DTCP स्वीकृतियों और IS-प्रमाणित निर्माण सामग्री पर इंटरैक्टिव तकनीकी गाइड।' : 'Interactive technical guides covering Tamil Nadu soil bearing capacities, 30-year document verification, DTCP sanctions, and IS-certified building materials.')}
          </p>
        </div>

        {/* Pill Tabs Navigation */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center justify-center gap-2.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center justify-center gap-2 px-3 sm:px-5 py-3 rounded-xl text-[11px] sm:text-sm font-bold transition-all cursor-pointer text-center ${
                  active
                    ? 'bg-gradient-to-r from-[#1b5e20] to-[#064e3b] text-white shadow-lg border border-[#34d399]/40 sm:scale-[1.02]'
                    : 'bg-[#f8faf7] text-slate-700 border border-slate-200 hover:border-[#1b5e20]/40 hover:text-[#1b5e20]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#6ee7b7]' : 'text-[#1b5e20]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: Soil & Geotechnical Testing */}
        {activeTab === 'soil' && (
          <div className="space-y-8 animate-fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {soilTypes.map((st, idx) => (
                <div
                  key={idx}
                  className="bg-[#f8faf7] rounded-2xl border border-slate-200/80 p-6 space-y-4 hover:border-[#1b5e20]/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif font-bold text-[#042017] text-base">{st.name}</h3>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#34d399] shrink-0" />
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">{isTa ? 'தாங்கும் திறன்:' : (language === 'hi' ? 'भार क्षमता:' : 'Bearing Cap:')}</span>
                      <span className="font-mono font-bold text-[#042017]">{st.bearing}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">{isTa ? 'வடிகால்:' : (language === 'hi' ? 'जल निकासी:' : 'Drainage:')}</span>
                      <span className="font-bold text-[#1b5e20]">{st.drainage}</span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed border-t border-slate-200/70 pt-3 font-normal">
                    {st.desc}
                  </p>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/70 text-[11px] font-medium text-slate-700">
                    <strong className="text-[#042017]">{isTa ? 'அஸ்திவாரம்: ' : (language === 'hi' ? 'नींव: ' : 'Foundation: ')}</strong>
                    {st.suitability}
                  </div>
                </div>
              ))}
            </div>

            {/* 4-Stage Soil Testing Dark Card */}
            <div
              id="soil-testing"
              className="rounded-3xl bg-gradient-to-br from-[#064e3b] to-[#042017] p-7 sm:p-10 text-white shadow-xl border border-[#34d399]/25"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-7">
                <div>
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-[#6ee7b7] uppercase tracking-widest">
                    <Ruler className="w-4 h-4" />
                    <span>{isTa ? 'கட்டாய பொறியியல் பரிசோதனை' : (language === 'hi' ? 'नींव से पहले अनिवार्य परीक्षण' : 'Mandatory Pre-Foundation Testing')}</span>
                  </div>
                  <h3 className="font-serif text-2xl sm:text-3xl font-bold text-white mt-1">
                    {t('sec.soiltest_title')}
                  </h3>
                </div>
                <Link
                  to="/soil-info"
                  className="w-full md:w-auto px-5 py-3 rounded-xl bg-gold-gradient text-white font-extrabold text-xs shadow-gold-glow hover:brightness-105 transition-all inline-flex items-center justify-center gap-2 text-center"
                >
                  <span>{isTa ? '8 மண் வகைகள் & சோதனை முன்பதிவு' : (language === 'hi' ? '8 प्रकार की मिट्टी देखें और परीक्षण बुक करें' : 'Explore 8 Soil Types & Book Test')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    step: isTa ? 'படி 1' : (language === 'hi' ? 'चरण 1' : 'STAGE 1'),
                    title: t('soiltest.step1'),
                    desc: isTa
                      ? '1.5 மீ, 3.0 மீ மற்றும் 5.0 மீ ஆழங்களில் மண் மாதிரிகள் சேகரித்தல்.'
                      : (language === 'hi' ? '1.5 मी, 3 मी और 5 मी पर अविचलित कोर नमूनों के लिए रोटरी ऑगर ड्रिलिंग।' : 'Rotary auger drilling for undisturbed core samples at 1.5m, 3m & 5m.'),
                  },
                  {
                    step: isTa ? 'படி 2' : (language === 'hi' ? 'चरण 2' : 'STAGE 2'),
                    title: t('soiltest.step2'),
                    desc: isTa
                      ? 'SPT N-Value மற்றும் நிலத்தடி நீர் மட்ட மாறுபாட்டைக் கண்டறிதல்.'
                      : (language === 'hi' ? 'SPT ब्लो काउंट (N-मान) और मौसमी भूजल स्तर का निर्धारण।' : 'Determining SPT blow count (N-Value) & seasonal groundwater level.'),
                  },
                  {
                    step: isTa ? 'படி 3' : (language === 'hi' ? 'चरण 3' : 'STAGE 3'),
                    title: t('soiltest.step3'),
                    desc: isTa
                      ? 'ஆய்வக ஷியர் வலிமை, அழுத்தம் மற்றும் ஈரப்பதம் தாங்கும் திறன் சோதனை.'
                      : (language === 'hi' ? 'डायरेक्ट शियर, ट्राइएक्सियल कम्प्रेशन और एटरबर्ग सीमा परीक्षण।' : 'Direct shear, triaxial compression, and Atterberg limit tests.'),
                  },
                  {
                    step: isTa ? 'படி 4' : (language === 'hi' ? 'चरण 4' : 'STAGE 4'),
                    title: t('soiltest.step4'),
                    desc: isTa
                      ? 'பொறியாளர் கையொப்பமிட்ட அஸ்திவார ஆழம் & SBC சான்றிதழ்.'
                      : (language === 'hi' ? 'चार्टर्ड इंजीनियर द्वारा हस्ताक्षरित फ़ुटिंग गहराई और SBC प्रमाणन।' : 'Chartered engineer signed footing depth & SBC certification.'),
                  },
                ].map((s, i) => (
                  <div key={i} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                    <span className="font-mono text-[11px] font-bold text-[#6ee7b7]">{s.step}</span>
                    <h4 className="font-serif font-bold text-white text-sm">{s.title}</h4>
                    <p className="text-xs text-emerald-100/80 font-normal leading-relaxed">{s.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: 15-Stage Civil Construction Roadmap */}
        {activeTab === 'stages' && (
          <div id="construction-guide" className="space-y-6 animate-fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {stages.map((st) => (
                <div
                  key={st.num}
                  className="bg-[#f8faf7] rounded-2xl border border-slate-200/80 p-5 space-y-2 hover:border-[#1b5e20]/45 hover:bg-white transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-[#1b5e20] bg-emerald-100 px-2.5 py-0.5 rounded-md border border-emerald-200">
                      {isTa ? `படி ${st.num}` : (language === 'hi' ? `चरण ${st.num}` : `STEP ${st.num}`)}
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-[#1b5e20]" />
                  </div>
                  <h4 className="font-serif font-bold text-[#042017] text-sm">{st.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">{st.desc}</p>
                </div>
              ))}
            </div>

            <div className="text-center pt-2">
              <Link
                to="/construction-guide"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#042017] text-white font-bold text-xs hover:bg-[#1b5e20] transition-colors"
              >
                <span>
                  {isTa
                    ? 'முழுமையான கட்டுமான தொழில்நுட்ப பக்கத்தைத் திறக்க'
                    : (language === 'hi' ? 'विस्तृत सिविल निर्माण इंजीनियरिंग पोर्टल खोलें' : 'Open Detailed Civil Construction Engineering Portal')}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#6ee7b7]" />
              </Link>
            </div>
          </div>
        )}

        {/* TAB 3: Document & Statutory Approval Audit */}
        {activeTab === 'audit' && (
          <div id="buying-guide" className="space-y-8 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-[#f8faf7] rounded-2xl border border-slate-200/80 p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-[#1b5e20] text-white font-mono font-bold text-sm flex items-center justify-center">
                    1
                  </span>
                  <h4 className="font-serif font-bold text-[#042017] text-base">
                    {isTa ? 'வருவாய்த்துறை ஆவணங்கள்' : (language === 'hi' ? 'राजस्व रिकॉर्ड' : 'Revenue Records')}
                  </h4>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-700">
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#1b5e20] shrink-0 mt-0.5" />
                    <span>
                      <strong>{isTa ? 'பட்டா:' : (language === 'hi' ? 'पट्टा:' : 'Patta:')}</strong>{' '}
                      {isTa ? 'eservices.tn.gov.in மூலம் கணினி பட்டா சரிபார்த்தல்' : (language === 'hi' ? 'तमिल नीलम पर विक्रेता के नाम का ऑनलाइन पट्टा सत्यापित करें' : "Verify online Patta in seller's name on Tamil Nilam")}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#1b5e20] shrink-0 mt-0.5" />
                    <span>
                      <strong>{isTa ? 'சிட்டா:' : (language === 'hi' ? 'चिट्टा:' : 'Chitta:')}</strong>{' '}
                      {isTa ? 'நஞ்சை / புஞ்சை நில வகைப்பாட்டை உறுதி செய்தல்' : (language === 'hi' ? 'नंजै (सिंचित) या पुंजै (असिंचित) वर्गीकरण की पुष्टि करता है' : 'Confirms Nanjai (wet) or Punjai (dry) classification')}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#1b5e20] shrink-0 mt-0.5" />
                    <span>
                      <strong>{isTa ? 'A-பதிவேடு:' : (language === 'hi' ? 'ए-रजिस्टर:' : 'A-Register:')}</strong>{' '}
                      {isTa ? 'சர்வே எண் மற்றும் நில வரி ரசீதுகள் சரிபார்த்தல்' : (language === 'hi' ? 'सर्वे उप-विभाजन और अद्यतन भूमि कर रसीदों को प्रमाणित करता है' : 'Validates survey subdivision & up-to-date land tax receipts')}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="bg-[#f8faf7] rounded-2xl border border-slate-200/80 p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-[#1b5e20] text-white font-mono font-bold text-sm flex items-center justify-center">
                    2
                  </span>
                  <h4 className="font-serif font-bold text-[#042017] text-base">
                    {isTa ? 'பத்திரப் பதிவு ஆவணங்கள்' : (language === 'hi' ? 'पंजीकरण और विलेख' : 'Registration & Deeds')}
                  </h4>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-700">
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#1b5e20] shrink-0 mt-0.5" />
                    <span>
                      <strong>{isTa ? '30 ஆண்டு வில்லங்கம்:' : (language === 'hi' ? '30-वर्षीय शून्य EC:' : '30-Year Nil EC:')}</strong>{' '}
                      {isTa ? 'TNREGINET இணையதளத்தில் வில்லங்கச் சான்றிதழ் ஆய்வு' : (language === 'hi' ? 'TNREGINET पोर्टल से सत्यापित भार प्रमाणपत्र (एनकम्ब्रेंस सर्टिफिकेट)' : 'Verified Encumbrance Certificate via TNREGINET portal')}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#1b5e20] shrink-0 mt-0.5" />
                    <span>
                      <strong>{isTa ? 'மூலப் பத்திரங்கள்:' : (language === 'hi' ? 'मूल विलेख:' : 'Parent Deeds:')}</strong>{' '}
                      {isTa ? 'தொடர்ச்சியான 30 ஆண்டுகால உரிமையாளர் ஆவணங்கள்' : (language === 'hi' ? 'स्वामित्व हस्तांतरण विलेखों की 30 वर्षों की अटूट श्रृंखला' : 'Unbroken 30-year chain of title devolution deeds')}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#1b5e20] shrink-0 mt-0.5" />
                    <span>
                      <strong>{isTa ? 'கிரயப் பத்திரம்:' : (language === 'hi' ? 'बिक्री विलेख मसौदा:' : 'Sale Deed Draft:')}</strong>{' '}
                      {isTa ? 'மனை எல்லை அளவுகள் & சாலை உரிமை விபரங்கள்' : (language === 'hi' ? 'स्पष्ट सीमा विवरण और 30 फीट/40 फीट सड़क पहुँच अधिकार' : 'Clear boundary recitals and 30ft/40ft road access rights')}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="bg-[#f8faf7] rounded-2xl border border-slate-200/80 p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-[#1b5e20] text-white font-mono font-bold text-sm flex items-center justify-center">
                    3
                  </span>
                  <h4 className="font-serif font-bold text-[#042017] text-base">
                    {isTa ? 'வரைபடம் & அனுமதி' : (language === 'hi' ? 'सीमांकन और स्वीकृतियाँ' : 'Demarcation & Sanctions')}
                  </h4>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-700">
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#1b5e20] shrink-0 mt-0.5" />
                    <span>
                      <strong>{isTa ? 'FMB புல வரைபடம்:' : (language === 'hi' ? 'FMB स्केच:' : 'FMB Sketch:')}</strong>{' '}
                      {isTa ? 'அரசு நில அளவை வரைபடத்துடன் எல்லை ஒத்துப்போதல்' : (language === 'hi' ? 'कैडस्ट्रल फ़ील्ड मेज़रमेंट बुक द्वारा सीमा सत्यापन' : 'Cadastral Field Measurement Book boundary validation')}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#1b5e20] shrink-0 mt-0.5" />
                    <span>
                      <strong>{isTa ? 'DTCP & RERA:' : (language === 'hi' ? 'DTCP / TNRERA:' : 'DTCP / TNRERA:')}</strong>{' '}
                      {isTa ? 'ஒவ்வொரு திட்டத்திற்கும் வெளியிடப்பட்ட ஆவணங்களுடன் சரிபார்க்கவும்' : (language === 'hi' ? 'हर परियोजना के प्रकाशित दस्तावेज़ों से जाँचें' : 'Check against published documents for each project')}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#1b5e20] shrink-0 mt-0.5" />
                    <span>
                      <strong>{isTa ? 'வழக்கறிஞர் கருத்து:' : (language === 'hi' ? 'अधिवक्ता द्वारा कानूनी जाँच:' : 'Advocate Legal Audit:')}</strong>{' '}
                      {isTa ? 'மூத்த வழக்கறிஞர் வழங்கும் எழுத்துப்பூர்வ சட்டக் கருத்து' : (language === 'hi' ? 'लिखित स्वतंत्र कानूनी जाँच प्रमाणपत्र' : 'Written independent legal scrutiny certificate')}
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-xs text-[#042017]">
                <ShieldCheck className="w-6 h-6 text-[#1b5e20] shrink-0" />
                <div>
                  <strong className="block text-sm">
                    {isTa ? 'சட்ட ஆவணங்கள்' : (language === 'hi' ? 'वैधानिक दस्तावेज़' : 'Statutory documents')}
                  </strong>
                  <span className="font-mono text-slate-700">
                    {isTa ? 'சரிபார்க்கப்பட்ட ஆவணங்கள் இருந்தால் மட்டுமே இங்கே காட்டப்படும்.' : (language === 'hi' ? 'केवल सत्यापित दस्तावेज़ यहाँ दिखाए जाएँगे।' : 'Only verified documents are shown here when available.')}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/land-buying-guide"
                  className="px-4 py-2 rounded-xl bg-white border border-emerald-300 text-xs font-bold text-[#1b5e20] hover:bg-emerald-100 transition-colors"
                >
                  {isTa ? 'நில வாங்குதல் வழிகாட்டி' : (language === 'hi' ? 'भूमि खरीद गाइड' : 'Land Buying Guide')}
                </Link>
                <Link
                  to="/approvals"
                  className="px-4 py-2 rounded-xl bg-[#1b5e20] text-white text-xs font-bold hover:bg-[#064e3b] transition-colors"
                >
                  {isTa ? 'அனுமதி சான்றிதழ்கள் →' : (language === 'hi' ? 'प्रमाणपत्र सत्यापित करें →' : 'Verify Certificates →')}
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Building Materials & Pre-Construction Check */}
        {activeTab === 'materials' && (
          <div id="materials-guide" className="space-y-8 animate-fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {materials.map((mat, idx) => (
                <div key={idx} className="bg-[#f8faf7] rounded-2xl border border-slate-200/80 p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-serif font-bold text-[#042017] text-base">{mat.name}</h4>
                    <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#ecfdf5] text-[#047857] border border-[#34d399]/45 shrink-0">
                      {mat.spec}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">{mat.desc}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
              {[
                {
                  title: isTa ? 'குடிநீர் ரசாயன பரிசோதனை' : (language === 'hi' ? 'पानी की गुणवत्ता का रासायनिक परीक्षण' : 'Water Quality Chemical Testing'),
                  desc: isTa
                    ? 'போர்வெல் தண்ணீரில் உப்பு மற்றும் குளோரைடு அளவை சோதித்து, இரும்பு கம்பிகள் துருப்பிடிப்பதைத் தடுத்தல்.'
                    : (language === 'hi' ? 'स्टील सरिया की सुरक्षा के लिए कंक्रीट मिलाने से पहले बोरवेल के पानी में TDS और क्लोराइड स्तर जाँचें।' : 'Verify TDS & chloride levels in borewell water before mixing concrete to protect steel rebar.'),
                },
                {
                  title: isTa ? 'தற்காலிக EB மின் இணைப்பு' : (language === 'hi' ? 'अस्थायी TANGEDCO कनेक्शन' : 'Temporary TANGEDCO Connection'),
                  desc: isTa
                    ? 'கான்கிரீட் மிக்சர் மற்றும் மின் மோட்டார்களை இயக்க தற்காலிக கட்டுமான மின் இணைப்பு பெறுதல்.'
                    : (language === 'hi' ? 'मिक्सर, बार बेंडर और क्योरिंग पंप के लिए TANGEDCO से निर्माण टैरिफ पर बिजली हेतु आवेदन करें।' : 'Apply for construction tariff power from TANGEDCO for mixers, bar benders & curing pumps.'),
                },
                {
                  title: isTa ? 'கட்டுமானப் பொருட்கள் சேமிப்புக் கொட்டகை' : (language === 'hi' ? 'जलरोधी सीमेंट शेड' : 'Waterproof Cement Shed'),
                  desc: isTa
                    ? 'சிமெண்ட் மூட்டைகள் மழையில் நனையாமல் இருக்க 15 செமீ உயரத்தில் நீர்புகாத கொட்டகை அமைத்தல்.'
                    : (language === 'hi' ? 'नमी और सीमेंट के जमने से बचने के लिए 15 सेमी ऊँचा जलरोधी गोदाम बनाएँ।' : 'Construct raised 15cm waterproof godown to avoid moisture hydration & cement lumping.'),
                },
              ].map((check, i) => (
                <div key={i} className="p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                  <div className="font-bold text-[#042017] text-sm flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1b5e20] shrink-0" />
                    <span>{check.title}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">{check.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
