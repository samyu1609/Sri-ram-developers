import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  MapPin, Phone, Mail, Clock, Send, CheckCircle2, Calendar
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Modal } from '@/components/ui/Modal';
import { enquiryApi, siteVisitsApi } from '@/services/api';
import { useLanguage } from '@/context/LanguageContext';
import { useToast } from '@/context/ToastContext';

export const ContactPage: React.FC = () => {
  const { t, language } = useLanguage();
  const toast = useToast();
  const isTa = language === 'ta';
  const tr = (en: string, ta: string, hi: string) => (language === 'ta' ? ta : language === 'hi' ? hi : en);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    prospect_name: '',
    prospect_phone: '',
    prospect_email: '',
    interested_project: 'General Inquiry / Site Consultation',
    preferred_budget: 0,
    notes: '',
  });

  // Physical Site Visit modal state
  const [showVisitModal, setShowVisitModal] = useState(false);
  const [visitError, setVisitError] = useState<string | null>(null);
  const defaultDateTime = `${new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0]}T10:30`;
  const [visitForm, setVisitForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    project_name: '',
    scheduled_datetime: defaultDateTime,
    pickup_required: false,
    pickup_location: 'Perundurai Bus Stand / Erode Junction',
  });

  const mutation = useMutation({
    mutationFn: enquiryApi.submitEnquiry,
    onSuccess: () => {
      setErrorMsg(null);
      setSuccess(true);
      toast.success(
        tr('Inquiry Submitted', 'விசாரணை பதிவு செய்யப்பட்டது', 'पूछताछ सफलतापूर्वक दर्ज हुई'),
        tr(
          'Your enquiry has been received. The office will contact you using the details provided.',
          'உங்கள் விசாரணை பெறப்பட்டது. வழங்கிய விவரங்கள் மூலம் அலுவலகம் உங்களைத் தொடர்புகொள்ளும்.',
          'आपकी पूछताछ प्राप्त हुई। दिए गए विवरण के माध्यम से कार्यालय आपसे संपर्क करेगा।'
        )
      );
      setForm({
        prospect_name: '',
        prospect_phone: '',
        prospect_email: '',
        interested_project: 'General Inquiry / Site Consultation',
        preferred_budget: 0,
        notes: '',
      });
    },
    onError: (err: any) => {
      const msg =
        err?.message ||
        tr(
          'Unable to submit inquiry. Please verify your 10-digit Indian mobile number.',
          'விசாரணையை அனுப்ப முடியவில்லை. 10 இலக்க கைபேசி எண்ணைச் சரிபார்க்கவும்.',
          'पूछताछ भेजने में त्रुटि। कृपया मान्य 10-अंकीय मोबाइल नंबर जांचें।'
        );
      setErrorMsg(msg);
      toast.error(tr('Submission Failed', 'பதிவு தோல்வி', 'अनुरोध विफल'), msg);
    },
  });

  const visitMutation = useMutation({
    mutationFn: siteVisitsApi.bookSiteVisit,
    onSuccess: () => {
      setVisitError(null);
      setShowVisitModal(false);
      toast.success(
        tr('Site Visit Booked', 'தளப்பார்வை உறுதியானது', 'साइट विज़िट बुक हो गई'),
        tr(
          'Your site visit request has been received. The office will contact you to confirm the details.',
          'உங்கள் தளப்பார்வை கோரிக்கை பெறப்பட்டது. விவரங்களை உறுதிசெய்ய அலுவலகம் உங்களைத் தொடர்புகொள்ளும்.',
          'आपका साइट विज़िट अनुरोध प्राप्त हुआ। विवरण की पुष्टि के लिए कार्यालय आपसे संपर्क करेगा।'
        )
      );
      setVisitForm({
        customer_name: '',
        customer_phone: '',
        customer_email: '',
        project_name: '',
        scheduled_datetime: defaultDateTime,
        pickup_required: false,
        pickup_location: 'Perundurai Bus Stand / Erode Junction',
      });
    },
    onError: (err: any) => {
      const msg =
        err?.message ||
        tr(
          'Could not schedule site visit. Please check your phone number and preferred time.',
          'தளப்பார்வை பதிவில் பிழை. கைபேசி எண் மற்றும் நேரத்தைச் சரிபார்க்கவும்.',
          'साइट विज़िट बुक नहीं हो सकी। कृपया फोन नंबर और समय जांचें।'
        );
      setVisitError(msg);
      toast.error(tr('Booking Failed', 'முன்பதிவு தோல்வி', 'बुकिंग विफल'), msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    mutation.mutate({
      ...form,
      prospect_name: form.prospect_name.trim(),
      prospect_phone: form.prospect_phone.trim(),
      prospect_email: form.prospect_email.trim() || undefined,
    });
  };

  const handleBookVisit = (e: React.FormEvent) => {
    e.preventDefault();
    setVisitError(null);
    const dt =
      visitForm.scheduled_datetime.length === 16
        ? `${visitForm.scheduled_datetime}:00`
        : visitForm.scheduled_datetime;
    visitMutation.mutate({
      customer_name: visitForm.customer_name.trim(),
      customer_phone: visitForm.customer_phone.trim(),
      customer_email: visitForm.customer_email.trim() || undefined,
      project_name: visitForm.project_name,
      scheduled_datetime: dt,
      pickup_required: visitForm.pickup_required,
      pickup_location: visitForm.pickup_required ? visitForm.pickup_location.trim() : undefined,
    });
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10 sm:space-y-12">
      <PageHeader
        title={t('nav.contact')}
        subtitle={isTa ? 'பெருந்துறையில் உள்ள ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ் தலைமை அலுவலகத்தை நேரடியாகத் தொடர்பு கொள்ளுங்கள்.' : (language === 'hi' ? 'पेरुंदुरै में हमारे पंजीकृत कॉर्पोरेट मुख्यालय में श्री राम सिटी होम डेवलपर्स से जुड़ें।' : 'Connect with Sri Ram City Home Developers at our registered corporate headquarters in Perundurai.')}
        breadcrumbs={[{ label: isTa ? 'முகப்பு' : (language === 'hi' ? 'मुख्य पृष्ठ' : 'Home'), href: '/' }, { label: isTa ? 'தொடர்புக்கு' : (language === 'hi' ? 'संपर्क' : 'Contact') }]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
        {/* Contact Info Card */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#064e3b] to-[#022c22] rounded-3xl p-6 sm:p-8 text-white space-y-8 border border-emerald-500/30 shadow-lg">
          <div className="space-y-2">
            <span className="text-xs font-black text-emerald-300 uppercase tracking-widest block">
              {isTa ? 'தலைமைப் பதிவு அலுவலகம்' : (language === 'hi' ? 'पंजीकृत कार्यालय' : 'Registered Office')}
            </span>
            <h3 className="font-serif text-2xl font-black text-white">
              {isTa ? 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ்' : (language === 'hi' ? 'श्री राम सिटी होम डेवलपर्स' : 'Sri Ram City Home Developers')}
            </h3>
            <p className="text-xs text-emerald-200/90 font-medium">
              {isTa ? 'நிறுவன அரசுப்  • பெருந்துறை வட்டம்' : (language === 'hi' ? ' • पेरुंदुरै तालुक' : 'Perundurai Taluk')}
            </p>
          </div>

          <div className="space-y-6 text-xs sm:text-sm">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 border border-emerald-400/40">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <strong className="block text-white font-serif text-sm font-bold">
                  {isTa ? 'தலைமை அலுவலக முகவரி' : (language === 'hi' ? 'मुख्यालय का पता' : 'Headquarters Address')}
                </strong>
                <p className="text-emerald-100/90 leading-relaxed font-medium">
                  {isTa ? 'குமரன் பில்டிங், சின்ன மடத்துப்பாளையம், பெருந்துறை - 638 052, ஈரோடு மாவட்டம்.' : (language === 'hi' ? 'कुमारन बिल्डिंग, चिन्ना मदथुपालयम, पेरुंदुरै - 638 052, इरोड जिला, तमिलनाडु' : 'Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052, Erode District, Tamil Nadu')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 border border-emerald-400/40">
                <Phone className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <strong className="block text-white font-serif text-sm font-bold">
                  {isTa ? 'தொலைபேசி & அலைபேசி' : (language === 'hi' ? 'टेलीफ़ोन और मोबाइल' : 'Telephone & Mobile')}
                </strong>
                <p className="text-white font-mono font-black text-base">+91 97916 66137</p>
                <p className="text-emerald-300 text-xs font-semibold">{isTa ? 'நேரடி வாடிக்கையாளர் மையம்' : (language === 'hi' ? 'सीधी बिक्री और ग्राहक डेस्क' : 'Direct Sales & Customer Desk')}</p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 border border-emerald-400/40">
                <Mail className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <strong className="block text-white font-serif text-sm font-bold">
                  {isTa ? 'மின்னஞ்சல் & இணையதளம்' : (language === 'hi' ? 'इलेक्ट्रॉनिक मेल' : 'Electronic Mail')}
                </strong>
                <a href="https://sriramcityhomedevelper.com" target="_blank" rel="noreferrer" className="text-emerald-100 font-semibold hover:underline">sriramcityhomedevelper.com</a>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 border border-emerald-400/40">
                <Clock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <strong className="block text-white font-serif text-sm font-bold">
                  {isTa ? 'அலுவலக வேலை நேரம்' : (language === 'hi' ? 'कार्यालय और साइट विज़िट समय' : 'Office & Site Visit Hours')}
                </strong>
                <p className="text-emerald-100 font-medium">{isTa ? 'திங்கள் – சனி: காலை 9:00 – மாலை 7:00' : (language === 'hi' ? 'सोमवार – शनिवार: सुबह 9:00 – शाम 7:00' : 'Monday – Saturday: 9:00 AM – 7:00 PM')}</p>
                <p className="text-emerald-200 text-xs font-medium">{isTa ? 'ஞாயிறு: காலை 9:30 – மாலை 5:00 (முன்பதிவு)' : (language === 'hi' ? 'रविवार: सुबह 9:30 – शाम 5:00 (अपॉइंटमेंट पर)' : 'Sunday: 9:30 AM – 5:00 PM (By Appointment)')}</p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-emerald-600/50">
            <button
              type="button"
              onClick={() => {
                setVisitError(null);
                setShowVisitModal(true);
              }}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-400 text-slate-950 font-black text-xs sm:text-sm shadow-md hover:scale-105 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Calendar className="w-4 h-4" />
              <span>
                {isTa ? 'இலவச தளப்பார்வை பதிவு செய்க' : (language === 'hi' ? 'प्रत्यक्ष साइट विज़िट तय करें' : 'Schedule a Physical Site Visit')}
              </span>
            </button>
          </div>
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-10 border border-emerald-100 shadow-sm space-y-6">
          <div className="space-y-1">
            <h3 className="font-serif text-2xl font-black text-slate-950">
              {isTa ? 'அலுவலக விசாரணைப் படிவம்' : (language === 'hi' ? 'आधिकारिक पूछताछ भेजें' : 'Submit an Official Inquiry')}
            </h3>
            <p className="text-xs sm:text-sm text-slate-800 font-semibold">
              {isTa ? 'உங்கள் விபரங்களை உள்ளிடுங்கள், எங்கள் மேலாளர் உடனடியாக உங்களைத் தொடர்புகொள்வார்.' : (language === 'hi' ? 'तुरंत कार्रवाई के लिए सीधे हमारे स्टाफ CRM सिस्टम में दर्ज होता है।' : 'Directly logged into our staff CRM system for immediate dispatch.')}
            </p>
          </div>

          {success && (
            <Alert variant="success" title={tr('Inquiry Transmitted Successfully!', 'விசாரணை வெற்றிகரமாக அனுப்பப்பட்டது!', 'पूछताछ सफलतापूर्वक भेजी गई!')}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                <span>
                  {tr('Thank you for contacting Sri Ram City Home Developers. The office will follow up using the details you provided.', 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸை தொடர்பு கொண்டதற்கு நன்றி. நீங்கள் வழங்கிய விவரங்கள் மூலம் அலுவலகம் தொடர்ந்து தொடர்புகொள்ளும்.', 'श्री राम सिटी होम डेवलपर्स से संपर्क करने के लिए धन्यवाद। कार्यालय आपके दिए गए विवरण से संपर्क करेगा।')}
                </span>
              </div>
            </Alert>
          )}

          {errorMsg && (
            <Alert variant="error" title={tr('Could Not Submit Inquiry', 'விசாரணை அனுப்ப இயலவில்லை', 'पूछताछ दर्ज नहीं हो सकी')}>
              {errorMsg}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={tr('Full Name', 'முழு பெயர்', 'पूरा नाम')}
                placeholder={tr('Enter your name', 'உங்கள் பெயரை உள்ளிடுக', 'अपना नाम दर्ज करें')}
                value={form.prospect_name}
                onChange={(e) => setForm({ ...form, prospect_name: e.target.value })}
                required
              />
              <Input
                label={tr('Mobile Number', 'கைபேசி எண்', 'मोबाइल नंबर')}
                placeholder={tr('10-digit number', '10 இலக்க எண்', '10 अंकों का नंबर')}
                value={form.prospect_phone}
                onChange={(e) => setForm({ ...form, prospect_phone: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={tr('Email Address (Optional)', 'மின்னஞ்சல் முகவரி (விருப்பத்திற்குரியது)', 'ईमेल पता (वैकल्पिक)')}
                type="email"
                placeholder="name@example.com"
                value={form.prospect_email}
                onChange={(e) => setForm({ ...form, prospect_email: e.target.value })}
              />
              <Input
                label={tr('Interested Venture', 'ஆர்வமுள்ள திட்டம்', 'रुचि का उद्यम')}
                value={form.interested_project}
                onChange={(e) => setForm({ ...form, interested_project: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-navy-800">
                {tr('Message / Specific Plot Requirements', 'செய்தி / மனை தேவைகள்', 'संदेश / प्लॉट संबंधी आवश्यकताएँ')}
              </label>
              <textarea
                rows={4}
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 text-xs sm:text-sm text-midnight placeholder:text-navy-400"
                placeholder={tr('Mention desired square footage, budget, or preferred highway location...', 'தேவையான பரப்பளவு, பட்ஜெட் அல்லது விரும்பும் நெடுஞ்சாலைப் பகுதியைக் குறிப்பிடுங்கள்...', 'वांछित क्षेत्रफल, बजट या पसंदीदा राजमार्ग स्थान बताएँ...')}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <Button
              type="submit"
              variant="gold"
              size="lg"
              className="w-full"
              isLoading={mutation.isPending}
              rightIcon={<Send className="w-4 h-4" />}
            >
              {tr('Send Inquiry to Perundurai Office', 'பெருந்துறை அலுவலகத்திற்கு விசாரணை அனுப்புக', 'पेरुंदुरै कार्यालय को पूछताछ भेजें')}
            </Button>
          </form>
        </div>
      </div>

      {/* Physical Site Visit Modal */}
      {showVisitModal && (
        <Modal
          isOpen={showVisitModal}
          onClose={() => setShowVisitModal(false)}
          title={tr('Request a site visit', 'தளப்பார்வை கோரவும்', 'साइट विज़िट का अनुरोध करें')}
        >
          <form onSubmit={handleBookVisit} className="space-y-4 text-xs sm:text-sm">
            {visitError && (
              <Alert variant="error" title={tr('Scheduling Error', 'பதிவு பிழை', 'बुकिंग त्रुटि')}>
                {visitError}
              </Alert>
            )}

            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 font-medium">
              {tr(
                'You may request pickup for a site visit. The office will confirm availability.',
                'தளப்பார்வைக்கு வாகன வசதி கோரலாம். கிடைப்பதை அலுவலகம் உறுதிசெய்யும்.',
                'साइट विज़िट के लिए वाहन पिकअप का अनुरोध कर सकते हैं। उपलब्धता की पुष्टि कार्यालय करेगा।'
              )}
            </div>

            <Input
              label={tr('Full Name', 'முழு பெயர்', 'पूरा नाम')}
              placeholder="e.g. S. Murugesan"
              value={visitForm.customer_name}
              onChange={(e) => setVisitForm({ ...visitForm, customer_name: e.target.value })}
              required
            />

            <Input
              label={tr('10-Digit Mobile Number', 'கைபேசி எண்', '10-अंकीय मोबाइल नंबर')}
              placeholder="e.g. 97916 66137"
              value={visitForm.customer_phone}
              onChange={(e) => setVisitForm({ ...visitForm, customer_phone: e.target.value })}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label={tr('Email (Optional)', 'மின்னஞ்சல்', 'ईमेल (वैकल्पिक)')}
                type="email"
                placeholder="name@example.com"
                value={visitForm.customer_email}
                onChange={(e) => setVisitForm({ ...visitForm, customer_email: e.target.value })}
              />
              <Input
                label={tr('Layout / Enclave', 'மனைப்பிரிவு', 'लेआउट प्रोजेक्ट')}
                value={visitForm.project_name}
                onChange={(e) => setVisitForm({ ...visitForm, project_name: e.target.value })}
                required
              />
            </div>

            <Input
              label={tr('Preferred Date & Time', 'பார்வை நாள் & நேரம்', 'पसंदीदा दिनांक और समय')}
              type="datetime-local"
              value={visitForm.scheduled_datetime}
              onChange={(e) => setVisitForm({ ...visitForm, scheduled_datetime: e.target.value })}
              required
            />

            <div className="p-3 rounded-xl bg-ivory-100 space-y-2 border border-navy-100">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-midnight">
                <input
                  type="checkbox"
                  checked={visitForm.pickup_required}
                  onChange={(e) => setVisitForm({ ...visitForm, pickup_required: e.target.checked })}
                  className="rounded text-emerald-600"
                />
                <span>
                  {tr('Request vehicle pickup', 'வாகன வசதி கோரவும்', 'वाहन पिकअप का अनुरोध करें')}
                </span>
              </label>
              {visitForm.pickup_required && (
                <Input
                  label={tr('Pickup Landmark', 'பிக்கப் இடம்', 'पिकअप स्थान')}
                  placeholder="Perundurai Bus Stand / Erode Junction"
                  value={visitForm.pickup_location}
                  onChange={(e) => setVisitForm({ ...visitForm, pickup_location: e.target.value })}
                  required
                />
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setShowVisitModal(false)}>
                {tr('Cancel', 'ரத்து', 'रद्द करें')}
              </Button>
              <Button type="submit" variant="gold" isLoading={visitMutation.isPending}>
                {tr('Confirm Site Visit', 'தளப்பார்வை உறுதிசெய்', 'साइट विज़िट की पुष्टि करें')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
