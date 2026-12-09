import React, { useEffect, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertCircle, ArrowUp, CheckCircle2, Mail, MapPin, MessageCircle,
  Phone, Send, Shield, Sparkles, X
} from 'lucide-react';
import { enquiryApi, landApi, siteVisitsApi } from '@/services/api';
import { ShowcasePlot } from '@/data/homeContent';
import { PlanetIntro } from '@/components/3d/PlanetIntro';
import { useLanguage } from '@/context/LanguageContext';
import { useToast } from '@/context/ToastContext';
import { HeroSection } from '@/components/home/HeroSection';
import { LegalApprovalTrustStrip } from '@/components/home/LegalApprovalTrustStrip';
import { PropertyShowcaseSection } from '@/components/home/PropertyShowcaseSection';
import { LivePlotAvailabilityMap } from '@/components/home/LivePlotAvailabilityMap';
import { PlotEmiCalculator } from '@/components/home/PlotEmiCalculator';
import { EngineeringKnowledgeHub } from '@/components/home/EngineeringKnowledgeHub';
import {
  CompactFaqSection,
  LeadershipTeamSection,
  MidPageCtaBanner,
} from '@/components/home/SocialProofAndTeamSection';
import {
  AboutHeritageSection,
  ServicesAndTurnkeySection,
  VisionMissionSection,
} from '@/components/home/EditorialSections';
import { EightSectorsSection } from '@/components/home/SixStepSchemesSection';
import { WelcomeMessageSection } from '@/components/home/WelcomeMessageSection';
import { CompanyWelcomeLetterSection } from '@/components/home/CompanyWelcomeLetter';
import { getAccessToken } from '../../services/session';

