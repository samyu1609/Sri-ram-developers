import React from 'react';
import {
  Building2, ShieldCheck, Award, MapPin, Phone, Compass,
  Sun, Wind, BatteryCharging, ArrowRight, Ship, Car, Sprout
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Link } from 'react-router-dom';
import { useLanguage } from '@/context/LanguageContext';

export const AboutPage: React.FC = () => {
  const { t, language } = useLanguage();
  const isTa = language === 'ta';

  const launchRoadmap = language === 'hi' ? [
    { step: '01', title: 'संपत्ति और निर्माण', desc: 'आवासीय संपत्ति और निर्माण सेवाओं के वर्तमान विवरण के लिए कार्यालय से संपर्क करें।' },
    { step: '02', title: 'परियोजना दस्तावेज़', desc: 'किसी निर्णय से पहले संबंधित संपत्ति के दस्तावेज़ और स्थिति की अलग से पुष्टि करें।' },
    { step: '03', title: 'सौर, पवन और EV गतिविधियाँ', desc: 'दिए गए कंपनी प्रोफ़ाइल में सौर संयंत्र, पवन चक्कियाँ, EV चार्जर, बाइक और कार सूचीबद्ध हैं।' },
    { step: '04', title: 'कृषि, फार्म हाउस और निर्यात', desc: 'दिए गए कंपनी प्रोफ़ाइल में कृषि, फार्म हाउस और निर्यात सूचीबद्ध हैं; वर्तमान पेशकश के लिए कार्यालय से पूछें।' },
  ] : isTa ? [
    { step: '01', title: 'சொத்து மேம்பாடு மற்றும் கட்டுமானம்', desc: 'குடியிருப்பு சொத்து மற்றும் கட்டுமான சேவைகளின் நடப்பு விவரங்களுக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்.' },
    { step: '02', title: 'திட்ட ஆவணங்கள்', desc: 'முடிவு எடுப்பதற்கு முன் தொடர்புடைய சொத்தின் ஆவணங்களையும் நிலையையும் தனித்தனியாகச் சரிபார்க்கவும்.' },
    { step: '03', title: 'சூரிய, காற்றாலை மற்றும் EV செயல்பாடுகள்', desc: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் சூரிய மின் நிலையம், காற்றாலைகள், EV சார்ஜர்கள், பைக், கார்கள் பட்டியலிடப்பட்டுள்ளன.' },
    { step: '04', title: 'விவசாயம், பண்ணை வீடுகள், ஏற்றுமதி', desc: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் விவசாயம், பண்ணை வீடுகள், ஏற்றுமதி பட்டியலிடப்பட்டுள்ளன; நடப்பு விவரங்களை அலுவலகத்தில் கேட்கவும்.' },
  ] : [
    { step: '01', title: 'Property and construction', desc: 'Contact the office for current residential property and construction service information.' },
    { step: '02', title: 'Project documents', desc: 'Review documents and status for the specific property before making a decision.' },
    { step: '03', title: 'Solar, wind and EV activities', desc: 'The supplied company profile lists solar plants, wind mills, EV chargers, bikes and cars.' },
    { step: '04', title: 'Agriculture, farm houses and exports', desc: 'The supplied company profile lists agriculture, farm houses and exports; ask the office about current offerings.' },
  ];

  const corporateSectors = language === 'hi' ? [
    { title: 'संपत्ति और निर्माण सेवाएँ', desc: 'वर्तमान संपत्ति और निर्माण सेवाओं की जानकारी के लिए कार्यालय से संपर्क करें।', icon: Building2 },
    { title: 'कृषि', desc: 'दिए गए कंपनी प्रोफ़ाइल में कृषि सूचीबद्ध है; वर्तमान परियोजना की जानकारी के लिए कार्यालय से पूछें।', icon: Sprout },
    { title: 'सौर ऊर्जा संयंत्र', desc: 'दिए गए कंपनी प्रोफ़ाइल में सौर संयंत्र सूचीबद्ध हैं; वर्तमान परियोजना की जानकारी के लिए कार्यालय से पूछें।', icon: Sun },
    { title: 'पवन चक्कियाँ', desc: 'दिए गए कंपनी प्रोफ़ाइल में पवन चक्कियाँ सूचीबद्ध हैं; वर्तमान परियोजना की जानकारी के लिए कार्यालय से पूछें।', icon: Wind },
    { title: 'EV चार्जर, बाइक और कार', desc: 'दिए गए कंपनी प्रोफ़ाइल में EV चार्जर, बाइक और कार सूचीबद्ध हैं; वर्तमान सेवा के लिए कार्यालय से पूछें।', icon: BatteryCharging },
    { title: 'निर्यात', desc: 'दिए गए कंपनी प्रोफ़ाइल में निर्यात सूचीबद्ध है; वर्तमान व्यावसायिक जानकारी के लिए कार्यालय से संपर्क करें।', icon: Ship },
  ] : isTa ? [
    { title: 'வீட்டுமனைகள், வீடுகள் & பண்ணை வீடுகள்', desc: 'குடியிருப்பு மனைகள், பண்ணை வீடுகள் மற்றும் கட்டுமானம் குறித்த தற்போதைய விவரங்களை அலுவலகத்தில் உறுதிசெய்யவும்.', icon: Building2 },
    { title: 'விவசாயம்', desc: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் விவசாயம் பட்டியலிடப்பட்டுள்ளது; நடப்பு திட்ட விவரங்களுக்கு அலுவலகத்தில் கேட்கவும்.', icon: Sprout },
    { title: 'சூரிய மின் நிலையம்', desc: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் சூரிய மின் நிலையங்கள் பட்டியலிடப்பட்டுள்ளன; நடப்பு விவரங்களுக்கு அலுவலகத்தில் கேட்கவும்.', icon: Sun },
    { title: 'காற்றாலைகள்', desc: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் காற்றாலைகள் பட்டியலிடப்பட்டுள்ளன; நடப்பு விவரங்களுக்கு அலுவலகத்தில் கேட்கவும்.', icon: Wind },
    { title: 'EV சார்ஜர், பைக் மற்றும் கார்கள்', desc: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் EV சார்ஜர்கள், பைக், கார்கள் பட்டியலிடப்பட்டுள்ளன; நடப்பு சேவைக்கு அலுவலகத்தில் கேட்கவும்.', icon: Car },
    { title: 'ஏற்றுமதி', desc: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் ஏற்றுமதி பட்டியலிடப்பட்டுள்ளது; நடப்பு வணிக விவரங்களுக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்.', icon: Ship },
  ] : [
    { title: 'Property and construction services', desc: 'Contact the office for current property and construction service information.', icon: Building2 },
    { title: 'Agriculture', desc: 'Agriculture is listed in the supplied company profile; contact the office for current project information.', icon: Sprout },
    { title: 'Solar plants', desc: 'Solar plants are listed in the supplied company profile; contact the office for current project information.', icon: Sun },
    { title: 'Wind mills', desc: 'Wind mills are listed in the supplied company profile; contact the office for current project information.', icon: Wind },
    { title: 'EV chargers, bikes and cars', desc: 'EV chargers, bikes and cars are listed in the supplied company profile; contact the office for current service information.', icon: BatteryCharging },
    { title: 'Exports', desc: 'Exports are listed in the supplied company profile; contact the office for current business information.', icon: Ship },
  ];

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12 sm:space-y-16">
      <PageHeader
        title={t('nav.about')}
        subtitle={isTa ? 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ் – பெருந்துறை தலைமையகத்துடன் செயல்படும் ரியல் எஸ்டேட் மற்றும் பசுமை உள்கட்டமைப்பு நிறுவனம்.' : (language === 'hi' ? 'श्री राम सिटी होम डेवलपर्स — पेरुंदुरै में संपत्ति विकास, निर्माण सेवाएँ और विविध व्यावसायिक क्षेत्र।' : 'Sri Ram City Home Developers — Property development, construction services and diversified business sectors in Perundurai.')}
        breadcrumbs={[{ label: isTa ? 'முகப்பு' : (language === 'hi' ? 'मुख्य पृष्ठ' : 'Home'), href: '/' }, { label: isTa ? 'எங்களைப்பற்றி' : (language === 'hi' ? 'हमारे बारे में' : 'About Us') }]}
      />

      {/* Main Corporate Profile Card */}
      <section className="bg-white rounded-3xl p-6 sm:p-10 lg:p-12 border border-emerald-100 shadow-sm space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black uppercase tracking-wider border border-emerald-300">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                {isTa ? 'நிறுவன அறிமுகம் • பெருந்துறை' : (language === 'hi' ? 'कंपनी परिचय • पेरुंदुरै' : 'Company profile • Perundurai')}
              </div>
              <h2 className="font-serif text-2xl sm:text-4xl font-black text-slate-950 leading-tight">
                {isTa ? 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ்' : (language === 'hi' ? 'श्री राम सिटी होम डेवलपर्स' : 'SRI RAM CITY HOME DEVELOPERS')}
              </h2>
              <p className="text-sm sm:text-base text-slate-900 font-semibold leading-relaxed">
                {isTa
                  ? 'தமிழ்நாட்டின் ஈரோடு மாவட்டம், பெருந்துறை, சின்ன மடத்துப்பாளையம், குமரன் பில்டிங் முகவரியில் ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ் அமைந்துள்ளது.'
                  : (language === 'hi' ? 'श्री राम सिटी होम डेवलपर्स का पता कुमारन बिल्डिंग, चिन्ना मदथुपालयम, पेरुंदुरै, तमिलनाडु है।' : 'Sri Ram City Home Developers is located at Kumaran Building, Chinna Madathupalayam, Perundurai, Tamil Nadu.')}
              </p>
              <p className="text-xs sm:text-sm text-slate-800 font-medium leading-relaxed">
                {isTa
                  ? 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் விவசாயம், சூரிய மின் நிலையங்கள், காற்றாலைகள், EV சார்ஜர்கள், EV பைக்/கார்கள், பண்ணை வீடுகள் மற்றும் ஏற்றுமதி பட்டியலிடப்பட்டுள்ளன. நடப்பு சேவைகள் மற்றும் திட்டங்களை அலுவலகத்தில் உறுதிசெய்யவும்.'
                  : (language === 'hi' ? 'दिए गए कंपनी प्रोफ़ाइल में कृषि, सौर संयंत्र, पवन चक्कियाँ, EV चार्जर, EV बाइक/कार, फार्म हाउस और निर्यात सूचीबद्ध हैं। वर्तमान सेवाओं और परियोजनाओं की पुष्टि कार्यालय से करें।' : 'The supplied company profile lists agriculture, solar plants, wind mills, EV chargers, EV bikes and cars, farm houses, and exports. Confirm current services and projects with the office.')}
              </p>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {isTa ? 'வழங்கப்பட்ட நிறுவன ஆவணங்களில் பதிவு குறிப்பு: 2012/357 எனக் குறிப்பிடப்பட்டுள்ளது. அதிகாரப்பூர்வ பயன்பாட்டிற்கு நிறுவனத்துடன் உறுதிப்படுத்தவும்.' : (language === 'hi' ? 'दिए गए कंपनी दस्तावेज़ों में पंजीकरण संदर्भ 2012/357 दिया गया है। आधिकारिक उपयोग से पहले कंपनी से पुष्टि करें।' : 'The supplied company documents list registration reference 2012/357. Please confirm it with the company before relying on it as an official registration number.')}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-emerald-200 space-y-1.5">
                <span className="font-black text-slate-950 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-emerald-700" />
                  {isTa ? 'தலைமை அலுவலக முகவரி' : (language === 'hi' ? 'मुख्यालय और पंजीकृत कार्यालय' : 'Headquarters & Registered Office')}
                </span>
                <p className="text-slate-800 font-semibold leading-relaxed">
                  {isTa ? 'குமரன் பில்டிங், சின்ன மடத்துப்பாளையம், பெருந்துறை - 638 052, ஈரோடு மாவட்டம்.' : (language === 'hi' ? 'कुमारन बिल्डिंग, चिन्ना मदथुपालयम, पेरुंदुरै - 638 052, इरोड जिला, तमिलनाडु' : 'Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052, Erode District, Tamil Nadu')}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-emerald-200 space-y-1.5">
                <span className="font-black text-slate-950 flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-emerald-700" />
                  {isTa ? 'நேரடித் தொடர்பு & இணையம்' : (language === 'hi' ? 'सीधा संपर्क और वेब डेस्क' : 'Direct Contact & Web Desk')}
                </span>
                <p className="text-slate-900 font-bold font-mono">
                  +91 97916 66137
                </p>
                <p className="text-emerald-800 font-semibold truncate">
                  sriramcityhomedevelper.com
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-gradient-to-br from-[#064e3b] to-[#022c22] rounded-3xl p-6 sm:p-8 text-white space-y-6 border border-emerald-500/30 shadow-lg flex flex-col justify-between">
            <div className="space-y-4">
              <h3 className="font-serif text-xl sm:text-2xl font-black text-white border-b border-emerald-500/40 pb-3 flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-emerald-300" />
                <span>{isTa ? 'நிறுவன நிர்வாகம் & ஆளுமை' : (language === 'hi' ? 'कॉर्पोरेट शासन' : 'Corporate Governance')}</span>
              </h3>
              <div className="space-y-4 text-xs">
                <div className="flex items-start gap-3">
                  <Compass className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-white font-black text-sm">
                      {isTa ? 'நிறுவன நிர்வாக அமைப்பு' : (language === 'hi' ? 'कॉर्पोरेट शासन चार्टर' : 'Corporate Governance Charter')}
                    </strong>
                    <span className="text-emerald-100/90 font-medium leading-relaxed block mt-0.5">
                      {isTa ? 'சொத்து வாங்குவதற்கு முன் தேவையான ஆவணங்களை அலுவலகத்துடன் சரிபார்க்கவும்.' : (language === 'hi' ? 'खरीद से पहले आवश्यक संपत्ति दस्तावेज़ों की जानकारी के लिए कार्यालय से संपर्क करें।' : 'Contact the office to confirm the property documents available for review before a purchase.')}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-white font-black text-sm">
                      {isTa ? 'திட்ட ஆவணங்கள்' : (language === 'hi' ? 'परियोजना दस्तावेज़' : 'Project documentation')}
                    </strong>
                    <span className="text-emerald-100/90 font-medium leading-relaxed block mt-0.5">
                      {isTa ? 'ஒவ்வொரு சொத்து அல்லது திட்டத்திற்கான ஆவணங்களையும் தற்போதைய நிலையையும் தனித்தனியாகக் கேட்டு சரிபார்க்கவும்.' : (language === 'hi' ? 'हर संपत्ति या परियोजना के दस्तावेज़ और वर्तमान स्थिति अलग से पूछें और जाँचें।' : 'Ask for and review the documents and current status for each property or project individually.')}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Award className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-white font-black text-sm">
                      {isTa ? 'கிடைக்கும் சொத்து விவரங்கள்' : (language === 'hi' ? 'उपलब्ध संपत्ति विवरण' : 'Available property records')}
                    </strong>
                    <span className="text-emerald-100/90 font-medium leading-relaxed block mt-0.5">
                      {isTa ? 'ஒவ்வொரு திட்டத்தின் ஆவணங்களையும் தற்போதைய நிலையையும் தனித்தனியாகச் சரிபார்க்கவும்.' : (language === 'hi' ? 'हर परियोजना के दस्तावेज़ और वर्तमान स्थिति अलग से जाँचें।' : 'Review the documents and current status for each project individually.')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Link to="/contact" className="block">
                <button className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-400 hover:from-emerald-300 hover:to-emerald-300 text-slate-950 font-black text-xs sm:text-sm tracking-wide shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer">
                  <span>{isTa ? 'தலைமை அலுவலகத்தைத் தொடர்பு கொள்க' : (language === 'hi' ? 'हमारे कॉर्पोरेट कार्यालय से संपर्क करें' : 'Contact Our Corporate Office')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Diversified Corporate Sectors from PDF Pages 3 & 11 */}
      <section className="space-y-6">
        <div className="max-w-2xl">
          <h2 className="font-serif text-2xl sm:text-3xl font-black text-slate-950">
            {isTa ? 'நிறுவனத்தின் செயல்பாட்டுத் துறைகள்' : (language === 'hi' ? 'कंपनी के व्यावसायिक क्षेत्र' : 'Company Business Activities')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-800 font-semibold mt-1">
            {isTa
              ? 'வீட்டுமனைகள், விவசாயம், சூரிய மற்றும் காற்றாலை ஆற்றல், EV சேவைகள், கட்டுமானம் மற்றும் ஏற்றுமதி தொடர்பான செயல்பாடுகள்.'
              : (language === 'hi' ? 'आवासीय संपत्ति, कृषि, सौर और पवन ऊर्जा, EV सेवाएँ, निर्माण और निर्यात से जुड़ी गतिविधियाँ।' : 'Activities include residential property, agriculture, solar and wind energy, EV services, construction and exports.')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {corporateSectors.map((sector, idx) => {
            const Icon = sector.icon;
            return (
              <div
                key={idx}
                className="bg-white rounded-2xl p-6 border border-emerald-200/80 shadow-sm hover:border-emerald-500 hover:shadow-md transition-all space-y-3"
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-lg font-black text-slate-950">
                  {sector.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-800 font-medium leading-relaxed">
                  {sector.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Launch Roadmap & Strategic Pillars */}
      <section className="space-y-6">
        <div className="max-w-2xl">
          <h2 className="font-serif text-2xl sm:text-3xl font-black text-slate-950">
            {isTa ? 'நிறுவன செயல் திட்டம் & வளர்ச்சிப் படிகள்' : (language === 'hi' ? 'लॉन्च रोडमैप और रणनीतिक स्तंभ' : 'Launch Roadmap & Strategic Pillars')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-800 font-semibold mt-1">
            {isTa
              ? 'பெருந்துறையில் புதிய தொடக்கத்துடன் கட்டமைக்கப்படும் 4 முக்கிய செயல் திட்டங்கள்.'
              : (language === 'hi' ? 'हमारी सेवाओं में रियल एस्टेट, निर्माण और हरित अवसंरचना शामिल हैं।' : 'Our services span real estate, construction and green infrastructure.')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {launchRoadmap.map((m, idx) => (
            <div key={idx} className="bg-white p-6 rounded-2xl border border-emerald-200/80 shadow-sm space-y-2.5">
              <span className="font-mono text-2xl font-black text-emerald-700 block">
                PHASE {m.step}
              </span>
              <h4 className="font-serif text-base font-black text-slate-950">
                {m.title}
              </h4>
              <p className="text-xs text-slate-800 font-medium leading-relaxed">
                {m.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
