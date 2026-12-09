import type { Language } from '@/context/LanguageContext';

type Tri = { en: string; ta: string; hi: string };

/** Human-readable, translated labels for the camel-case column keys returned by reportService. */
export const REPORT_COLUMN_LABELS: Record<string, Tri> = {
  AgencyName: { en: 'Agency Name', ta: 'நிறுவனப் பெயர்', hi: 'एजेंसी का नाम' },
  AllocatedPlot: { en: 'Allocated Plot', ta: 'ஒதுக்கிய மனை', hi: 'आवंटित प्लॉट' },
  Allottee: { en: 'Allottee', ta: 'ஒதுக்கீடு பெற்றவர்', hi: 'आवंटी' },
  AmountPaid: { en: 'Amount Paid (₹)', ta: 'செலுத்திய தொகை (₹)', hi: 'भुगतान राशि (₹)' },
  AreaSqFt: { en: 'Area (Sq.Ft)', ta: 'பரப்பளவு (சதுர அடி)', hi: 'क्षेत्रफल (वर्ग फुट)' },
  AssignedAgentOrSponsor: { en: 'Agent / Sponsor', ta: 'முகவர் / பரிந்துரையாளர்', hi: 'एजेंट / स्पॉन्सर' },
  BookingNo: { en: 'Booking No.', ta: 'முன்பதிவு எண்', hi: 'बुकिंग नं.' },
  BookingPendingBalance: { en: 'Pending Balance (₹)', ta: 'நிலுவைத் தொகை (₹)', hi: 'बकाया शेष (₹)' },
  BookingRef: { en: 'Booking Ref', ta: 'முன்பதிவு குறிப்பு', hi: 'बुकिंग संदर्भ' },
  BuyerCode: { en: 'Buyer Code', ta: 'வாங்குநர் குறியீடு', hi: 'खरीदार कोड' },
  Category: { en: 'Category', ta: 'வகை', hi: 'श्रेणी' },
  Code: { en: 'Code', ta: 'குறியீடு', hi: 'कोड' },
  CompletionOrGrade: { en: 'Completion / Grade', ta: 'நிறைவு / தரம்', hi: 'पूर्णता / ग्रेड' },
  Customer: { en: 'Customer', ta: 'வாடிக்கையாளர்', hi: 'ग्राहक' },
  Date: { en: 'Date', ta: 'தேதி', hi: 'तारीख' },
  EstimatedValue: { en: 'Estimated Value (₹)', ta: 'மதிப்பீட்டுத் தொகை (₹)', hi: 'अनुमानित मूल्य (₹)' },
  Facing: { en: 'Facing', ta: 'திசை', hi: 'मुख' },
  FullName: { en: 'Full Name', ta: 'முழுப் பெயர்', hi: 'पूरा नाम' },
  GrossBrokerage: { en: 'Gross Brokerage (₹)', ta: 'மொத்த தரகு (₹)', hi: 'सकल ब्रोकरेज (₹)' },
  JoinedDate: { en: 'Joined On', ta: 'சேர்ந்த தேதி', hi: 'जुड़ने की तारीख' },
  KYCStatus: { en: 'KYC Status', ta: 'KYC நிலை', hi: 'KYC स्थिति' },
  LayoutName: { en: 'Layout', ta: 'லேஅவுட்', hi: 'लेआउट' },
  Method: { en: 'Payment Mode', ta: 'செலுத்தும் முறை', hi: 'भुगतान का तरीका' },
  NetPayable: { en: 'Net Payable (₹)', ta: 'செலுத்த வேண்டிய நிகரத் தொகை (₹)', hi: 'देय शुद्ध राशि (₹)' },
  PackageOrMetric: { en: 'Package / Metric', ta: 'தொகுப்பு / அளவீடு', hi: 'पैकेज / मानक' },
  PartnerCode: { en: 'Partner Code', ta: 'பார்ட்னர் குறியீடு', hi: 'पार्टनर कोड' },
  PayoutRef: { en: 'Payout Ref', ta: 'பணம் வழங்கல் குறிப்பு', hi: 'भुगतान संदर्भ' },
  Phone: { en: 'Phone', ta: 'தொலைபேசி', hi: 'फ़ोन' },
  PlotNumber: { en: 'Plot No.', ta: 'மனை எண்', hi: 'प्लॉट नं.' },
  PlotOrSite: { en: 'Plot / Site', ta: 'மனை / இடம்', hi: 'प्लॉट / साइट' },
  ProfileStatus: { en: 'Profile Status', ta: 'விவர நிலை', hi: 'प्रोफ़ाइल स्थिति' },
  RatePerSqFt: { en: 'Rate / Sq.Ft (₹)', ta: 'விலை / சதுர அடி (₹)', hi: 'दर / वर्ग फुट (₹)' },
  RatePercent: { en: 'Rate (%)', ta: 'விகிதம் (%)', hi: 'दर (%)' },
  ReceiptNo: { en: 'Receipt No.', ta: 'ரசீது எண்', hi: 'रसीद नं.' },
  RecordType: { en: 'Record Type', ta: 'பதிவு வகை', hi: 'रिकॉर्ड प्रकार' },
  Reference: { en: 'Reference', ta: 'குறிப்பு எண்', hi: 'संदर्भ' },
  SaleValue: { en: 'Sale Value (₹)', ta: 'விற்பனை மதிப்பு (₹)', hi: 'बिक्री मूल्य (₹)' },
  Stage: { en: 'Stage', ta: 'கட்டம்', hi: 'चरण' },
  Status: { en: 'Status', ta: 'நிலை', hi: 'स्थिति' },
  SurveyNumber: { en: 'Survey No.', ta: 'சர்வே எண்', hi: 'सर्वे नं.' },
  TDSDeduction: { en: 'TDS Deduction (₹)', ta: 'TDS பிடித்தம் (₹)', hi: 'TDS कटौती (₹)' },
  TotalPaid: { en: 'Total Paid (₹)', ta: 'மொத்தம் செலுத்தியது (₹)', hi: 'कुल भुगतान (₹)' },
  TotalValuation: { en: 'Total Valuation (₹)', ta: 'மொத்த மதிப்பு (₹)', hi: 'कुल मूल्यांकन (₹)' },
};

