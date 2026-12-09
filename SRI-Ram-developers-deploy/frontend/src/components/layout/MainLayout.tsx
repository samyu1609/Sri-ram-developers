import { CrestMark, LionMark } from '@/components/common/BrandLogos';
import React, { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2, Phone, Mail, ShieldCheck, User, Menu, X,
  RotateCcw, ArrowRight, MapPin, ChevronRight,
  MessageCircle, CheckCircle2, Send
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { INTRO_REPLAY_EVENT, INTRO_SEEN_KEY } from '@/components/brand/BrandIntro';

export const MainLayout: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { language, t } = useLanguage();

  const handleReplayIntro = () => {
    sessionStorage.removeItem(INTRO_SEEN_KEY);
    if (location.pathname !== '/') {
      navigate('/');
    } else {
      window.dispatchEvent(new CustomEvent(INTRO_REPLAY_EVENT));
    }
  };


  const navItems: Array<{ to: string; label: string; type: 'link' | 'anchor'; badge?: string }> = [
    { to: '/', label: t('nav.home'), type: 'link' as const },
    { to: '/properties', label: t('nav.properties'), type: 'link' as const },
    { to: '/future-plans', label: t('nav.future_plans'), type: 'link' as const },
    { to: '/gallery', label: t('nav.gallery'), type: 'link' as const },
    { to: '/approvals', label: t('nav.approvals'), type: 'link' as const },
    { to: '/about', label: t('nav.about'), type: 'link' as const },
    { to: '/contact', label: t('nav.contact'), type: 'link' as const },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f8faf7] text-slate-900 selection:bg-emerald-700 selection:text-white w-full max-w-full overflow-x-clip">
      {/* 1. Top Luxury Announcement Bar - Deep Forest Emerald & Champagne Gold */}
      <div className="w-full bg-[#042017] text-emerald-100 text-[11px] sm:text-xs py-2 px-3 sm:px-6 lg:px-8 border-b border-emerald-800/70 shrink-0">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-emerald-100/90">
            <a href="tel:+919791666137" className="flex items-center gap-1.5 font-semibold hover:text-[#6ee7b7] transition-colors">
              <Phone className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
              <span>+91 97916 66137</span>
            </a>
            <a href="mailto:contact@sriramcityhomedevelper.com" className="hidden md:flex items-center gap-1.5 hover:text-[#6ee7b7] transition-colors">
              <Mail className="w-3.5 h-3.5 text-[#34d399]" />
              <span>contact@sriramcityhomedevelper.com</span>
            </a>
            <span className="hidden 2xl:flex min-w-0 items-center gap-1.5 text-emerald-200/85 font-medium">
              <MapPin className="w-3.5 h-3.5 text-[#34d399]" />
              <span className="truncate max-w-[24rem]">{t('company.address')}</span>
            </span>
          </div>

          <div className="flex items-center justify-center flex-wrap gap-2">
            <div className="hidden sm:flex items-center gap-1.5 text-[#6ee7b7] font-semibold tracking-wide text-[11px]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#34d399]" />
              <span></span>
            </div>

            <button
              onClick={handleReplayIntro}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-900/80 border border-emerald-600/50 text-emerald-200 hover:bg-emerald-800 hover:text-white transition-all font-semibold text-[10px] cursor-pointer"
              title={t('nav.replay_intro')}
            >
              <RotateCcw className="w-2.5 h-2.5 text-[#6ee7b7]" />
              <span>{t('nav.replay_intro')}</span>
            </button>

            <LanguageSwitcher variant="dark" />
          </div>
        </div>
      </div>

      {/* 2. Main Sticky Responsive Navbar */}
      <header
        className="sticky top-0 z-40 w-full border-b border-emerald-100 bg-white shadow-[0_4px_18px_rgba(4,32,23,0.06)]"
      >
        <div className="max-w-[1400px] mx-auto px-3 sm:px-5 xl:px-6 h-16 sm:h-20 flex items-center justify-between gap-2 xl:gap-3 w-full">
          {/* Brand Logo — strictly shrink-0 on xl+ so full logo + name are never compressed or overlapped */}
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 group min-w-0 flex-1 xl:flex-none xl:shrink-0">
            <CrestMark size="md" className="transition-transform group-hover:scale-105" />
            <div className="min-w-0">
              <span className="block font-serif text-base xl:text-[17px] 2xl:text-xl font-extrabold tracking-tight text-[#042017] group-hover:text-[#1b5e20] transition-colors leading-tight truncate xl:overflow-visible xl:whitespace-nowrap">
                {t('brand.name')}
              </span>
              <span className="block text-[9px] uppercase tracking-[0.08em] sm:tracking-[0.12em] text-[#047857] font-bold leading-tight">
                {t('brand.sub')}
              </span>
            </div>
            <LionMark size="md" className="transition-transform group-hover:scale-105" />
          </Link>

          {/* Desktop Nav Menu — clean readable text with proper wrap / shrink support */}
          <nav className="hidden xl:flex flex-wrap items-center justify-center flex-1 min-w-0 gap-x-1 gap-y-1 2xl:gap-x-2 text-[12px] 2xl:text-[13.5px] font-semibold text-slate-700 px-2">
            {navItems.map((item) => {
              const isActive = item.type === 'link' && location.pathname === item.to;
              if (item.type === 'anchor') {
                return (
                  <a
                    key={item.to}
                    href={item.to}
                    className="px-1.5 2xl:px-2.5 py-1.5 2xl:py-2 rounded-lg hover:text-[#1b5e20] hover:bg-emerald-50/70 transition-all whitespace-nowrap shrink-0 flex items-center gap-1"
                  >
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className="hidden 2xl:inline-block px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-[#34d399]/20 text-[#047857] border border-[#34d399]/40">
                        {item.badge}
                      </span>
                    )}
                  </a>
                );
              }
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`px-1.5 2xl:px-2.5 py-1.5 2xl:py-2 rounded-lg transition-all whitespace-nowrap shrink-0 relative ${
                    isActive
                      ? 'text-[#1b5e20] font-bold bg-emerald-50'
                      : 'hover:text-[#1b5e20] hover:bg-emerald-50/70'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute bottom-0.5 left-1.5 right-1.5 h-0.5 rounded-full bg-gradient-to-r from-[#1b5e20] to-[#34d399]" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Buttons */}
          <div className="hidden xl:flex items-center gap-2 shrink-0 whitespace-nowrap">
            <Link
              to="/auth/login"
              className="inline-flex items-center gap-1.5 px-2.5 2xl:px-3.5 py-2 rounded-xl border border-emerald-700/25 text-[11px] 2xl:text-xs font-bold text-[#042017] bg-white hover:bg-emerald-50 hover:border-[#1b5e20] transition-all whitespace-nowrap shrink-0 shadow-xs"
            >
              <User className="w-3.5 h-3.5 text-[#1b5e20] shrink-0" />
              <span>{t('nav.login')}</span>
            </Link>

            <a
              href="/#contact"
              className="inline-flex items-center gap-1.5 px-3 2xl:px-4 py-2 rounded-xl bg-gradient-to-r from-[#1b5e20] to-[#064e3b] hover:from-[#2e7d32] hover:to-[#1b5e20] text-white font-bold text-[11px] 2xl:text-xs shadow-md shadow-emerald-900/20 hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0 border border-[#34d399]/30"
            >
              <span>{t('nav.book_visit')}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#6ee7b7] shrink-0" />
            </a>
          </div>

          {/* Mobile Hamburger Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="xl:hidden p-2.5 rounded-xl text-slate-800 hover:bg-emerald-50 border border-slate-200 transition-colors shrink-0"
            aria-label={(language === 'ta' ? 'மெனுவைத் திற/மூடு' : language === 'hi' ? 'मेनू खोलें/बंद करें' : 'Toggle navigation')}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Slide-Out Menu */}
        {mobileMenuOpen && (
          <div className="xl:hidden bg-white border-b border-emerald-100 px-6 py-6 space-y-4 shadow-2xl animate-fade-in max-h-[82vh] overflow-y-auto">
            <div className="space-y-1 text-sm font-semibold text-slate-900">
              {navItems.map((item) =>
                item.type === 'anchor' ? (
                  <a
                    key={item.to}
                    href={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between py-3 px-2 rounded-lg hover:bg-emerald-50 hover:text-[#1b5e20] border-b border-slate-100"
                  >
                    <span>{item.label}</span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </a>
                ) : (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between py-3 px-2 rounded-lg border-b border-slate-100 ${
                      location.pathname === item.to ? 'text-[#1b5e20] bg-emerald-50/70 font-bold' : 'hover:bg-emerald-50 hover:text-[#1b5e20]'
                    }`}
                  >
                    <span>{item.label}</span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </Link>
                )
              )}
            </div>

            <div className="pt-3 flex flex-col gap-2.5">
              <Link
                to="/auth/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-3 rounded-xl border border-emerald-700/30 text-center text-xs font-bold text-[#042017] bg-white"
              >
                {t('nav.login')}
              </Link>
              <a
                href="/#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#1b5e20] to-[#064e3b] text-center text-xs font-bold text-white shadow-md"
              >
                {t('nav.book_visit')}
              </a>
            </div>
          </div>
        )}
      </header>

      {/* Main Outlet */}
      <main className="flex-1 w-full max-w-full overflow-x-clip">
        <Outlet />
      </main>

      {/* 3. Premium Wave-Topped Footer Inspired by Reference Design */}
      <footer className="relative mt-0 text-slate-100 bg-[#f8faf7]">
        {/* Architectural SVG Wave Transition */}
        <div className="relative h-14 sm:h-20 overflow-hidden bg-transparent text-[#042017]">
          <svg
            preserveAspectRatio="none"
            viewBox="0 0 1440 120"
            className="absolute bottom-0 left-0 w-full h-full block"
          >
            <defs>
              <linearGradient id="srcFooterWaveGrad" x1="0%" x2="100%" y1="0%" y2="0%">
                <stop offset="0%" stopColor="#1b5e20" stopOpacity="0.45" />
                <stop offset="50%" stopColor="#34d399" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#1b5e20" stopOpacity="0.45" />
              </linearGradient>
            </defs>
            <path
              d="M0,64L48,69.3C96,75,192,85,288,80C384,75,480,53,576,48C672,43,768,53,864,69.3C960,85,1056,107,1152,101.3C1248,96,1344,64,1392,48L1440,32L1440,120L0,120Z"
              fill="currentColor"
            />
            <path
              d="M0,80L60,74.7C120,69,240,59,360,64C480,69,600,91,720,96C840,101,960,91,1080,80C1200,69,1320,59,1380,53.3L1440,48L1440,120L0,120Z"
              fill="url(#srcFooterWaveGrad)"
              opacity="0.4"
            />
          </svg>
        </div>

        {/* Footer Body */}
        <div className="relative bg-[#042017] pt-12 pb-10 px-4 sm:px-6 lg:px-8 border-t border-emerald-900/50">
          <div className="max-w-7xl mx-auto space-y-12">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
              {/* Col 1: Brand Info & WhatsApp CTA */}
              <div className="lg:col-span-4 space-y-4">
                <div className="flex items-center gap-3">
                  <CrestMark size="md" />
                  <div>
                    <span className="font-serif text-xl font-extrabold text-white block leading-tight">
                      {t('brand.name')}
                    </span>
                    <span className="block text-[10px] uppercase tracking-[0.18em] text-[#6ee7b7] font-bold">
                      {t('brand.sub')}
                    </span>
                  </div>
                  <LionMark size="md" />
                </div>

                <p className="text-xs text-emerald-100/80 leading-relaxed max-w-sm font-normal">
                  {language === 'ta'
                    ? 'தமிழ்நாடு பெருந்துறையை தலைமையிடமாகக் கொண்டு இயங்கும் முன்னணி வீட்டுமனை உருவாக்கம் மற்றும் கட்டுமான நிறுவனம். 100% தெளிவான மூலப்பத்திரங்கள் மற்றும் DTCP வழிகாட்டுதலுடன் இயங்குகிறது.'
                    : (language === 'hi' ? 'पेरुंदुरै, तमिलनाडु में संपत्ति विकास और निर्माण सेवाएँ। परियोजना की उपलब्धता और दस्तावेज़ प्रकाशित अभिलेखों के अनुसार देखें।' : 'Property development and construction services in Perundurai, Tamil Nadu. Review each project’s availability and documents against published records.')}
                </p>

                <div className="text-[11px] text-[#6ee7b7] font-mono font-semibold">
                  Perundurai, Erode Dist.
                </div>

                <div className="pt-1">
                  <Link
                    to="/#contact"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1b5e20] to-[#2e7d32] hover:from-[#2e7d32] hover:to-[#1b5e20] text-white text-xs font-bold border border-emerald-400/30 shadow-md transition-all hover:-translate-y-0.5"
                  >
                    <MessageCircle className="w-4 h-4 text-[#6ee7b7]" />
                    <span>{language === 'ta' ? 'சொத்து விசாரணை' : (language === 'hi' ? 'संपत्ति पूछताछ' : 'Property enquiry')}</span>
                  </Link>
                </div>
              </div>

              {/* Col 2: Quick Links */}
              <div className="lg:col-span-2 space-y-4">
                <h4 className="font-serif text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#34d399]" />
                  <span>{language === 'ta' ? 'முக்கிய இணைப்புகள்' : (language === 'hi' ? 'त्वरित लिंक' : 'Quick Links')}</span>
                </h4>
                <ul className="space-y-2.5 text-xs text-emerald-100/80">
                  <li>
                    <Link to="/" className="inline-flex items-center gap-1.5 hover:text-[#6ee7b7] transition-colors">
                      <ChevronRight className="w-3.5 h-3.5 text-[#34d399]" /> {t('nav.home')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/properties" className="inline-flex items-center gap-1.5 hover:text-[#6ee7b7] transition-colors">
                      <ChevronRight className="w-3.5 h-3.5 text-[#34d399]" /> {t('nav.properties')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/future-plans" className="inline-flex items-center gap-1.5 hover:text-[#6ee7b7] transition-colors">
                      <ChevronRight className="w-3.5 h-3.5 text-[#34d399]" /> {t('nav.future_plans')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/gallery" className="inline-flex items-center gap-1.5 hover:text-[#6ee7b7] transition-colors">
                      <ChevronRight className="w-3.5 h-3.5 text-[#34d399]" /> {t('nav.gallery')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/approvals" className="inline-flex items-center gap-1.5 hover:text-[#6ee7b7] transition-colors">
                      <ChevronRight className="w-3.5 h-3.5 text-[#34d399]" /> {t('nav.approvals')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/faq" className="inline-flex items-center gap-1.5 hover:text-[#6ee7b7] transition-colors">
                      <ChevronRight className="w-3.5 h-3.5 text-[#34d399]" /> {t('nav.faq')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/about" className="inline-flex items-center gap-1.5 hover:text-[#6ee7b7] transition-colors">
                      <ChevronRight className="w-3.5 h-3.5 text-[#34d399]" /> {t('nav.about')}
                    </Link>
                  </li>
                  <li>
                    <Link to="/contact" className="inline-flex items-center gap-1.5 hover:text-[#6ee7b7] transition-colors">
                      <ChevronRight className="w-3.5 h-3.5 text-[#34d399]" /> {t('nav.contact')}
                    </Link>
                  </li>
                </ul>
              </div>

              {/* Col 3: Knowledge Guides & Get In Touch */}
              <div className="lg:col-span-3 space-y-4">
                <h4 className="font-serif text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#34d399]" />
                  <span>{language === 'ta' ? 'தலைமை அலுவலகம்' : (language === 'hi' ? 'संपर्क में रहें' : 'Get In Touch')}</span>
                </h4>
                <div className="text-xs text-emerald-100/80 space-y-3">
                  <a href="tel:+919791666137" className="flex items-center gap-2.5 hover:text-[#6ee7b7] transition-colors">
                    <div className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                      <Phone className="w-3.5 h-3.5 text-[#6ee7b7]" />
                    </div>
                    <span className="font-mono font-semibold">{t('company.phone')}</span>
                  </a>
                  <a href="https://sriramcityhomedevelper.com" target="_blank" rel="noreferrer" className="flex items-center gap-2.5 hover:text-[#6ee7b7] transition-colors">
                    <div className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                      <Mail className="w-3.5 h-3.5 text-[#6ee7b7]" />
                    </div>
                    <span className="break-all">{t('company.website')}</span>
                  </a>
                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-[#6ee7b7]" />
                    </div>
                    <span className="leading-relaxed">{t('company.address')}</span>
                  </div>
                </div>
              </div>

              {/* Col 4: Stay Connected + Knowledge Portals */}
              <div className="lg:col-span-3 space-y-4">
                <h4 className="font-serif text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#34d399]" />
                  <span>{language === 'ta' ? 'சொத்து விசாரணை' : (language === 'hi' ? 'संपत्ति पूछताछ' : 'Property enquiry')}</span>
                </h4>
                <p className="text-xs text-emerald-100/75 leading-relaxed font-normal">
                  {language === 'ta'
                    ? 'வெளியிடப்பட்ட சொத்து விவரங்கள் அல்லது தளப் பார்வைக்கு எங்கள் அலுவலகத்தைத் தொடர்புகொள்ளுங்கள்.'
                    : (language === 'hi' ? 'प्रकाशित संपत्ति विवरण या साइट विज़िट के लिए हमारे कार्यालय से संपर्क करें।' : 'Contact our office about published property details or to request a site visit.')}
                </p>
                <Link to="/#contact" className="inline-flex rounded-xl bg-[#065f46] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#064e3b]">{language === 'ta' ? 'விசாரணை படிவத்திற்குச் செல்ல' : language === 'hi' ? 'पूछताछ फ़ॉर्म पर जाएँ' : 'Go to enquiry form'}</Link>

                <div className="pt-2 flex flex-wrap gap-2 text-[11px]">
                  <Link to="/soil-info" className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-emerald-200 transition-colors">
                    {language === 'ta' ? 'மண் வழிகாட்டி' : (language === 'hi' ? '8 प्रकार की मिट्टी' : '8 Soil Types')}
                  </Link>
                  <Link to="/land-buying-guide" className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-emerald-200 transition-colors">
                    {language === 'ta' ? 'ஆவண சரிபார்ப்பு' : (language === 'hi' ? 'दस्तावेज़ जाँच' : 'Document Audit')}
                  </Link>
                  <Link to="/construction-guide" className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-emerald-200 transition-colors">
                    {language === 'ta' ? '15 கட்டுமான நிலைகள்' : (language === 'hi' ? '15 सिविल चरण' : '15 Civil Stages')}
                  </Link>
                </div>
              </div>
            </div>

            {/* Statutory Compliance Footer Banner */}
            <div className="pt-8 border-t border-emerald-800/60 text-[11px] text-emerald-200/65 flex flex-col md:flex-row items-center justify-between gap-4">
              <p className="text-center md:text-left max-w-3xl leading-relaxed font-normal text-emerald-200/65">
                {t('compliance.disclaimer')}
              </p>
              <div className="text-center md:text-right shrink-0 space-y-1.5">
                <div className="flex justify-center md:justify-end gap-4 text-emerald-100/80">
                  <Link to="/privacy" className="hover:text-aurum-200 transition-colors">{t('nav.privacy')}</Link>
                  <Link to="/terms" className="hover:text-aurum-200 transition-colors">{t('nav.terms')}</Link>
                  <Link to="/privacy#grievance" className="hover:text-aurum-200 transition-colors">{language === 'ta' ? 'புகார்கள்' : language === 'hi' ? 'शिकायत' : 'Grievances'}</Link>
                </div>
                <div>© {new Date().getFullYear()} Sri Ram City Home Developers{' '}
                {language === 'ta' ? 'அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை.' : (language === 'hi' ? 'सर्वाधिकार सुरक्षित।' : 'All rights reserved.')}</div>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
