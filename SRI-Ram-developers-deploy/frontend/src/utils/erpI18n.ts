import { useLanguage } from '@/context/LanguageContext';
import { ERP_DOC_TYPE_HI, ERP_HI, ERP_METHOD_HI, ERP_STAGE_HI, ERP_STATUS_HI } from '@/utils/erpHindi';

export const STATUS_LABELS: Record<string, { en: string; ta: string }> = {
  // Lead temperatures
  HOT: { en: 'Hot', ta: 'அவசர தேவை (Hot)' },
  WARM: { en: 'Warm', ta: 'ஆர்வம் (Warm)' },
  COLD: { en: 'Cold', ta: 'பின்னர் (Cold)' },
  // Enquiries
  NEW: { en: 'New', ta: 'புதியது' },
  CONTACTED: { en: 'Contacted', ta: 'பேசப்பட்டது' },
  SITE_VISIT_SCHEDULED: { en: 'Visit Scheduled', ta: 'தளப்பார்வை உறுதி' },
  CONVERTED: { en: 'Converted', ta: 'முன்பதிவானது' },
  CLOSED: { en: 'Closed', ta: 'முடிந்தது' },
  // Site Visits
  SCHEDULED: { en: 'Scheduled', ta: 'திட்டமிட்டது' },
  CONFIRMED: { en: 'Confirmed', ta: 'உறுதியானது' },
  COMPLETED: { en: 'Completed', ta: 'முடிந்தது' },
  CANCELLED: { en: 'Cancelled', ta: 'ரத்து' },
  NO_SHOW: { en: 'No Show', ta: 'வரவில்லை' },
  // Plot & Booking Statuses
  AVAILABLE: { en: 'Available', ta: 'கிடைக்கிறது' },
  BLOCKED: { en: 'Blocked', ta: 'தற்காலிக முன்பதிவு' },
  BOOKED: { en: 'Booked', ta: 'முன்பதிவு செய்தது' },
  AGREEMENT_SIGNED: { en: 'Agreement Signed', ta: 'ஒப்பந்தம் கையெழுத்து' },
  REGISTERED: { en: 'Registered', ta: 'பத்திரப் பதிவு' },
  // Verification & Payments
  PENDING: { en: 'Pending', ta: 'நிலுவையில்' },
  UNDER_REVIEW: { en: 'Under Review', ta: 'ஆய்வில்' },
  VERIFIED: { en: 'Verified', ta: 'சரிபார்க்கப்பட்டது' },
  KYC_VERIFIED: { en: 'KYC Verified', ta: 'KYC சரிபார்க்கப்பட்டது' },
  ACTIVE: { en: 'Active', ta: 'செயலில் உள்ளது' },
  REJECTED: { en: 'Rejected', ta: 'நிராகரிக்கப்பட்டது' },
  REFUNDED: { en: 'Refunded', ta: 'திருப்பியளிக்கப்பட்டது' },
  PARTIALLY_PAID: { en: 'Partially Paid', ta: 'பகுதி செலுத்தியது' },
  PAID: { en: 'Paid', ta: 'செலுத்தப்பட்டது' },
  CALCULATED: { en: 'Calculated', ta: 'கணக்கிடப்பட்டது' },
  APPROVED: { en: 'Approved', ta: 'அங்கீகரிக்கப்பட்டது' },
  REVERSED: { en: 'Reversed', ta: 'திரும்பப் பெற்றது' },
  SUSPENDED: { en: 'Suspended', ta: 'இடைநீக்கம்' },
  // Managed Estate Add-ons & Soil Lab Statuses
  PLANNED: { en: 'Planned', ta: 'திட்டமிட்டது' },
  SOIL_PREP: { en: 'Soil Preparation', ta: 'மண் தயாரிப்பு' },
  INSPECTION: { en: 'Inspection', ta: 'ஆய்வு' },
  ON_HOLD: { en: 'On Hold', ta: 'நிறுத்திவைப்பு' },
  SAMPLE_COLLECTED: { en: 'Sample Collected', ta: 'மண் மாதிரி சேகரிப்பு' },
  TESTING: { en: 'Lab Testing', ta: 'ஆய்வக சோதனை' },
  REPORT_GENERATED: { en: 'Report Ready', ta: 'அறிக்கை தயார்' },
  OPTIMAL: { en: 'Optimal Soil', ta: 'சிறந்த மண் வளம்' },
  GOOD: { en: 'Good Soil', ta: 'நல்ல மண் வளம்' },
  NEEDS_AMENDMENT: { en: 'Needs Amendment', ta: 'மண் சரிசெய்ய வேண்டும்' },
  FARMHOUSE_CONSTRUCTION: { en: 'Farmhouse Construction', ta: 'பண்ணை வீடு கட்டுமானம்' },
  FRUIT_AGRO_PLANTATION: { en: 'Fruit / Agro Plantation', ta: 'பழம் / வேளாண் தோட்டம்' },
  DRIP_IRRIGATION: { en: 'Drip Irrigation Setup', ta: 'சொட்டு நீர் பாசனம்' },
  SOLAR_SETUP: { en: 'Solar Power Setup', ta: 'சோலார் மின் வசதி' },
};

