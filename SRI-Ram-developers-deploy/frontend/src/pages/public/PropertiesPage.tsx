import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  MapPin, Search, ShieldCheck, Calendar, Droplets, Zap, AlertCircle
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Alert } from '@/components/ui/Alert';
import { landApi, siteVisitsApi } from '@/services/api';
import { useLanguage } from '@/context/LanguageContext';
import { useToast } from '@/context/ToastContext';

const getPlotArea = (p: any) => Number(p?.area_sqft || p?.total_area_sqft || 0);
const getPlotPrice = (p: any) => {
  const value = p?.total_price ?? p?.total_valuation;
  return value == null ? null : Number(value);
};
const getPlotFacing = (p: any) => String(p?.facing_direction || p?.facing || '');

export const PropertiesPage: React.FC = () => {
  const { t, language } = useLanguage();
  const toast = useToast();
  const isTa = language === 'ta';
  const tr = (en: string, ta: string, hi: string) => (language === 'ta' ? ta : language === 'hi' ? hi : en);
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [facingFilter, setFacingFilter] = useState<string>('ALL');
  const [sizeFilter, setSizeFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'layout'>('grid');
  const [selectedPlot, setSelectedPlot] = useState<any>(null);
  const [bookingPlot, setBookingPlot] = useState<any>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const defaultVisitDateTime = `${new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0]}T10:30`;

  // Site visit booking form state
  const [visitForm, setVisitForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    scheduled_datetime: defaultVisitDateTime,
    pickup_required: false,
    pickup_location: 'Perundurai Bus Stand / Erode Junction',
  });

  const { data: landResponse } = useQuery({
    queryKey: ['landRecords', statusFilter],
    queryFn: () =>
      landApi.getLands({
        status:
          statusFilter === 'ALL' || statusFilter === 'BOOKED'
            ? undefined
            : statusFilter,
        limit: 100,
      }),
  });

  const reserveMutation = useMutation({
    mutationFn: (plotId: string) => landApi.reservePlot(plotId),
    onSuccess: () => {
      const msg = isTa
        ? `மனை எண் ${selectedPlot?.plot_number} தற்காலிகமாக வைக்கப்பட்டுள்ளது. விவரங்களை உறுதிசெய்ய அலுவலகம் உங்களைத் தொடர்புகொள்ளும்.`
        : language === 'hi'
        ? `प्लॉट ${selectedPlot?.plot_number} अस्थायी रूप से होल्ड किया गया है। विवरण की पुष्टि के लिए कार्यालय संपर्क करेगा।`
        : `Plot ${selectedPlot?.plot_number} has been temporarily held. The office will contact you to confirm the details.`;
      setActionError(null);
      setActionSuccess(msg);
      toast.success(tr('Plot Blocked', 'மனை முன்பதிவு', 'प्लॉट ब्लॉक'), msg);
      queryClient.invalidateQueries({ queryKey: ['landRecords'] });
      setSelectedPlot(null);
    },
    onError: (err: any) => {
      const msg =
        err?.message ||
        tr(
          'Please sign in to place a plot hold, or request a site visit below.',
          'மனை தற்காலிகமாக வைக்க உள்நுழையவும் அல்லது தளப்பார்வை கோரவும்.',
          'प्लॉट होल्ड करने के लिए साइन इन करें या साइट विज़िट का अनुरोध करें।'
        );
      setActionError(msg);
      toast.error(tr('Block Request Failed', 'முன்பதிவு தோல்வி', 'अनुरोध विफल'), msg);
    },
  });

  const visitMutation = useMutation({
    mutationFn: (payload: any) => siteVisitsApi.bookSiteVisit(payload),
    onSuccess: () => {
      const msg = isTa
        ? `${bookingPlot?.layout_name || 'Sri Ram City'} தளப்பார்வை கோரிக்கை பெறப்பட்டது. விவரங்களை உறுதிசெய்ய அலுவலகம் தொடர்புகொள்ளும்.`
        : language === 'hi'
        ? `${bookingPlot?.layout_name || 'Sri Ram City'} के लिए साइट विज़िट अनुरोध प्राप्त हुआ। विवरण की पुष्टि के लिए कार्यालय संपर्क करेगा।`
        : `The site visit request for ${bookingPlot?.layout_name || 'Sri Ram City'} was received. The office will contact you to confirm the details.`;
      setActionError(null);
      setActionSuccess(msg);
      toast.success(tr('Site Visit Booked', 'தளப்பார்வை உறுதியானது', 'साइट विज़िट बुक'), msg);
      setBookingPlot(null);
      setVisitForm({
        customer_name: '',
        customer_phone: '',
        customer_email: '',
        scheduled_datetime: defaultVisitDateTime,
        pickup_required: false,
        pickup_location: 'Perundurai Bus Stand / Erode Junction',
      });
    },
    onError: (err: any) => {
      const msg =
        err?.message ||
        tr(
          'Could not schedule site visit. Please check your 10-digit mobile number and preferred time.',
          'தளப்பார்வை பதிவில் பிழை. கைபேசி எண் மற்றும் நேரத்தைச் சரிபார்க்கவும்.',
          'साइट विज़िट बुक नहीं हो सकी। कृपया मोबाइल नंबर और समय जांचें।'
        );
      setActionError(msg);
      toast.error(tr('Site Visit Error', 'தளப்பார்வை பிழை', 'साइट विज़िट त्रुटि'), msg);
    },
  });

  const plots = landResponse?.data || [];
  const filteredPlots = plots.filter((plot: any) => {
    const term = searchTerm.toLowerCase().trim();
    const matchesSearch =
      !term ||
      plot.layout_name?.toLowerCase().includes(term) ||
      plot.plot_number?.toLowerCase().includes(term) ||
      plot.survey_number?.toLowerCase().includes(term) ||
      plot.village?.toLowerCase().includes(term) ||
      plot.location?.toLowerCase().includes(term);

    const normStatus = String(plot.status || 'UNKNOWN').toUpperCase();
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'BOOKED' && (normStatus === 'BOOKED' || normStatus === 'REGISTERED')) ||
      (statusFilter === 'BLOCKED' && (normStatus === 'BLOCKED' || normStatus === 'RESERVED')) ||
      normStatus === statusFilter;

    const facingVal = getPlotFacing(plot).toLowerCase();
    const isCorner = facingVal.includes('corner') || Boolean(plot.is_corner || plot.corner_plot);
    const matchesFacing =
      facingFilter === 'ALL' ||
      (facingFilter === 'NORTH' && facingVal.includes('north')) ||
      (facingFilter === 'EAST' && facingVal.includes('east')) ||
      (facingFilter === 'CORNER' && isCorner);

    const areaVal = getPlotArea(plot);
    const matchesSize =
      sizeFilter === 'ALL' ||
      (sizeFilter === 'SMALL' && areaVal <= 1200) ||
      (sizeFilter === 'MEDIUM' && areaVal > 1200 && areaVal <= 1800) ||
      (sizeFilter === 'LARGE' && areaVal > 1800);

    return matchesSearch && matchesStatus && matchesFacing && matchesSize;
  });

  const handleBookVisitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingPlot) return;
    setActionError(null);
    const dt =
      visitForm.scheduled_datetime.length === 16
        ? `${visitForm.scheduled_datetime}:00`
        : visitForm.scheduled_datetime;
    visitMutation.mutate({
      customer_name: visitForm.customer_name.trim(),
      customer_phone: visitForm.customer_phone.trim(),
      customer_email: visitForm.customer_email.trim() || undefined,
      scheduled_datetime: dt,
      pickup_required: visitForm.pickup_required,
      pickup_location: visitForm.pickup_required ? visitForm.pickup_location.trim() : undefined,
      plot_id: bookingPlot.id,
      project_name: bookingPlot.layout_name || 'Property site visit',
    });
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <PageHeader
        title={t('nav.properties')}
        subtitle={isTa ? 'பெருந்துறை மற்றும் ஈரோடு பகுதிகளுக்கான கிடைக்கும் சொத்து விவரங்களைப் பாருங்கள்.' : (language === 'hi' ? 'पेरुंदुरै और इरोड क्षेत्र में उपलब्ध संपत्ति विवरण देखें।' : 'Browse property records available for Perundurai and Erode.')}
        breadcrumbs={[{ label: isTa ? 'முகப்பு' : (language === 'hi' ? 'मुख्य पृष्ठ' : 'Home'), href: '/' }, { label: isTa ? 'மனைகள்' : (language === 'hi' ? 'संपत्तियाँ' : 'Properties') }]}
      />

      {actionSuccess && (
        <Alert variant="success" title={isTa ? 'செயல் முடிந்தது' : (language === 'hi' ? 'कार्य पूर्ण' : 'Action Completed')}>
          {actionSuccess}
        </Alert>
      )}

      {actionError && (
        <Alert variant="error" title={tr('Notice', 'அறிவிப்பு', 'सूचना')}>
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        </Alert>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-emerald-100 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="w-full md:w-96">
            <Input
              placeholder={isTa ? 'மனை எண், திட்டம், சர்வே எண் மூலம் தேடுக...' : (language === 'hi' ? 'प्लॉट नंबर, लेआउट, सर्वे नंबर से खोजें...' : 'Search by plot number, layout, survey no...')}
              leftIcon={<Search className="w-4 h-4" />}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            <div className="flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200 mr-2">
              <button
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                  viewMode === 'grid' ? 'bg-emerald-800 text-white shadow-sm' : 'text-slate-800 hover:text-emerald-800'
                }`}
              >
                {isTa ? 'பட்டியல்' : (language === 'hi' ? 'ग्रिड दृश्य' : 'Grid View')}
              </button>
              <button
                onClick={() => setViewMode('layout')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                  viewMode === 'layout' ? 'bg-emerald-800 text-white shadow-sm' : 'text-slate-800 hover:text-emerald-800'
                }`}
              >
                {isTa ? 'வரைபடம்' : (language === 'hi' ? 'लेआउट मानचित्र' : 'Layout Map')}
              </button>
            </div>

            {[
              { id: 'ALL', label: tr('All Plots', 'அனைத்து மனைகள்', 'सभी प्लॉट') },
              { id: 'AVAILABLE', label: tr('Available', 'கிடைப்பவை', 'उपलब्ध') },
              { id: 'BLOCKED', label: tr('Blocked', 'தற்காலிக நிறுத்தம்', 'ब्लॉक किए गए') },
              { id: 'BOOKED', label: tr('Booked / Sold', 'விற்பனையானவை', 'बुक / बेचे गए') },
            ].map((status) => (
              <button
                key={status.id}
                onClick={() => setStatusFilter(status.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  statusFilter === status.id
                    ? 'bg-emerald-800 text-white border border-emerald-900 shadow-sm'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                }`}
              >
                {status.label}
              </button>
            ))}
            <span className="text-xs text-slate-900 font-black pl-2">
              {filteredPlots.length} {isTa ? 'மனைகள்' : (language === 'hi' ? 'प्लॉट मिले' : 'Plots Found')}
            </span>
          </div>
        </div>

        {/* Facing & Sq.Ft Size Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-slate-500 mr-1">{tr('Facing:', 'திசை:', 'दिशा:')}</span>
            {[
              { id: 'ALL', label: tr('All', 'அனைத்தும்', 'सभी') },
              { id: 'NORTH', label: tr('North', 'வடக்கு', 'उत्तर') },
              { id: 'EAST', label: tr('East', 'கிழக்கு', 'पूर्व') },
              { id: 'CORNER', label: tr('Corner', 'கார்னர்', 'कॉर्नर') },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFacingFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  facingFilter === f.id
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-slate-500 mr-1">{tr('Plot Size:', 'பரப்பளவு:', 'प्लॉट आकार:')}</span>
            {[
              { id: 'ALL', label: tr('Any Size', 'அனைத்தும்', 'सभी आकार') },
              { id: 'SMALL', label: '≤ 1,200 Sq.Ft' },
              { id: 'MEDIUM', label: '1,201 – 1,800 Sq.Ft' },
              { id: 'LARGE', label: '> 1,800 Sq.Ft' },
            ].map((sz) => (
              <button
                key={sz.id}
                onClick={() => setSizeFilter(sz.id)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  sizeFilter === sz.id
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {sz.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Masterplan Map View */}
      {viewMode === 'layout' && (
        <div className="bg-white rounded-3xl border border-navy-200 p-6 sm:p-8 shadow-luxury space-y-6 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-navy-100 pb-4">
            <div>
              <h3 className="font-serif text-xl font-bold text-midnight">
                {tr('Property layout availability', 'சொத்து மனை கிடைப்புநிலை', 'संपत्ति लेआउट उपलब्धता')}
              </h3>
              <p className="text-xs text-navy-500">
                {tr('Property details and approvals are shown per API record.', 'சொத்து விவரங்களும் அனுமதிகளும் ஒவ்வொரு API பதிவின்படி காட்டப்படும்.', 'संपत्ति विवरण और स्वीकृतियाँ API रिकॉर्ड के अनुसार दिखाई जाती हैं।')}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-emerald-500" /> {tr('Available', 'கிடைக்கும்', 'उपलब्ध')}</span>
              <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-amber-500" /> {tr('Blocked', 'நிறுத்தம்', 'ब्लॉक')}</span>
              <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-rose-500" /> {tr('Booked / Sold', 'விற்பனை', 'बिक्री')}</span>
            </div>
          </div>

          {/* Masterplan Map Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 p-6 bg-ivory-50 rounded-2xl border border-navy-100">
            {filteredPlots.map((plot: any) => {
              const st = String(plot.status || 'UNKNOWN').toUpperCase();
              const isAvailable = st === 'AVAILABLE';
              const isBooked = st === 'BOOKED' || st === 'REGISTERED';
              return (
                <div
                  key={plot.id}
                  onClick={() => setSelectedPlot(plot)}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer text-center space-y-2 hover:scale-105 shadow-sm ${
                    isAvailable
                      ? 'bg-emerald-50 border-emerald-400 hover:border-emerald-600'
                      : isBooked
                      ? 'bg-rose-50 border-rose-300 hover:border-rose-500'
                      : 'bg-amber-50 border-amber-400 hover:border-amber-600'
                  }`}
                >
                  <div className="font-mono text-xs font-extrabold text-midnight">
                    {plot.plot_number}
                  </div>
                  <div className="text-[11px] font-bold text-navy-900">
                    {getPlotArea(plot) ? `${getPlotArea(plot).toLocaleString('en-IN')} Sq.Ft` : '—'}
                  </div>
                  <div className="text-[10px] font-semibold text-navy-600">
                    {getPlotFacing(plot) || '—'}
                  </div>
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[9px] font-extrabold ${
                      isAvailable
                        ? 'bg-emerald-200 text-emerald-900'
                        : isBooked
                        ? 'bg-rose-200 text-rose-900'
                        : 'bg-amber-200 text-amber-900'
                    }`}
                  >
                    {plot.status}
                  </span>
                  <div className="text-[10px] text-navy-500 font-mono">
                    {plot.price_per_sqft != null ? `₹${Number(plot.price_per_sqft).toLocaleString('en-IN')}/sqft` : '—'}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-center text-xs text-navy-400">
            {tr('Click on any plot to inspect survey dimensions, DTCP approval numbers, and place an instant reservation hold.', 'எந்த மனையையும் தொட்டு சர்வே அளவுகள், DTCP அனுமதி எண்களைப் பார்த்து உடனடியாக முன்பதிவு செய்யலாம்.', 'किसी भी प्लॉट पर क्लिक करके सर्वे माप, DTCP स्वीकृति संख्या देखें और तुरंत आरक्षण करें।')}
          </p>
        </div>
      )}

      {/* Real Land Plots Grid (Dynamic Backend Data) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredPlots.map((plot: any) => {
          const st = String(plot.status || 'UNKNOWN').toUpperCase();
          const isAvailable = st === 'AVAILABLE';
          const isBooked = st === 'BOOKED' || st === 'REGISTERED';
          const areaSqft = getPlotArea(plot);
          const totalPrice = getPlotPrice(plot);
          return (
          <div
            key={plot.id}
            className="rounded-3xl bg-white border border-navy-200/90 p-6 sm:p-7 shadow-luxury flex flex-col justify-between space-y-6 hover:border-emerald-300 hover:shadow-elevated transition-all"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-md bg-emerald-500/15 text-emerald-800 text-xs font-bold font-mono">
                  {plot.plot_number}
                </span>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    isAvailable
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : isBooked
                      ? 'bg-rose-100 text-rose-800 border border-rose-300'
                      : 'bg-amber-100 text-amber-800 border border-amber-300'
                  }`}
                >
                  {plot.status}
                </span>
              </div>

              <div>
                <h3 className="font-serif text-xl font-bold text-midnight leading-snug">
                  {plot.layout_name}
                </h3>
                <div className="flex items-center gap-1.5 text-xs text-navy-600 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{[plot.village || plot.location, plot.city].filter(Boolean).join(', ') || tr('Location not listed in this record', 'இந்த பதிவில் இடம் குறிப்பிடப்படவில்லை', 'इस रिकॉर्ड में स्थान उपलब्ध नहीं')}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-navy-100">
                <div className="p-2.5 rounded-xl bg-ivory-100">
                  <span className="text-[10px] text-navy-500 block uppercase">{tr('Area', 'பரப்பளவு', 'क्षेत्रफल')}</span>
                  <span className="font-bold text-midnight">{areaSqft ? `${areaSqft.toLocaleString('en-IN')} Sq.Ft` : '—'}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-ivory-100">
                  <span className="text-[10px] text-navy-500 block uppercase">{tr('Facing & Size', 'திசை & அளவு', 'दिशा और माप')}</span>
                  <span className="font-bold text-midnight">{getPlotFacing(plot) || '—'}{plot.plot_dimensions ? ` (${plot.plot_dimensions})` : ''}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-ivory-100">
                  <span className="text-[10px] text-navy-500 block uppercase">{tr('Survey No.', 'சர்வே எண்', 'सर्वे नं.')}</span>
                  <span className="font-mono text-midnight">{plot.survey_number || '—'}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-ivory-100">
                  <span className="text-[10px] text-navy-500 block uppercase">{tr('Road Width', 'சாலை அகலம்', 'सड़क की चौड़ाई')}</span>
                  <span className="font-bold text-midnight">{plot.road_width_ft != null ? `${plot.road_width_ft} Ft` : '—'}</span>
                </div>
              </div>

              {/* Facility Badges */}
              <div className="flex items-center gap-2 text-[11px] text-navy-700">
                {plot.water_facility && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <Droplets className="w-3 h-3 text-emerald-600" /> Water
                  </span>
                )}
                {plot.electricity_facility && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                    <Zap className="w-3 h-3 text-amber-600" /> Power
                  </span>
                )}
                {plot.dtcp_approval_number && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200"><ShieldCheck className="w-3 h-3 text-emerald-600" /> DTCP record</span>}
              </div>

              <div className="pt-2">
                <span className="text-xs text-navy-400 block">{tr('Total Plot Price', 'மனையின் மொத்த விலை', 'प्लॉट की कुल कीमत')}</span>
                <span className="text-2xl font-bold font-mono text-emerald-600">
                  {totalPrice != null ? `₹${totalPrice.toLocaleString('en-IN')}` : tr('Contact office for current price', 'தற்போதைய விலைக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்', 'वर्तमान मूल्य के लिए कार्यालय से संपर्क करें')}
                </span>
                <span className="text-[11px] text-navy-500 block mt-0.5">
                  {plot.price_per_sqft != null ? `₹${Number(plot.price_per_sqft).toLocaleString('en-IN')} / Sq.Ft` : '—'}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-navy-100 flex flex-col gap-2">
              <Button
                variant="gold"
                size="sm"
                className="w-full"
                onClick={() => setSelectedPlot(plot)}
              >
                {tr('View plot details', 'மனை விவரங்களைப் பார்க்கவும்', 'प्लॉट विवरण देखें')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => setBookingPlot(plot)}
              >
                {tr('Request a site visit', 'தளப்பார்வை கோரவும்', 'साइट विज़िट का अनुरोध करें')}
              </Button>
            </div>
          </div>
          );
        })}
      </div>

      {/* Plot Details & Reservation Modal */}
      {selectedPlot && (() => {
        const baseCost = getPlotPrice(selectedPlot);
        return (
        <Modal
          isOpen={!!selectedPlot}
          onClose={() => setSelectedPlot(null)}
          title={`Plot Specifications: ${selectedPlot.plot_number}`}
        >
          <div className="space-y-5 text-xs sm:text-sm">
            <div className="p-4 rounded-2xl bg-midnight text-ivory-50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-emerald-300 font-bold uppercase">{selectedPlot.layout_name}</span>
                <span className="px-2 py-0.5 rounded bg-white/10 text-[11px] font-mono text-emerald-200">
                {getPlotFacing(selectedPlot) || '—'} Facing
                </span>
              </div>
              <h3 className="font-serif text-2xl font-bold">
                {selectedPlot.plot_number} • {getPlotArea(selectedPlot) ? `${getPlotArea(selectedPlot).toLocaleString('en-IN')} Sq.Ft` : '—'}
              </h3>
              <div className="flex items-center justify-between pt-2 border-t border-navy-800 text-xs">
                <span>{tr('Base Plot Cost:', 'அடிப்படை மனை விலை:', 'प्लॉट मूल्य:')}</span>
                <span className="font-mono text-xl font-bold text-emerald-300">
                  {baseCost != null ? `₹${baseCost.toLocaleString('en-IN')}` : tr('Contact office for current price', 'தற்போதைய விலைக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்', 'वर्तमान मूल्य के लिए कार्यालय से संपर्क करें')}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-ivory-100 space-y-0.5">
                <span className="text-navy-500 text-xs">{tr('Survey Number:', 'சர்வே எண்:', 'सर्वे नंबर:')}</span>
                <span className="font-mono font-bold block">{selectedPlot.survey_number || tr('Not listed in this record', 'இந்த பதிவில் குறிப்பிடப்படவில்லை', 'इस रिकॉर्ड में उपलब्ध नहीं')}</span>
              </div>
              <div className="p-3 rounded-xl bg-ivory-100 space-y-0.5">
                <span className="text-navy-500 text-xs">{tr('Rate / Sq.Ft:', 'ச.அடி விலை:', 'दर / वर्ग फुट:')}</span>
                <span className="font-bold font-mono block">
                  {selectedPlot.price_per_sqft != null ? `₹${Number(selectedPlot.price_per_sqft).toLocaleString('en-IN')} / Sq.Ft` : tr('Contact office for current price', 'தற்போதைய விலைக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்', 'वर्तमान मूल्य के लिए कार्यालय से संपर्क करें')}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-ivory-100 space-y-0.5">
                <span className="text-navy-500 text-xs">{tr('DTCP Sanction:', 'DTCP அனுமதி:', 'DTCP स्वीकृति:')}</span>
                <span className="font-bold block">{selectedPlot.dtcp_approval_number || tr('Not listed in this record', 'இந்த பதிவில் குறிப்பிடப்படவில்லை', 'इस रिकॉर्ड में उपलब्ध नहीं')}</span>
              </div>
              <div className="p-3 rounded-xl bg-ivory-100 space-y-0.5">
                <span className="text-navy-500 text-xs">{tr('TNRERA Number:', 'TNRERA எண்:', 'TNRERA संख्या:')}</span>
                <span className="font-bold block">{selectedPlot.tnrera_registration_number || selectedPlot.rera_approval_number || tr('Not listed in this record', 'இந்த பதிவில் குறிப்பிடப்படவில்லை', 'इस रिकॉर्ड में उपलब्ध नहीं')}</span>
              </div>
            </div>

            <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs leading-relaxed text-emerald-950">
              {tr('Stamp duty and registration charges depend on current government schedules and property details. Confirm the applicable amount with the relevant Sub-Registrar before proceeding.', 'முத்திரைத் தீர்வையும் பதிவு கட்டணமும் தற்போதைய அரசு விகிதங்கள் மற்றும் சொத்து விவரங்களின் அடிப்படையில் மாறும். தொடர்வதற்கு முன் சம்பந்தப்பட்ட சார்பதிவாளர் அலுவலகத்தில் உறுதிசெய்யவும்.', 'स्टाम्प शुल्क और पंजीकरण शुल्क वर्तमान सरकारी दरों और संपत्ति विवरण पर निर्भर करते हैं। आगे बढ़ने से पहले संबंधित उप-पंजीयक कार्यालय से पुष्टि करें।')}
            </p>

            {selectedPlot.boundaries && (
              <div className="p-3 rounded-xl bg-navy-50 space-y-1">
                <span className="font-bold text-midnight block">{tr('Site Boundaries:', 'மனை எல்லைகள்:', 'साइट की सीमाएँ:')}</span>
                <p className="text-navy-700 leading-relaxed text-xs">{selectedPlot.boundaries}</p>
              </div>
            )}

            {selectedPlot.nearby_landmarks && (
              <div className="p-3 rounded-xl bg-navy-50 space-y-1">
                <span className="font-bold text-midnight block">{tr('Nearby Infrastructure:', 'அருகிலுள்ள வசதிகள்:', 'आस-पास की सुविधाएँ:')}</span>
                <p className="text-navy-700 leading-relaxed text-xs">{selectedPlot.nearby_landmarks}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-navy-100">
              <Button variant="outline" onClick={() => setSelectedPlot(null)}>
                {tr('Close', 'மூடு', 'बंद करें')}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const p = selectedPlot;
                  setSelectedPlot(null);
                  setBookingPlot(p);
                }}
              >
                <Calendar className="w-3.5 h-3.5 mr-1.5 inline" />
                {tr('Request a site visit', 'தளப்பார்வை கோரவும்', 'साइट विज़िट का अनुरोध करें')}
              </Button>
              {String(selectedPlot.status || '').toUpperCase() === 'AVAILABLE' && (
                <Button
                  variant="gold"
                  isLoading={reserveMutation.isPending}
                  onClick={() => reserveMutation.mutate(selectedPlot.id)}
                >
                  {tr('Block Plot', 'மனையை முன்பதிவு செய்', 'प्लॉट ब्लॉक करें')}
                </Button>
              )}
            </div>
          </div>
        </Modal>
        );
      })()}

      {/* Book Site Visit Modal */}
      {bookingPlot && (
        <Modal
          isOpen={!!bookingPlot}
          onClose={() => setBookingPlot(null)}
          title={`${tr('Request a site visit', 'தளப்பார்வை கோரவும்', 'साइट विज़िट का अनुरोध करें')}: ${bookingPlot.layout_name || ''}`}
        >
          <form onSubmit={handleBookVisitSubmit} className="space-y-4 text-xs sm:text-sm">
            <p className="text-navy-600 text-xs">
              We arrange direct pickup and on-site walkthroughs with total station survey pegs for Plot {bookingPlot.plot_number}.
            </p>

            <Input
              label="Your Full Name"
              placeholder="e.g. S. Murugesan"
              value={visitForm.customer_name}
              onChange={(e) => setVisitForm({ ...visitForm, customer_name: e.target.value })}
              required
            />
            <Input
              label="Mobile Number"
              placeholder="e.g. 97916 66137"
              value={visitForm.customer_phone}
              onChange={(e) => setVisitForm({ ...visitForm, customer_phone: e.target.value })}
              required
            />
            <Input
              label="Email Address (Optional)"
              type="email"
              value={visitForm.customer_email}
              onChange={(e) => setVisitForm({ ...visitForm, customer_email: e.target.value })}
            />
            <Input
              label="Preferred Visit Date & Time"
              type="datetime-local"
              value={visitForm.scheduled_datetime}
              onChange={(e) => setVisitForm({ ...visitForm, scheduled_datetime: e.target.value })}
              required
            />

            <div className="p-3 rounded-xl bg-ivory-100 space-y-2 border border-navy-100">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visitForm.pickup_required}
                  onChange={(e) => setVisitForm({ ...visitForm, pickup_required: e.target.checked })}
                  className="rounded text-emerald-600"
                />
                <span className="font-bold text-midnight">{tr('Request vehicle pickup', 'வாகன வசதி கோரவும்', 'वाहन पिकअप का अनुरोध करें')}</span>
              </label>
              {visitForm.pickup_required && (
                <Input
                  label="Pickup Location / Landmark"
                  placeholder="e.g. Perundurai Bus Stand / Erode Junction"
                  value={visitForm.pickup_location}
                  onChange={(e) => setVisitForm({ ...visitForm, pickup_location: e.target.value })}
                  required
                />
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3">
              <Button type="button" variant="outline" onClick={() => setBookingPlot(null)}>
                {tr('Cancel', 'ரத்து செய்', 'रद्द करें')}
              </Button>
              <Button type="submit" variant="gold" isLoading={visitMutation.isPending}>
                {tr('Confirm Site Visit', 'தளப்பார்வையை உறுதி செய்', 'साइट विज़िट की पुष्टि करें')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