export const HomePage: React.FC = () => {
  const { t, language } = useLanguage();
  const toast = useToast();
  const isTa = language === 'ta';
  const [selectedEmiPlot, setSelectedEmiPlot] = useState<ShowcasePlot | null>(null);

  const [show3DIntro, setShow3DIntro] = useState<boolean>(() => {
    return sessionStorage.getItem('sriram_solar_intro_viewed') !== 'true';
  });
  const [forcePlayIntro, setForcePlayIntro] = useState(false);

  useEffect(() => {
    const onReplayRequest = () => {
      sessionStorage.removeItem('sriram_solar_intro_viewed');
      setForcePlayIntro(true);
      setShow3DIntro(true);
    };
    window.addEventListener('sriram:replay-3d-intro', onReplayRequest);
    return () => window.removeEventListener('sriram:replay-3d-intro', onReplayRequest);
  }, []);
  const [showBackToTop, setShowBackToTop] = useState(false);

  // Modal States
  const [selectedPlotForReserve, setSelectedPlotForReserve] = useState<any | null>(null);
  const [reserveForm, setReserveForm] = useState({ name: '', phone: '' });
  const [reserveSuccess, setReserveSuccess] = useState(false);
  const [reserveError, setReserveError] = useState<string | null>(null);

  const [selectedPlotForVisit, setSelectedPlotForVisit] = useState<any | null>(null);
  const [visitSuccess, setVisitSuccess] = useState(false);
  const [visitError, setVisitError] = useState<string | null>(null);

  // Enquiry Form State
  const [enquirySuccess, setEnquirySuccess] = useState(false);
  const [enquiryError, setEnquiryError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    prospect_name: '',
    prospect_phone: '',
    prospect_email: '',
    interested_project: 'Residential Plots',
    preferred_budget: 0,
    notes: '',
  });

  // Site Visit Modal Form State matching SiteVisitCreate schema
  const [visitFormData, setVisitFormData] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    preferred_date: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    preferred_time: '10:30',
    pickup_required: false,
    pickup_location: 'Perundurai Bus Stand / Railway Junction',
  });

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 450);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Query live plots from PostgreSQL (graceful fallback handled in PropertyShowcaseSection)
  const { data: landResponse, isLoading: isPlotsLoading } = useQuery({
    queryKey: ['homeFeaturedLands'],
    queryFn: () => landApi.getLands({ limit: 6 }),
    retry: 1,
  });
  const featuredPlots = landResponse?.data || [];

  // Submit Enquiry Mutation
  const enquiryMutation = useMutation({
    mutationFn: enquiryApi.submitEnquiry,
    onSuccess: () => {
      setEnquirySuccess(true);
      setEnquiryError(null);
      toast.success(
        isTa
          ? 'விசாரணை பதிவு செய்யப்பட்டது'
          : language === 'hi'
          ? 'पूछताछ दर्ज हो गई'
          : 'Enquiry Registered',
        isTa
          ? 'எங்கள் பெருந்துறை அலுவலக அதிகாரி விரைவில் உங்களைத் தொடர்பு கொள்வார்.'
          : language === 'hi'
          ? 'हमारा पेरुंदुरै सेल्स डेस्क जल्द ही आपसे संपर्क करेगा।'
          : 'Our Perundurai relationship desk will call you shortly.'
      );
      setFormData({
        prospect_name: '',
        prospect_phone: '',
        prospect_email: '',
        interested_project: 'Residential Plots',
        preferred_budget: 0,
        notes: '',
      });
    },
    onError: (err: any) => {
      const msg =
        err.message ||
        (isTa
          ? 'விண்ணப்பம் அனுப்புவதில் சிக்கல். 10 இலக்க கைபேசி எண்ணைச் சரிபார்க்கவும்.'
          : language === 'hi'
          ? 'पूछताछ भेजने में विफल। कृपया मान्य 10-अंकीय भारतीय मोबाइल नंबर दर्ज करें।'
          : 'Failed to submit enquiry. Please enter a valid 10-digit Indian mobile number.');
      setEnquiryError(msg);
      toast.error(
        isTa ? 'விண்ணப்பம் தோல்வி' : language === 'hi' ? 'पूछताछ विफल' : 'Enquiry Failed',
        msg
      );
    },
  });

  const handleSubmitEnquiry = (e: React.FormEvent) => {
    e.preventDefault();
    setEnquiryError(null);
    enquiryMutation.mutate({
      ...formData,
      prospect_email: formData.prospect_email.trim() || undefined,
    });
  };

  // Reserve Plot Mutation (Authenticated direct hold OR public priority hold via enquiry)
  const hasAuthToken = Boolean(getAccessToken());
  const reserveMutation = useMutation({
    mutationFn: async (plot: any) => {
      if (hasAuthToken && !plot.is_fallback) {
        return landApi.reservePlot(plot.id);
      }
      const priceVal = plot.total_valuation || plot.total_price || 0;
      return enquiryApi.submitEnquiry({
        prospect_name: reserveForm.name.trim(),
        prospect_phone: reserveForm.phone.trim(),
        interested_project: `${plot.layout_name || plot.project_name} (${plot.plot_number})`,
        preferred_budget: Number(priceVal),
        notes: `Property enquiry for ${plot.plot_number}. Please confirm current availability and details.`,
      });
    },
    onSuccess: () => {
      setReserveError(null);
      setReserveSuccess(true);
      toast.success(
        isTa ? 'முன்பதிவு கோரிக்கை பதிவு!' : language === 'hi' ? 'होल्ड अनुरोध दर्ज!' : 'Plot Hold Request Sent',
        isTa
          ? 'எங்கள் பெருந்துறை அலுவலக அதிகாரி ஆவணங்களைச் சரிபார்க்க தொடர்புகொள்வார்.'
          : language === 'hi'
          ? 'दस्तावेज़ सत्यापन हेतु हमारी टीम आपसे संपर्क करेगी।'
          : 'Our Perundurai relationship desk will contact you shortly.'
      );
      setTimeout(() => {
        setSelectedPlotForReserve(null);
        setReserveSuccess(false);
        setReserveForm({ name: '', phone: '' });
      }, 2500);
    },
    onError: (err: any) => {
      const msg =
        err.message ||
        (isTa
          ? 'முன்பதிவு செய்ய இயலவில்லை. சரியான கைபேசி எண்ணை உள்ளிடவும்.'
          : language === 'hi'
          ? 'प्लॉट होल्ड नहीं हो सका। कृपया अपना 10-अंकीय मोबाइल नंबर जाँचें।'
          : 'Could not place reservation hold. Please verify your 10-digit mobile number.');
      setReserveError(msg);
      toast.error(
        isTa ? 'முன்பதிவு பிழை' : language === 'hi' ? 'आरक्षण विफल' : 'Hold Request Failed',
        msg
      );
    },
  });

  // Site Visit Mutation aligned with SiteVisitCreate schema
  const visitMutation = useMutation({
    mutationFn: (payload: any) => siteVisitsApi.bookSiteVisit(payload),
    onSuccess: () => {
      setVisitError(null);
      setVisitSuccess(true);
      toast.success(
        isTa ? 'தளப் பார்வை உறுதியானது' : language === 'hi' ? 'साइट विज़िट बुक हो गई' : 'Site Visit Scheduled',
        isTa
          ? 'உங்கள் தளப்பார்வை கோரிக்கை பெறப்பட்டது. விவரங்களை உறுதிசெய்ய அலுவலகம் தொடர்புகொள்ளும்.'
          : language === 'hi'
          ? 'साइट विज़िट अनुरोध प्राप्त हुआ। विवरण की पुष्टि के लिए कार्यालय संपर्क करेगा।'
          : 'Your site visit request was received. The office will contact you to confirm the details.'
      );
      setTimeout(() => {
        setSelectedPlotForVisit(null);
        setVisitSuccess(false);
      }, 2500);
    },
    onError: (err: any) => {
      const msg =
        err.message ||
        (isTa
          ? 'தளப்பார்வை பதிவில் பிழை. விவரங்களைச் சரிபார்க்கவும்.'
          : language === 'hi'
          ? 'विज़िट तय नहीं हो सकी। कृपया अपने संपर्क विवरण और तारीख़ जाँचें।'
          : 'Could not schedule visit. Please verify your contact details and date.');
      setVisitError(msg);
      toast.error(
        isTa ? 'தளப்பார்வை பிழை' : language === 'hi' ? 'विज़िट त्रुटि' : 'Visit Booking Failed',
        msg
      );
    },
  });

  const handleOpenVisitForPlot = (plot?: ShowcasePlot | null) => {
    setVisitError(null);
    setVisitSuccess(false);
    setSelectedPlotForVisit(
      plot || {
        id: 'GENERAL-SITE-VISIT',
        project_name: 'General property site visit',
        is_fallback: true,
      }
    );
  };

  const handlePrefillEnquiry = (interestedProject: string, budget?: number, notes?: string) => {
    setEnquirySuccess(false);
    setEnquiryError(null);
    setFormData((prev) => ({
      ...prev,
      interested_project: interestedProject,
      preferred_budget: budget || prev.preferred_budget || 0,
      notes: notes || prev.notes,
    }));
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleConfirmVisit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlotForVisit) return;
    setVisitError(null);
    const isoDateTime = `${visitFormData.preferred_date}T${visitFormData.preferred_time}:00`;
    visitMutation.mutate({
      customer_name: visitFormData.customer_name.trim(),
      customer_phone: visitFormData.customer_phone.trim(),
      customer_email: visitFormData.customer_email.trim() || undefined,
      project_name:
        selectedPlotForVisit.layout_name ||
        selectedPlotForVisit.project_name ||
        'General property site visit',
      plot_id:
        selectedPlotForVisit.is_fallback || String(selectedPlotForVisit.id || '').startsWith('REF-')
          ? undefined
          : selectedPlotForVisit.id,
      scheduled_datetime: isoDateTime,
      pickup_required: visitFormData.pickup_required,
      pickup_location: visitFormData.pickup_required ? visitFormData.pickup_location : undefined,
    });
  };

  return (
    <div className="w-full overflow-x-clip">
      {/* 3D Solar System Introduction Fullscreen Experience */}
      {show3DIntro && (
        <PlanetIntro
          forcePlay={forcePlayIntro}
          onComplete={() => {
            setForcePlayIntro(false);
            setShow3DIntro(false);
          }}
        />
      )}

      {/* 1. Full-Bleed Architectural Hero (PDF Page 1-3 + Luxury Aesthetics) */}
      <HeroSection
        onBookSiteVisit={() => handleOpenVisitForPlot()}
        onReplay3DIntro={() => {
          sessionStorage.removeItem('sriram_solar_intro_viewed');
          setForcePlayIntro(true);
          setShow3DIntro(true);
        }}
      />

      {/* Company introduction and verified company overview */}
      <WelcomeMessageSection />
      <CompanyWelcomeLetterSection />
      <AboutHeritageSection />
      <VisionMissionSection />

      {/* 3. Rich Forest Green Featured Plots Showcase */}
      <PropertyShowcaseSection
        plots={featuredPlots}
        isLoading={isPlotsLoading}
        onReserveClick={(plot) => {
          setReserveError(null);
          setReserveSuccess(false);
          setSelectedPlotForReserve(plot);
        }}
        onVisitClick={(plot) => {
          setVisitError(null);
          setVisitSuccess(false);
          setSelectedPlotForVisit(plot);
        }}
        onEnquireClick={(plot) => handlePrefillEnquiry(
          `${plot.layout_name || plot.project_name}${plot.plot_number ? ` (${plot.plot_number})` : ''}`,
          Number(plot.total_valuation || plot.total_price || 0),
          'Please share current availability and published property details.'
        )}
      />

      {/* 3b. Interactive Live Plot Availability Grid & Detail Drawer */}
      <LivePlotAvailabilityMap
        onBookSiteVisit={(plot) => handleOpenVisitForPlot(plot)}
        onSelectForEmi={(plot) => {
          setSelectedEmiPlot(plot);
          document.getElementById('plot-emi-calculator')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onEnquirePlot={(plot) => {
          const totalVal = plot.total_valuation || plot.total_price || 0;
          const details = [
            plot.total_area_sqft || plot.area_sqft ? `${plot.total_area_sqft || plot.area_sqft} Sq.Ft` : '',
            plot.facing_direction ? `${plot.facing_direction} Facing` : '',
            plot.survey_number ? `Survey No. ${plot.survey_number}` : '',
          ].filter(Boolean).join(', ');
          handlePrefillEnquiry(
            `${plot.layout_name || plot.project_name} (${plot.plot_number})`,
            Number(totalVal),
            `Enquiry for ${plot.plot_number}${details ? ` (${details})` : ''}. Please confirm current availability and details.`
          );
        }}
      />

      {/* 5. Interactive 6 Primary Step Progression Tables (PDF Pages 4-9) */}
      {/* Legacy programme section intentionally omitted from the public homepage. */}

      {/* 6. The 8 Business Verticals Grid (PDF Page 3 & Page 11) */}
      <EightSectorsSection />

      {/* Architecture and construction services */}
      <ServicesAndTurnkeySection />

      {/* Geotechnical, legal & civil engineering knowledge hub */}
      <EngineeringKnowledgeHub />

      {/* Headquarters, functional wings and advisory desks */}
      <LeadershipTeamSection />

      {/* Mid-page call to action */}
      <MidPageCtaBanner />

      {/* Frequently asked questions */}
      <CompactFaqSection />

      {/* Plot cost & EMI calculator */}
      <PlotEmiCalculator
        selectedPlot={selectedEmiPlot}
        onBookSiteVisit={(plot) => handleOpenVisitForPlot(plot)}
        onEnquireBudget={(budget, plot) => {
          const targetLabel = plot
            ? `${plot.layout_name || plot.project_name} (${plot.plot_number})`
            : `Custom EMI Plot Plan (~₹${Math.round(budget).toLocaleString('en-IN')})`;
          handlePrefillEnquiry(
            targetLabel,
            Math.round(budget),
            `Plot cost & EMI enquiry${plot ? ` for ${plot.plot_number}` : ''} — estimated plot value: ₹${Math.round(budget).toLocaleString('en-IN')}.`
          );
        }}
      />

      {/* Published credentials only; the component renders an empty state when none are public. */}
      <LegalApprovalTrustStrip />

      {/* 15. Corporate Consultation & Callback Form Section */}
      <section id="contact" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="rounded-3xl bg-gradient-to-br from-[#064e3b] via-[#043628] to-[#042017] p-8 sm:p-12 lg:p-14 text-white shadow-2xl border border-[#34d399]/30">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Left Contact Text */}
              <div className="lg:col-span-5 space-y-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-[#34d399]/40 text-xs font-semibold text-[#6ee7b7] tracking-wider uppercase">
                  <Sparkles className="w-4 h-4" />
                  {isTa ? 'பெருந்துறை நேரடி உதவி மையம்' : (language === 'hi' ? 'पेरुंदुरै कॉर्पोरेट सीधी लाइन' : 'Direct Perundurai Corporate Line')}
                </div>

                <h2 className="font-serif text-3xl sm:text-4xl font-extrabold leading-tight text-white">
                  {t('sec.contact_title')}
                </h2>

                <p className="text-sm text-emerald-100/85 leading-relaxed font-normal">
                  {t('sec.contact_sub')}
                </p>

                <div className="space-y-4 pt-4 border-t border-white/15 text-xs text-emerald-100/85">
                  <div className="flex items-center gap-3.5">
                    <div className="w-9 h-9 rounded-xl bg-white/10 border border-[#34d399]/35 flex items-center justify-center text-[#6ee7b7] shrink-0">
                      <Phone className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-white">
                        {isTa ? 'வாடிக்கையாளர் உதவி எண் (Cell):' : (language === 'hi' ? 'ग्राहक हेल्पलाइन (मोबाइल)' : 'Customer Helpline (Cell)')}
                      </div>
                      <a href="tel:+919791666137" className="text-[#6ee7b7] font-mono font-bold hover:underline">
                        +91 97916 66137
                      </a>
                    </div>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <div className="w-9 h-9 rounded-xl bg-white/10 border border-[#34d399]/35 flex items-center justify-center text-[#6ee7b7] shrink-0">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-white">
                        {isTa ? 'மின்னஞ்சல் & இணையதளம்:' : (language === 'hi' ? 'कॉर्पोरेट ईमेल और पोर्टल' : 'Corporate Email & Portal')}
                      </div>
                      <a href="https://sriramcityhomedevelper.com" target="_blank" rel="noreferrer" className="text-[#6ee7b7] hover:underline break-all block">
                        sriramcityhomedevelper.com
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-xl bg-white/10 border border-[#34d399]/35 flex items-center justify-center text-[#6ee7b7] shrink-0">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-white">
                        {isTa ? 'தலைமை அலுவலகம்:' : (language === 'hi' ? 'पंजीकृत मुख्यालय' : 'Registered Headquarters')}
                      </div>
                      <p className="text-emerald-100/80 font-normal mt-0.5 leading-relaxed">
                        {isTa
                          ? 'குமரன் பில்டிங், சின்ன மடத்துப்பாளையம், பெருந்துறை - 638 052, ஈரோடு மாவட்டம்.'
                          : (language === 'hi' ? 'कुमारन बिल्डिंग, चिन्ना मदथुपालयम, पेरुंदुरै - 638 052, इरोड जिला।' : 'Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052, Erode Dist.')}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Contact Form */}
              <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 text-slate-900 shadow-2xl border border-emerald-100">
                {enquirySuccess ? (
                  <div className="p-8 text-center space-y-4 animate-fade-in">
                    <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-[#1b5e20] flex items-center justify-center">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <h3 className="font-serif text-xl font-bold text-[#042017]">
                      {isTa ? 'விசாரணை வெற்றிகரமாக பதிவு செய்யப்பட்டது!' : (language === 'hi' ? 'पूछताछ सफलतापूर्वक दर्ज हो गई!' : 'Inquiry Successfully Registered!')}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md mx-auto font-normal">
                      {t('form.success')}
                    </p>
                    <button
                      onClick={() => setEnquirySuccess(false)}
                      className="px-6 py-2.5 rounded-xl bg-gold-gradient text-white font-bold text-xs cursor-pointer"
                    >
                      {isTa ? 'மற்றொரு விசாரணையை பதிவு செய்ய' : (language === 'hi' ? 'एक और पूछताछ भेजें' : 'Submit Another Inquiry')}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitEnquiry} className="space-y-4 text-xs font-medium">
                    {enquiryError && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{enquiryError}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-slate-800 font-bold mb-1.5">{t('form.name')} *</label>
                        <input
                          required
                          type="text"
                          value={formData.prospect_name}
                          onChange={(e) => setFormData({ ...formData, prospect_name: e.target.value })}
                          placeholder={isTa ? 'எ.கா: ஆர். சுப்பிரமணியன்' : (language === 'hi' ? 'जैसे: आर. सुब्रमण्यम' : 'e.g. R. Subramanian')}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1b5e20] focus:ring-2 focus:ring-emerald-500/20 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-800 font-bold mb-1.5">{t('form.phone')} *</label>
                        <input
                          required
                          type="tel"
                          value={formData.prospect_phone}
                          onChange={(e) => setFormData({ ...formData, prospect_phone: e.target.value })}
                          placeholder="+91 97916 66137"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1b5e20] focus:ring-2 focus:ring-emerald-500/20 outline-none font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-slate-800 font-bold mb-1.5">{t('form.email')}</label>
                        <input
                          type="email"
                          value={formData.prospect_email}
                          onChange={(e) => setFormData({ ...formData, prospect_email: e.target.value })}
                          placeholder="name@example.com"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1b5e20] focus:ring-2 focus:ring-emerald-500/20 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-800 font-bold mb-1.5">
                          {isTa ? 'விருப்பமான திட்டம் / பிரிவு' : (language === 'hi' ? 'रुचि की परियोजना / क्षेत्र' : 'Interested Project / Sector')}
                        </label>
                        <select
                          value={formData.interested_project}
                          onChange={(e) => setFormData({ ...formData, interested_project: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1b5e20] focus:ring-2 focus:ring-emerald-500/20 outline-none bg-white"
                        >
                          {![
                            'Residential Plots',
                            'Turnkey Villa & House Construction',
                            'Farmland & Managed Estate Plots',
                            'Residential Plots & Farm House Site Visit',
                            'Solar, Wind, EV & Turnkey Construction',
                          ].includes(formData.interested_project) && (
                            <option value={formData.interested_project}>
                              {formData.interested_project}
                            </option>
                          )}
                          <option value="Residential Plots">
                            {isTa ? 'வீட்டுமனைகள்' : (language === 'hi' ? 'आवासीय प्लॉट' : 'Residential Plots')}
                          </option>
                          <option value="Turnkey Villa & House Construction">
                            {isTa ? 'வீடு & வில்லா கட்டுமானம்' : (language === 'hi' ? 'टर्नकी विला और घर निर्माण' : 'Turnkey Villa & House Construction')}
                          </option>
                          <option value="Farmland & Managed Estate Plots">
                            {isTa ? 'பண்ணை நிலம் & எஸ்டேட் மனைகள்' : (language === 'hi' ? 'फार्म लैंड और मैनेज्ड एस्टेट प्लॉट' : 'Farmland & Managed Estate Plots')}
                          </option>
                          <option value="Residential Plots & Farm House Site Visit">
                            {isTa ? 'வீட்டுமனைகள் & பண்ணை வீடுகள் பார்வை' : (language === 'hi' ? 'आवासीय प्लॉट और फार्म हाउस साइट विज़िट' : 'Residential Plots & Farm House Site Visit')}
                          </option>
                          <option value="Solar, Wind, EV & Turnkey Construction">
                            {isTa ? 'சோலார், காற்றாலை, EV & வீடு கட்டுமானம்' : (language === 'hi' ? 'सौर, पवन, EV और टर्नकी निर्माण' : 'Solar, Wind, EV & Turnkey Construction')}
                          </option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-slate-800 font-bold mb-1.5">{t('form.message')}</label>
                      <textarea
                        rows={3}
                        value={formData.notes}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        placeholder={
                          isTa
                            ? 'உங்கள் மனைத் தேவை, கட்டுமானத் திட்டம் அல்லது தளப் பார்வை விபரங்களைக் குறிப்பிடவும்...'
                            : (language === 'hi' ? 'अपनी प्लॉट, निर्माण परियोजना या साइट विज़िट संबंधी जानकारी बताएँ...' : 'Specify your property, construction project or preferred site visit details...')
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1b5e20] focus:ring-2 focus:ring-emerald-500/20 outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={enquiryMutation.isPending}
                      className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#1b5e20] to-[#064e3b] hover:from-[#2e7d32] hover:to-[#1b5e20] text-white font-extrabold text-sm shadow-lg hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 text-center"
                    >
                      <Send className="w-4 h-4 text-[#6ee7b7]" />
                      <span>
                        {enquiryMutation.isPending
                          ? isTa
                            ? 'பதிவாகிறது...'
                            : (language === 'hi' ? 'भेजा जा रहा है...' : 'Submitting...')
                          : t('form.submit')}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>

          {/* Statutory Legal Compliance Notice */}
          <div className="p-6 rounded-2xl bg-[#f8faf7] border border-slate-200 text-slate-700 text-xs leading-relaxed space-y-2">
            <div className="font-bold text-[#042017] uppercase tracking-wider flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#34d399]" />
              <span>
                {isTa
                  ? 'சட்டபூர்வ வெளிப்படைத்தன்மை & RERA ஒழுங்குமுறை அறிவிப்பு'
                  : (language === 'hi' ? 'वैधानिक रियल एस्टेट और कानूनी अनुपालन सूचना' : 'Statutory Real Estate & Legal Compliance Notice')}
              </span>
            </div>
            <p className="font-normal text-slate-600">{t('compliance.disclaimer')}</p>
            <div className="pt-1 text-[11px] text-slate-500 font-mono">
              Sri Ram City Home Developers • Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052 • Cell: +91 97916 66137 • sriramcityhomedevelper.com
            </div>
          </div>
        </div>
      </section>

      {/* FLOATING QUICK ACTION BUTTONS (WhatsApp, Call & Back-to-Top) */}
      <div className="fixed right-3 bottom-3 sm:right-4 sm:bottom-5 z-40 flex flex-col items-center gap-2.5 sm:gap-3">
        <a
          href="https://wa.me/919791666137?text=Hello%20Sri%20Ram%20City%20Home%20Developers%2C%20I%20would%20like%20details%20about%20your%20properties%20and%20projects."
          target="_blank"
          rel="noopener noreferrer"
          title="Chat on WhatsApp"
          aria-label="Chat on WhatsApp"
          className="group relative w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-[#1b5e20] hover:bg-[#2e7d32] text-white shadow-xl flex items-center justify-center hover:scale-110 transition-all border border-[#34d399]/50"
        >
          <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6 text-[#6ee7b7]" />
          <span className="hidden md:block absolute right-full mr-3 px-3 py-1.5 rounded-lg bg-[#042017] text-white text-xs font-semibold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none shadow-lg">
            {isTa ? 'வாட்ஸ்அப் உதவி' : (language === 'hi' ? 'WhatsApp पर चैट करें' : 'Chat on WhatsApp')}
          </span>
        </a>

        <a
          href="tel:+919791666137"
          title="Call Perundurai Desk"
          aria-label="Call +91 97916 66137"
          className="group relative w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-gold-gradient text-white shadow-xl flex items-center justify-center hover:scale-110 transition-all"
        >
          <Phone className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="hidden md:block absolute right-full mr-3 px-3 py-1.5 rounded-lg bg-[#042017] text-white text-xs font-semibold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none shadow-lg">
            +91 97916 66137
          </span>
        </a>

        {showBackToTop && (
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            title="Back to top"
            aria-label="Back to top"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#042017]/85 backdrop-blur-md text-white border border-white/20 shadow-lg flex items-center justify-center hover:scale-110 transition-all cursor-pointer animate-fade-in"
          >
            <ArrowUp className="w-4 h-4 text-[#6ee7b7]" />
          </button>
        )}
      </div>

      {/* MODAL: Reserve Plot Dialog */}
      {selectedPlotForReserve && (
        <div
          onClick={() => setSelectedPlotForReserve(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/75 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-emerald-200 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-lg font-bold text-[#042017]">
                {isTa ? 'மனையை முன்பதிவு செய்ய' : (language === 'hi' ? 'प्लॉट संपत्ति आरक्षित करें' : 'Reserve Plotted Property')}
              </h3>
              <button
                onClick={() => setSelectedPlotForReserve(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {reserveSuccess ? (
              <div className="text-center py-6 space-y-2 text-[#1b5e20]">
                <CheckCircle2 className="w-12 h-12 mx-auto" />
                <h4 className="font-bold text-base">
                  {isTa ? 'முன்பதிவு கோரிக்கை பதிவு செய்யப்பட்டது!' : (language === 'hi' ? 'प्लॉट होल्ड अनुरोध दर्ज हो गया!' : 'Plot Hold Request Registered!')}
                </h4>
                <p className="text-xs text-slate-600 font-normal">
                  {isTa
                    ? 'எங்கள் பெருந்துறை அலுவலக அதிகாரி விரைவில் உங்களைத் தொடர்புகொள்வார்.'
                    : (language === 'hi' ? 'हमारा पेरुंदुरै रिलेशनशिप डेस्क दस्तावेज़ सत्यापित करने के लिए जल्द ही आपसे संपर्क करेगा।' : 'Our Perundurai relationship desk will contact you shortly to verify documents.')}
                </p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setReserveError(null);
                  reserveMutation.mutate(selectedPlotForReserve);
                }}
                className="space-y-4"
              >
                <div className="p-4 rounded-xl bg-[#f8faf7] border border-slate-200 space-y-1 text-xs">
                  <div className="font-bold text-[#042017] text-sm">
                    {selectedPlotForReserve.layout_name || selectedPlotForReserve.project_name}
                  </div>
                  <div className="text-slate-600 font-mono">
                    {selectedPlotForReserve.plot_number} •{' '}
                    {selectedPlotForReserve.total_area_sqft || selectedPlotForReserve.area_sqft} Sq.Ft
                  </div>
                  <div className="text-[#1b5e20] font-bold font-serif text-lg pt-1">
                    ₹
                    {Number(
                      selectedPlotForReserve.total_valuation || selectedPlotForReserve.price_inr || 0
                    ).toLocaleString('en-IN')}
                  </div>
                </div>

                {reserveError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{reserveError}</span>
                  </div>
                )}

                {(!hasAuthToken || selectedPlotForReserve.is_fallback) && (
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block text-slate-800 font-bold mb-1">
                        {isTa ? 'உங்கள் பெயர் *' : (language === 'hi' ? 'आपका पूरा नाम *' : 'Your Full Name *')}
                      </label>
                      <input
                        required
                        type="text"
                        value={reserveForm.name}
                        onChange={(e) => setReserveForm({ ...reserveForm, name: e.target.value })}
                        placeholder={isTa ? 'பெயரை உள்ளிடவும்' : (language === 'hi' ? 'अपना नाम दर्ज करें' : 'Enter your name')}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1b5e20] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-800 font-bold mb-1">
                        {isTa ? 'கைபேசி எண் *' : (language === 'hi' ? '10-अंकीय मोबाइल नंबर *' : '10-Digit Mobile Number *')}
                      </label>
                      <input
                        required
                        type="tel"
                        value={reserveForm.phone}
                        onChange={(e) => setReserveForm({ ...reserveForm, phone: e.target.value })}
                        placeholder="97916 66137"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1b5e20] outline-none font-mono"
                      />
                    </div>
                  </div>
                )}

                <p className="text-xs text-slate-600 leading-relaxed font-normal">
                  {isTa
                    ? 'இந்த மனையை 48 மணி நேர முன்னுரிமைப் பதிவில் வைக்க உறுதிப்படுத்தவும். ஆன்லைன் கட்டணம் எதுவும் தேவையில்லை.'
                    : (language === 'hi' ? 'इस प्लॉट पर 48 घंटे की प्राथमिकता होल्ड का अनुरोध करें। ऑनलाइन अग्रिम भुगतान की आवश्यकता नहीं है।' : 'Request a 48-hour priority hold on this plot. Zero online advance payment required.')}
                </p>

                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedPlotForReserve(null)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {isTa ? 'ரத்து' : (language === 'hi' ? 'रद्द करें' : 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={reserveMutation.isPending}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#1b5e20] to-[#064e3b] text-white font-bold text-xs shadow-md hover:brightness-110 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {reserveMutation.isPending
                      ? isTa
                        ? 'பதிவாகிறது...'
                        : (language === 'hi' ? 'प्रक्रिया जारी है...' : 'Processing...')
                      : isTa
                      ? 'முன்பதிவை உறுதிசெய்'
                      : (language === 'hi' ? 'प्राथमिकता होल्ड की पुष्टि करें' : 'Confirm Priority Hold')}
                  </button>
                </div>

                {!hasAuthToken && (
                  <div className="text-center text-[11px] text-slate-500 pt-1">
                    {isTa ? 'ஏற்கனவே உறுப்பினரா?' : (language === 'hi' ? 'मौजूदा सदस्य?' : 'Existing member?')}{' '}
                    <Link to="/auth/login" className="text-[#1b5e20] font-bold underline">
                      {t('nav.login')}
                    </Link>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Book Site Visit Dialog */}
      {selectedPlotForVisit && (
        <div
          onClick={() => setSelectedPlotForVisit(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/75 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-emerald-200 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-lg font-bold text-[#042017]">
                {isTa ? 'தளப்பார்வை கோரிக்கை' : (language === 'hi' ? 'साइट विज़िट अनुरोध' : 'Request a site visit')}
              </h3>
              <button
                onClick={() => setSelectedPlotForVisit(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {visitSuccess ? (
              <div className="text-center py-6 space-y-2 text-[#1b5e20]">
                <CheckCircle2 className="w-12 h-12 mx-auto" />
                <h4 className="font-bold text-base">
                  {isTa ? 'தளப்பார்வை கோரிக்கை பெறப்பட்டது' : (language === 'hi' ? 'साइट विज़िट अनुरोध प्राप्त हुआ' : 'Site visit request received')}
                </h4>
                <p className="text-xs text-slate-600 font-normal">
                  {isTa
                    ? 'விவரங்களை உறுதிசெய்ய அலுவலகம் உங்களைத் தொடர்புகொள்ளும்.'
                    : (language === 'hi' ? 'विवरण की पुष्टि के लिए कार्यालय आपसे संपर्क करेगा।' : 'The office will contact you to confirm the details.')}
                </p>
              </div>
            ) : (
              <form onSubmit={handleConfirmVisit} className="space-y-4 text-xs font-medium">
                <div className="p-3 bg-[#f8faf7] rounded-xl border border-slate-200 text-xs">
                  <span className="text-slate-500 block">
                    {isTa ? 'தேர்ந்தெடுத்த மனை:' : (language === 'hi' ? 'चयनित संपत्ति:' : 'Selected Property:')}
                  </span>
                  <span className="font-bold text-[#042017]">
                    {selectedPlotForVisit.layout_name || selectedPlotForVisit.project_name} (
                    {selectedPlotForVisit.plot_number})
                  </span>
                </div>

                {visitError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{visitError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-slate-800 font-bold mb-1">
                    {isTa ? 'உங்கள் பெயர் *' : (language === 'hi' ? 'आपका पूरा नाम *' : 'Your Full Name *')}
                  </label>
                  <input
                    required
                    type="text"
                    value={visitFormData.customer_name}
                    onChange={(e) =>
                      setVisitFormData({ ...visitFormData, customer_name: e.target.value })
                    }
                    placeholder="e.g. S. Murugesan"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1b5e20] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-800 font-bold mb-1">
                    {isTa ? 'கைபேசி எண் *' : (language === 'hi' ? 'संपर्क फ़ोन *' : 'Contact Phone *')}
                  </label>
                  <input
                    required
                    type="tel"
                    value={visitFormData.customer_phone}
                    onChange={(e) =>
                      setVisitFormData({ ...visitFormData, customer_phone: e.target.value })
                    }
                    placeholder="+91 97916 66137"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-[#1b5e20] outline-none font-mono"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-800 font-bold mb-1">
                      {isTa ? 'விருப்பமான தேதி *' : (language === 'hi' ? 'पसंदीदा तारीख़ *' : 'Preferred Date *')}
                    </label>
                    <input
                      required
                      type="date"
                      value={visitFormData.preferred_date}
                      onChange={(e) =>
                        setVisitFormData({ ...visitFormData, preferred_date: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-[#1b5e20] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-800 font-bold mb-1">
                      {isTa ? 'நேரம்' : (language === 'hi' ? 'समय स्लॉट' : 'Time Slot')}
                    </label>
                    <select
                      value={visitFormData.preferred_time}
                      onChange={(e) =>
                        setVisitFormData({ ...visitFormData, preferred_time: e.target.value })
                      }
                      className="w-full px-2.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-[#1b5e20] outline-none bg-white"
                    >
                      <option value="10:30">{isTa ? 'காலை (10:30 AM)' : (language === 'hi' ? 'सुबह (10:30)' : 'Morning (10:30 AM)')}</option>
                      <option value="14:30">{isTa ? 'மதியம் (02:30 PM)' : (language === 'hi' ? 'दोपहर (02:30)' : 'Afternoon (02:30 PM)')}</option>
                      <option value="16:30">{isTa ? 'மாலை (04:30 PM)' : (language === 'hi' ? 'शाम (04:30)' : 'Evening (04:30 PM)')}</option>
                    </select>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#f8faf7] border border-slate-200 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-800 font-bold">
                    <input
                      type="checkbox"
                      checked={visitFormData.pickup_required}
                      onChange={(e) =>
                        setVisitFormData({ ...visitFormData, pickup_required: e.target.checked })
                      }
                      className="rounded text-[#1b5e20]"
                    />
                    <span>{isTa ? 'வாகன வசதி கோரவும்' : (language === 'hi' ? 'वाहन पिकअप का अनुरोध करें' : 'Request vehicle pickup')}</span>
                  </label>
                  {visitFormData.pickup_required && (
                    <input
                      type="text"
                      required
                      value={visitFormData.pickup_location}
                      onChange={(e) =>
                        setVisitFormData({ ...visitFormData, pickup_location: e.target.value })
                      }
                      placeholder="Perundurai Bus Stand / Erode Junction"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#1b5e20] outline-none bg-white"
                    />
                  )}
                </div>

                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedPlotForVisit(null)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {isTa ? 'ரத்து' : (language === 'hi' ? 'रद्द करें' : 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={visitMutation.isPending}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#1b5e20] to-[#064e3b] text-white font-bold text-xs shadow-md hover:brightness-110 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {visitMutation.isPending
                      ? isTa
                        ? 'பதிவாகிறது...'
                        : (language === 'hi' ? 'बुक हो रहा है...' : 'Booking...')
                      : isTa
                      ? 'தளப் பார்வை உறுதிசெய்'
                      : (language === 'hi' ? 'विज़िट की पुष्टि करें' : 'Confirm Visit')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
