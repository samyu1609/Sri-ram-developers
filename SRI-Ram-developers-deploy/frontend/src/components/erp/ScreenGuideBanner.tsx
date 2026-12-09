import React, { useEffect, useState } from 'react';
import { HelpCircle, Info, X } from 'lucide-react';
import { useErpLang } from '@/utils/erpI18n';

interface GuideItem {
  en: string;
  ta: string;
}

const GUIDE_MAP: Array<{ match: string; guide: GuideItem }> = [
  {
    match: '/alerts',
    guide: {
      en: 'Track overdue plot balances, unverified payment slips, pending KYC approvals, and today’s site visits in one place.',
      ta: 'நிலுவைத் தொகை, சரிபார்க்கப்படாத ரசீதுகள், KYC ஒப்புதல் மற்றும் இன்றைய தளப்பார்வைகளை இங்கே கவனிக்கலாம்.',
    },
  },
  {
    match: '/dashboard',
    guide: {
      en: 'Quickly monitor total plots sold, today’s collection, pending dues, alerts, and download or copy your daily WhatsApp summary.',
      ta: 'மொத்த விற்பனை, இன்றைய வசூல், நிலுவைத் தொகை ஆகியவற்றைப் பார்த்து தினசரி அறிக்கையை பதிவிறக்கலாம்.',
    },
  },
  {
    match: '/leads',
    guide: {
      en: 'Capture walk-in, website & phone enquiries, tag priority (Hot/Warm/Cold), assign staff, and convert prospects to site visits.',
      ta: 'புதிய வாடிக்கையாளர் விசாரணைகளைப் பதிவு செய்து Hot/Warm/Cold என வகைப்படுத்தி ஊழியர்களுக்கு ஒதுக்கலாம்.',
    },
  },
  {
    match: '/visits',
    guide: {
      en: 'Schedule Perundurai layout pickups, assign drivers/staff, and mark site visit outcomes after customer tour completion.',
      ta: 'தளப்பார்வை நேரத்தைத் திட்டமிட்டு, வாகன வசதி மற்றும் பார்வை முடிவுகளை இங்கே புதுப்பிக்கலாம்.',
    },
  },
  {
    match: '/applications',
    guide: {
      en: 'Review newly submitted buyer onboarding & booking applications, inspect KYC info, and approve active buyer profiles.',
      ta: 'புதிய வாங்குநர் விண்ணப்பங்கள் மற்றும் KYC ஆவணங்களைப் பரிசீலித்து ஒப்புதல் அளிக்கலாம்.',
    },
  },
  {
    match: '/kyc-status',
    guide: {
      en: 'Verify Aadhaar/PAN records and update each customer profile stage from PENDING through KYC_VERIFIED, BOOKED, and COMPLETED.',
      ta: 'ஆதார்/பான் சரிபார்ப்பு செய்து வாடிக்கையாளர் நிலையை PENDING முதல் COMPLETED வரை மாற்றலாம்.',
    },
  },
  {
    match: '/customers',
    guide: {
      en: 'Browse full customer profiles, nominee & bank details, assigned RERA agents, booked plots, and live profile status badges.',
      ta: 'வாடிக்கையாளர் முழு விபரம், நாமினி, வங்கி, ஒதுக்கப்பட்ட மனை மற்றும் சுயவிவர நிலையைப் பார்க்கலாம்.',
    },
  },
  {
    match: '/layouts',
    guide: {
      en: 'Manage sanctioned Perundurai layouts with Village, Survey Numbers, DTCP Approval, and TNRERA Registration details.',
      ta: 'கிராமம், சர்வே எண், DTCP மற்றும் TNRERA அனுமதியுடன் கூடிய மனைப் பிரிவுகளை நிர்வகிக்கலாம்.',
    },
  },
  {
    match: '/land',
    guide: {
      en: 'Inspect individual plots on the visual grid, block with 48-hour transaction lock, or confirm direct plot bookings.',
      ta: 'மனைகளை நேரடியாகப் பார்த்து தற்காலிக ஒதுக்கீடு (Block) அல்லது முன்பதிவு (Book) செய்யலாம்.',
    },
  },
  {
    match: '/soil',
    guide: {
      en: 'Manage geotechnical & agro soil lab reports (pH, NPK, SBC) plus Farmhouse, Plantation, Drip & Solar estate add-on milestones.',
      ta: 'மண் பரிசோதனை அறிக்கை மற்றும் பண்ணை வீடு, பழத்தோட்டம், சொட்டுநீர், சோலார் பணிகளைப் புதுப்பிக்கலாம்.',
    },
  },
  {
    match: '/investments',
    guide: {
      en: 'Monitor stage-wise plot payment tranches (Token Advance, Agreement 30%, Registration 70%) and optional estate add-on values.',
      ta: 'டோக்கன், ஒப்பந்தம் (30%), பத்திரப் பதிவு (70%) தவணை நிலையை இங்கே கண்காணிக்கலாம்.',
    },
  },
  {
    match: '/payments',
    guide: {
      en: 'Enter Cash, UPI, Cheque, or NEFT installments, verify receipts, print branded A4 PDF receipts, or share via WhatsApp.',
      ta: 'ரொக்கம், UPI, வங்கிப் பணம் செலுத்தியதைப் பதிவு செய்து PDF ரசீது & WhatsApp அனுப்பலாம்.',
    },
  },
  {
    match: '/commission',
    guide: {
      en: 'Calculate flat 2%–5% RERA channel partner brokerage strictly on verified direct plot sales, with 5% TDS & UTR tracking.',
      ta: 'உறுதிப்படுத்தப்பட்ட நேரடி மனை விற்பனைக்கு 2%–5% RERA தரகு & TDS விவரங்களை நிர்வகிக்கலாம்.',
    },
  },
  {
    match: '/dues',
    guide: {
      en: 'Identify customers with pending plot balances and use the Plot Cost & EMI calculator to plan upcoming installments.',
      ta: 'நிலுவைத் தொகை உள்ள வாடிக்கையாளர்களைப் பார்த்து, மனை விலை & EMI கணக்கீடு செய்யலாம்.',
    },
  },
  {
    match: '/partners',
    guide: {
      en: 'Onboard and verify TNRERA registered real estate agents, review brokerage payouts, and manage partner documents.',
      ta: 'TNRERA பதிவு பெற்ற முகவர்களைச் சேர்த்து சரிபார்த்து, அவர்களின் கமிஷன் & ஆவணங்களை நிர்வகிக்கலாம்.',
    },
  },
  {
    match: '/team',
    guide: {
      en: 'Explore sponsor and RERA channel partner introductions visually across hierarchical tiers and inspect any member node.',
      ta: 'முகவர்கள் மற்றும் வாடிக்கையாளர் பரிந்துரை இணைப்புகளை மர வடிவ வரைபடத்தில் பார்க்கலாம்.',
    },
  },
  {
    match: '/levels',
    guide: {
      en: 'View tier-by-tier customer network summaries, verified KYC counts, booked plot totals, and partner lead attributions.',
      ta: 'நிலை வாரியான வாடிக்கையாளர் எண்ணிக்கை, KYC மற்றும் மனை முன்பதிவு விவரங்களைப் பார்க்கலாம்.',
    },
  },
  {
    match: '/reports',
    guide: {
      en: 'Generate audit-ready Land Inventory, Soil & Estate Progress, and Financial/Brokerage Payout reports with 1-click CSV & PDF.',
      ta: 'மனை இருப்பு, மண் & பண்ணை வளர்ச்சி மற்றும் வசூல்/பட்டுவாடா அறிக்கைகளை CSV/PDF ஆகப் பதிவிறக்கலாம்.',
    },
  },
  {
    match: '/verification',
    guide: {
      en: 'Store and verify private Customer KYC (Aadhaar/PAN), Patta, EC, Sale Agreements, Sale Deeds, and public DTCP/TNRERA copies.',
      ta: 'வாடிக்கையாளர் KYC, பட்டா, EC, விற்பனை ஒப்பந்தம், பத்திரம் மற்றும் DTCP சான்றுகளைப் பாதுகாக்கலாம்.',
    },
  },
  {
    match: '/users',
    guide: {
      en: 'Create login accounts for staff, accounts officers, RERA agents, and buyers, reset passwords, and manage portal access.',
      ta: 'ஊழியர்கள், கணக்காளர்கள் மற்றும் வாடிக்கையாளர்களுக்கு உள்நுழைவு கணக்கு & கடவுச்சொல் அமைக்கலாம்.',
    },
  },
  {
    match: '/employees',
    guide: {
      en: 'Maintain your Perundurai office and site engineering staff directory, employee codes, departments, and sales assignments.',
      ta: 'பெருந்துறை அலுவலக மற்றும் கள ஊழியர்களின் துறை, பதவி மற்றும் குறியீடுகளை நிர்வகிக்கலாம்.',
    },
  },
  {
    match: '/roles',
    guide: {
      en: 'Inspect and configure permissions across SUPER_ADMIN, ADMIN, ACCOUNTS, SALES_EXEC, RERA_AGENT, and CUSTOMER roles.',
      ta: 'ஒவ்வொரு பணிப் பங்குக்கும் (Role) அனுமதிக்கப்பட்ட தொகுதிகள் மற்றும் உரிமைகளைப் பார்க்கலாம்.',
    },
  },
  {
    match: '/audit',
    guide: {
      en: 'Review immutable timestamped audit trails of logins, plot status locks, KYC approvals, receipts, and brokerage payouts.',
      ta: 'உள்நுழைவு, மனை நிலை மாற்றம், ரசீது சரிபார்ப்பு மற்றும் கமிஷன் பதிவுகளின் தணிக்கை வரலாற்றைப் பார்க்கலாம்.',
    },
  },
  {
    match: '/member/network',
    guide: {
      en: 'View your visual referral hierarchy connections and sponsor status linked with your Sri Ram City profile.',
      ta: 'உங்கள் கணக்குடன் இணைக்கப்பட்டுள்ள பரிந்துரை இணைப்புகள் மற்றும் நிலைகளைப் பார்க்கலாம்.',
    },
  },
  {
    match: '/member/',
    guide: {
      en: 'View your booked plot survey details, installment progress bar, downloadable PDF receipts, legal deeds & estate updates.',
      ta: 'உங்கள் மனை விபரம், தவணை நிலவரம், PDF ரசீது, பத்திரங்கள் மற்றும் பண்ணை முன்னேற்றத்தைப் பார்க்கலாம்.',
    },
  },
];