export const STAGE_LABELS: Record<string, { en: string; ta: string }> = {
  TOKEN_ADVANCE: { en: 'Token Advance (10%)', ta: 'முன்பணம் - டோக்கன் (10%)' },
  SALE_AGREEMENT_30: { en: 'Sale Agreement (30%)', ta: 'விற்பனை ஒப்பந்தம் (30%)' },
  DEVELOPMENT_REGISTRATION_70: {
    en: 'Registration / Balance (70%)',
    ta: 'பத்திரப் பதிவு / மீதி (70%)',
  },
  COMPLETED: { en: 'Completed / Handover', ta: 'நிறைவு / ஒப்படைப்பு' },
};

export const METHOD_LABELS: Record<string, { en: string; ta: string }> = {
  CASH: { en: 'Cash', ta: 'ரொக்கம் (Cash)' },
  UPI: { en: 'UPI', ta: 'UPI பணப்பரிமாற்றம்' },
  NEFT: { en: 'NEFT', ta: 'NEFT வங்கி' },
  RTGS: { en: 'RTGS', ta: 'RTGS வங்கி' },
  IMPS: { en: 'IMPS', ta: 'IMPS வங்கி' },
  CHEQUE: { en: 'Cheque', ta: 'காசோலை' },
  DD: { en: 'DD', ta: 'வரைவோலை (DD)' },
  CARD: { en: 'Card', ta: 'அட்டை (Card)' },
  NET_BANKING: { en: 'Net Banking', ta: 'நெட் பேங்கிங்' },
};

export const DOC_TYPE_LABELS: Record<string, { en: string; ta: string }> = {
  KYC_AADHAAR: { en: 'Buyer Aadhaar KYC', ta: 'வாங்குநர் ஆதார் KYC' },
  KYC_PAN: { en: 'Buyer PAN Card', ta: 'வாங்குநர் பான் கார்டு' },
  KYC_ADDRESS: { en: 'Address Proof', ta: 'முகவரிச் சான்று' },
  SALE_AGREEMENT: { en: 'Sale Agreement', ta: 'விற்பனை ஒப்பந்தம்' },
  PATTA: { en: 'Computerized Patta', ta: 'கணினி பட்டா' },
  EC_RECORD: { en: 'Encumbrance Certificate (EC)', ta: 'வில்லங்கச் சான்று (EC)' },
  DTCP: { en: 'DTCP Approval Copy', ta: 'DTCP அங்கீகார நகல்' },
  RERA: { en: 'TNRERA Certificate', ta: 'TNRERA சான்றிதழ்' },
  SALE_DEED: { en: 'Registered Sale Deed', ta: 'பதிவு செய்த கிரயப் பத்திரம்' },
  CHITTA: { en: 'Chitta Extract', ta: 'சிட்டா நகல்' },
  FMB_SKETCH: { en: 'FMB Sketch', ta: 'FMB நில அளவை வரைபடம்' },
  HANDOVER_CERT: { en: 'Handover Certificate', ta: 'ஒப்படைப்புச் சான்று' },
};

export const useErpLang = () => {
  const { language, setLanguage } = useLanguage();
  const isTa = language === 'ta';
  const isHi = language === 'hi';

  /** L(en, ta, hi?) — Hindi falls back to the ERP_HI dictionary, then to English. */
  const L = (en: string, ta: string, hi?: string) => {
    if (isTa) return ta;
    if (isHi) return hi ?? ERP_HI[en] ?? en;
    return en;
  };

  const pick = (
    table: Record<string, { en: string; ta: string }>,
    hiTable: Record<string, string>,
    code?: string | null,
  ) => {
    const key = String(code || '').toUpperCase();
    const match = table[key];
    if (!match) return String(code || '-');
    if (isTa) return match.ta;
    if (isHi) return hiTable[key] ?? match.en;
    return match.en;
  };

  const statusLabel = (code?: string | null) => pick(STATUS_LABELS, ERP_STATUS_HI, code);
  const stageLabel = (code?: string | null) => pick(STAGE_LABELS, ERP_STAGE_HI, code);
  const methodLabel = (code?: string | null) => pick(METHOD_LABELS, ERP_METHOD_HI, code);
  const docTypeLabel = (code?: string | null) => pick(DOC_TYPE_LABELS, ERP_DOC_TYPE_HI, code);

  return {
    language,
    isTa,
    isHi,
    setLanguage,
    L,
    statusLabel,
    stageLabel,
    methodLabel,
    docTypeLabel,
  };
};

// Transparent [TEMP:HOT|WARM|COLD] helper persisted inside Enquiry.notes
const TEMP_REGEX = /^\[TEMP:(HOT|WARM|COLD)\]\s*/i;

export const extractLeadTemp = (notes?: string | null): {
  temp: 'HOT' | 'WARM' | 'COLD';
  cleanNotes: string;
} => {
  const raw = String(notes || '');
  const match = raw.match(TEMP_REGEX);
  const temp = (match?.[1]?.toUpperCase() as 'HOT' | 'WARM' | 'COLD') || 'WARM';
  const cleanNotes = raw.replace(TEMP_REGEX, '').trim();
  return { temp, cleanNotes };
};

export const formatNotesWithTemp = (temp: 'HOT' | 'WARM' | 'COLD', cleanNotes: string): string => {
  const stripped = cleanNotes.replace(TEMP_REGEX, '').trim();
  return stripped ? `[TEMP:${temp}] ${stripped}` : `[TEMP:${temp}]`;
};
