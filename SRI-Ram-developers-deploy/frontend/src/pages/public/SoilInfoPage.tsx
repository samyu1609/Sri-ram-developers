import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Layers, FlaskConical, CheckCircle2, AlertTriangle, ShieldAlert,
  Send, Calendar, MapPin, Compass, Building, HelpCircle
} from 'lucide-react';
import { soilApi } from '@/services/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { useLanguage } from '@/context/LanguageContext';
import { useToast } from '@/context/ToastContext';

export const SoilInfoPage: React.FC = () => {
  const { t, language } = useLanguage();
  const toast = useToast();
  const getSoilName = (soil: any): string => {
    if (language === 'ta') return soil.name_ta || soil.name_en;
    if (language === 'hi') return soil.name_hi || soil.name_en;
    return soil.name_en;
  };
  const [selectedSoilCode, setSelectedSoilCode] = useState<string>('SOIL_RED');
  const [requestSuccess, setRequestSuccess] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  const [form, setForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    site_location: '',
    survey_number: '',
    district: 'Erode',
    preferred_test_date: '',
    suspected_soil_type: 'Red Soil',
    purpose: 'Residential House Construction',
  });

  const { data: soilResponse, isLoading } = useQuery({
    queryKey: ['soilTypes'],
    queryFn: soilApi.getSoilTypes,
  });

  const soilTypes = soilResponse?.data || [];
  const activeSoil = soilTypes.find((s: any) => s.code === selectedSoilCode) || soilTypes[0];

  const testMutation = useMutation({
    mutationFn: soilApi.submitSoilTest,
    onSuccess: () => {
      setRequestError(null);
      setRequestSuccess(true);
      toast.success(
        language === 'ta'
          ? 'மண் பரிசோதனை விண்ணப்பம் பதிவு!'
          : language === 'hi'
          ? 'मिट्टी परीक्षण अनुरोध दर्ज!'
          : 'Soil Test Request Submitted',
        language === 'ta'
          ? 'எங்கள் பொறியியல் குழு விரைவில் உங்களைத் தொடர்புகொள்ளும்.'
          : language === 'hi'
          ? 'हमारी इंजीनियरिंग टीम साइट विज़िट की पुष्टि के लिए संपर्क करेगी।'
          : 'Our geotechnical engineering team will contact you to confirm the site inspection.'
      );
      setForm({
        customer_name: '',
        customer_phone: '',
        customer_email: '',
        site_location: '',
        survey_number: '',
        district: 'Erode',
        preferred_test_date: '',
        suspected_soil_type: 'Red Soil',
        purpose: 'Residential House Construction',
      });
    },
    onError: (err: any) => {
      const msg =
        err?.message ||
        (language === 'ta'
          ? 'மண் பரிசோதனை கோரிக்கையை அனுப்ப இயலவில்லை. விவரங்களைச் சரிபார்க்கவும்.'
          : language === 'hi'
          ? 'मिट्टी परीक्षण अनुरोध दर्ज नहीं हो सका। कृपया विवरण जांचें।'
          : 'Could not register soil test request. Please verify your mobile number and details.');
      setRequestError(msg);
      toast.error(
        language === 'ta' ? 'பதிவு தோல்வி' : language === 'hi' ? 'अनुरोध विफल' : 'Request Failed',
        msg
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRequestError(null);
    testMutation.mutate({
      ...form,
      customer_email: form.customer_email.trim() || undefined,
      preferred_test_date: form.preferred_test_date || undefined,
    });
  };

  return (
    <div className="space-y-16 pb-24">
      {/* Hero Header */}
      <section className="bg-navy-gradient text-ivory-50 pt-16 pb-20 border-b border-emerald-500/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-xs font-semibold text-emerald-200 uppercase tracking-wider">
              <FlaskConical className="w-4 h-4 text-emerald-300" />
              Geotechnical Engineering & Foundation Science
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold leading-tight">
              {t('sec.soil_title')}
            </h1>
            <p className="text-sm sm:text-base text-ivory-300 leading-relaxed">
              {t('sec.soil_sub')} Explore the 8 distinct soil classifications, bearing strengths, and excavation profiles across Tamil Nadu.
            </p>
          </div>
        </div>
      </section>

      {/* Mandatory Engineering Disclaimer Alert */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8">
        <div className="p-5 rounded-2xl bg-amber-50 border-2 border-amber-300/80 shadow-md flex items-start gap-4">
          <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm text-amber-900 leading-relaxed">
            <span className="font-bold uppercase tracking-wider block">
              Important Engineering & Legal Disclaimer:
            </span>
            <p>
              The descriptions below provide general educational classification. Soil suitability and safe load-bearing capacity vary by depth, water table fluctuation, and localized strata. 
              <strong> Never construct a foundation solely based on general soil descriptions.</strong> Actual foundation sizing must be based on certified on-site borehole testing and licensed structural engineering design.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive 8 Soil Types Explorer */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-midnight">
            8 Construction Soil Types
          </h2>
          <p className="text-xs sm:text-sm text-navy-600">
            Select a soil type to inspect its grain composition, water retention, drainage, and foundation suitability.
          </p>
        </div>

        {/* Tab Selector */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 mb-10">
          {soilTypes.map((soil: any) => {
            const isActive = soil.code === (activeSoil?.code || selectedSoilCode);
            return (
              <button
                key={soil.code}
                onClick={() => setSelectedSoilCode(soil.code)}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-midnight text-emerald-300 border-2 border-emerald-500 shadow-md scale-105'
                    : 'bg-white text-navy-800 border border-navy-200 hover:border-emerald-300'
                }`}
              >
                {getSoilName(soil)}
              </button>
            );
          })}
        </div>

        {/* Selected Soil Card */}
        {activeSoil && (
          <div className="bg-white rounded-3xl shadow-luxury border border-navy-200/90 overflow-hidden">
            <div className="bg-slate-50 p-6 sm:p-8 text-ivory-50 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-emerald-500/30">
              <div>
                <span className="text-xs font-bold text-emerald-300 uppercase tracking-widest block">
                  Soil Classification Profile
                </span>
                <h3 className="font-serif text-2xl sm:text-3xl font-bold text-ivory-50 mt-1">
                  {getSoilName(activeSoil)}
                </h3>
              </div>

              <div className="flex items-center gap-3">
                <div className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs font-bold">
                  Safe Bearing: {activeSoil.bearing_capacity_range}
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-10 space-y-8">
              {/* Characteristics Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-5 rounded-2xl bg-ivory-100/70 border border-navy-100 space-y-1">
                  <span className="text-xs font-bold text-navy-500 uppercase tracking-wider block">
                    Water Retention
                  </span>
                  <p className="text-sm font-semibold text-midnight">{activeSoil.water_retention}</p>
                </div>

                <div className="p-5 rounded-2xl bg-ivory-100/70 border border-navy-100 space-y-1">
                  <span className="text-xs font-bold text-navy-500 uppercase tracking-wider block">
                    Percolation & Drainage
                  </span>
                  <p className="text-sm font-semibold text-midnight">{activeSoil.drainage}</p>
                </div>

                <div className="p-5 rounded-2xl bg-ivory-100/70 border border-navy-100 space-y-1">
                  <span className="text-xs font-bold text-navy-500 uppercase tracking-wider block">
                    Construction Suitability
                  </span>
                  <p className="text-sm font-semibold text-midnight">{activeSoil.construction_suitability}</p>
                </div>
              </div>

              {/* Physical Characteristics */}
              <div className="space-y-2">
                <h4 className="font-serif text-base font-bold text-midnight">
                  Physical & Geotechnical Characteristics
                </h4>
                <p className="text-sm text-navy-700 leading-relaxed bg-navy-50/50 p-4 rounded-xl border border-navy-100">
                  {activeSoil.characteristics}
                </p>
              </div>

              {/* Pros & Cons */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>Structural Advantages</span>
                  </div>
                  <p className="text-xs sm:text-sm text-emerald-950 leading-relaxed">
                    {activeSoil.advantages}
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-rose-50/60 border border-rose-200 space-y-2">
                  <div className="flex items-center gap-2 text-rose-800 font-bold text-sm">
                    <ShieldAlert className="w-5 h-5 text-rose-600" />
                    <span>Engineering Limitations & Hazards</span>
                  </div>
                  <p className="text-xs sm:text-sm text-rose-950 leading-relaxed">
                    {activeSoil.limitations}
                  </p>
                </div>
              </div>

              {/* Recommended Testing */}
              <div className="p-6 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                  <FlaskConical className="w-5 h-5 text-emerald-700" />
                  <span>Mandatory Lab & In-Situ Tests</span>
                </div>
                <p className="text-xs sm:text-sm text-navy-800 leading-relaxed">
                  {activeSoil.recommended_testing}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Book Soil Test Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-50 rounded-3xl p-8 sm:p-12 text-ivory-50 border border-emerald-500/40 shadow-elevated">
          <div className="max-w-3xl space-y-4 mb-8">
            <span className="text-xs font-bold text-emerald-300 uppercase tracking-widest block">
              On-Site Geotechnical Service
            </span>
            <h2 className="font-serif text-2xl sm:text-4xl font-bold text-slate-900">
              Request a Soil Investigation Test
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Our registered civil engineering team conducts Core Cutter density tests, Standard Penetration Tests (SPT), and laboratory grain size analysis across Erode and Perundurai taluks.
            </p>
          </div>

          {requestSuccess && (
            <div className="mb-6">
              <Alert variant="success" title="Request Registered Successfully!">
                Our geotechnical engineering team will contact you to confirm the field visit date and survey coordinates.
              </Alert>
            </div>
          )}

          {requestError && (
            <div className="mb-6">
              <Alert variant="error" title="Unable to Submit Soil Test Request">
                {requestError}
              </Alert>
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Input
              label="Customer Full Name"
              placeholder="e.g. K. Senthil Kumar"
              value={form.customer_name}
              onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
              required
            />
            <Input
              label="Mobile Number"
              placeholder="e.g. 97916 66137"
              value={form.customer_phone}
              onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
              required
            />
            <Input
              label="Email Address (Optional)"
              type="email"
              placeholder="name@example.com"
              value={form.customer_email}
              onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
            />

            <Input
              label="Site Location / Address"
              placeholder="e.g. Chinna Madathupalayam, Perundurai"
              value={form.site_location}
              onChange={(e) => setForm({ ...form, site_location: e.target.value })}
              required
            />
            <Input
              label="Survey Number"
              placeholder="e.g. Sy. No. 142/2B"
              value={form.survey_number}
              onChange={(e) => setForm({ ...form, survey_number: e.target.value })}
            />
            <Input
              label="Preferred Inspection Date"
              type="date"
              value={form.preferred_test_date}
              onChange={(e) => setForm({ ...form, preferred_test_date: e.target.value })}
            />

            <div className="md:col-span-3 pt-2">
              <Button
                type="submit"
                variant="gold"
                size="lg"
                isLoading={testMutation.isPending}
                rightIcon={<Send className="w-4 h-4" />}
              >
                {t('cta.request_soil_test')}
              </Button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
};