interface ScreenGuideBannerProps {
  currentPath: string;
}

export const ScreenGuideBanner: React.FC<ScreenGuideBannerProps> = ({ currentPath }) => {
  const { L } = useErpLang();

  const matched = GUIDE_MAP.find((item) => currentPath.includes(item.match)) || GUIDE_MAP[1];
  const storageKey = `src_guide_dismissed_${matched.match}`;

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(storageKey) === '1');
    } catch {
      setDismissed(false);
    }
  }, [storageKey]);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(storageKey, '1');
    } catch {
      // Ignore storage error
    }
  };

  const handleRestore = () => {
    setDismissed(false);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage error
    }
  };

  if (dismissed) {
    return (
      <div className="flex justify-end mb-3">
        <button
          type="button"
          onClick={handleRestore}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 border border-emerald-200 text-[11px] font-bold text-[#065f46] hover:bg-emerald-50 shadow-2xs cursor-pointer transition-colors"
        >
          <HelpCircle className="w-3.5 h-3.5 text-[#10b981]" />
          <span>{L('Show Quick Guide', 'வழிகாட்டியைக் காட்டு')}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      role="note"
      className="mb-4 rounded-xl bg-white/95 border border-emerald-200/90 px-4 py-2.5 shadow-xs flex items-center justify-between gap-3 text-xs text-slate-700"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-6 h-6 rounded-lg bg-emerald-100 text-[#065f46] flex items-center justify-center shrink-0">
          <Info className="w-3.5 h-3.5" />
        </span>
        <p className="truncate sm:whitespace-normal font-medium leading-snug">
          <span className="font-extrabold text-[#065f46] mr-1.5">
            {L('Quick Screen Guide:', 'திரை வழிகாட்டி:')}
          </span>
          {L(matched.guide.en, matched.guide.ta)}
        </p>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label={L('Dismiss guide banner', 'வழிகாட்டியை மூடு')}
        title={L('Dismiss guide banner', 'வழிகாட்டியை மூடு')}
        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