const humanize = (key: string) => key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ');

export const reportColumnLabel = (key: string, language: Language): string => {
  const hit = REPORT_COLUMN_LABELS[key];
  if (!hit) return humanize(key);
  return language === 'ta' ? hit.ta : language === 'hi' ? hit.hi : hit.en;
};

/** Translated values for fixed phrases the service writes into cells. */
export const REPORT_CELL_VALUES: Record<string, Tri> = {
  Unallocated: { en: 'Unallocated', ta: 'ஒதுக்கப்படவில்லை', hi: 'अनावंटित' },
  'Available Inventory': { en: 'Available Inventory', ta: 'கிடைக்கும் இருப்பு', hi: 'उपलब्ध इन्वेंटरी' },
  'Sri Ram City Layout': { en: 'Sri Ram City Layout', ta: 'ஸ்ரீ ராம் சிட்டி லேஅவுட்', hi: 'श्री राम सिटी लेआउट' },
  'Estate Add-on': { en: 'Estate Add-on', ta: 'எஸ்டேட் கூடுதல் பணி', hi: 'एस्टेट ऐड-ऑन' },
  'Soil Test Report': { en: 'Soil Test Report', ta: 'மண் பரிசோதனை அறிக்கை', hi: 'मिट्टी जाँच रिपोर्ट' },
  'Estate Plot': { en: 'Estate Plot', ta: 'எஸ்டேட் மனை', hi: 'एस्टेट प्लॉट' },
  'Pending Lab': { en: 'Pending Lab', ta: 'ஆய்வு நிலுவை', hi: 'लैब लंबित' },
  Buyer: { en: 'Buyer', ta: 'வாங்குநர்', hi: 'खरीदार' },
};

export const reportCellValue = (value: unknown, language: Language): string => {
  const text = String(value ?? '—');
  const hit = REPORT_CELL_VALUES[text];
  if (!hit) return text;
  return language === 'ta' ? hit.ta : language === 'hi' ? hit.hi : hit.en;
};
