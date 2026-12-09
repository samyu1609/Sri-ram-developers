import {
  CORPORATE_SEAL_SVG,
  exportRowsToExcel,
  openPrintIframe,
  printCorporateReport,
} from '@/components/enterprise/enterpriseExport';

const escapeHtml = (val: string): string =>
  val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const twoDigitsToWords = (num: number): string => {
  if (num < 20) return ONES[num];
  return `${TENS[Math.floor(num / 10)]}${num % 10 ? ' ' + ONES[num % 10] : ''}`.trim();
};

const threeDigitsToWords = (num: number): string => {
  const h = Math.floor(num / 100);
  const rem = num % 100;
  if (!h) return twoDigitsToWords(rem);
  return `${ONES[h]} Hundred${rem ? ' ' + twoDigitsToWords(rem) : ''}`.trim();
};

export const numberToIndianWords = (amount: number): string => {
  const rounded = Math.round(Math.abs(amount));
  if (!Number.isFinite(rounded) || rounded === 0) return 'Zero Rupees Only';

  let n = rounded;
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const rest = n;

  const parts: string[] = [];
  if (crore) parts.push(`${twoDigitsToWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (rest) parts.push(threeDigitsToWords(rest));
  return `${parts.join(' ')} Rupees Only`;
};


export type ReceiptLang = 'en' | 'ta' | 'hi';

const HI_NUM = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ',
  'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस',
  'बीस', 'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस',
  'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस',
  'चालीस', 'इकतालीस', 'बयालीस', 'तैंतालीस', 'चौवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास',
  'पचास', 'इक्यावन', 'बावन', 'तिरपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ',
  'साठ', 'इकसठ', 'बासठ', 'तिरसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर',
  'सत्तर', 'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी',
  'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी',
  'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
];

/** Indian-system amount in Hindi words, e.g. 125000 -> "एक लाख पच्चीस हज़ार रुपये मात्र". */
export const numberToHindiWords = (amount: number): string => {
  const rounded = Math.round(Math.abs(amount));
  if (!Number.isFinite(rounded) || rounded === 0) return 'शून्य रुपये मात्र';

  let n = rounded;
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const hundred = Math.floor(n / 100);
  const rest = n % 100;

  const parts: string[] = [];
  if (crore) parts.push(`${HI_NUM[crore % 100]} करोड़`);
  if (lakh) parts.push(`${HI_NUM[lakh]} लाख`);
  if (thousand) parts.push(`${HI_NUM[thousand]} हज़ार`);
  if (hundred) parts.push(`${HI_NUM[hundred]} सौ`);
  if (rest) parts.push(HI_NUM[rest]);
  return `${parts.join(' ')} रुपये मात्र`;
};

type ReceiptText = Record<ReceiptLang, string>;

const RT = {
  docTitle: { en: 'OFFICIAL PLOT PAYMENT RECEIPT', ta: 'அதிகாரப்பூர்வ மனை பணம் பெற்ற ரசீது', hi: 'आधिकारिक प्लॉट भुगतान रसीद' },
  pageTitle: { en: 'Sri Ram City Payment Receipt', ta: 'ஸ்ரீ ராம் சிட்டி கட்டண ரசீது', hi: 'श्री राम सिटी भुगतान रसीद' },
  date: { en: 'Date:', ta: 'தேதி:', hi: 'तिथि:' },
  received: { en: 'Received Amount', ta: 'பெறப்பட்ட தொகை', hi: 'प्राप्त राशि' },
  mode: { en: 'Payment Mode', ta: 'செலுத்திய முறை', hi: 'भुगतान माध्यम' },
  ref: { en: 'Ref', ta: 'குறிப்பு எண்', hi: 'संदर्भ' },
  buyerDetails: { en: 'Buyer Details', ta: 'வாங்குநர் விபரம்', hi: 'खरीदार विवरण' },
  name: { en: 'Name', ta: 'பெயர்', hi: 'नाम' },
  mobile: { en: 'Mobile', ta: 'கைபேசி', hi: 'मोबाइल' },
  buyerId: { en: 'Buyer ID', ta: 'வாங்குநர் குறியீடு', hi: 'खरीदार आईडी' },
  plotBooking: { en: 'Plot & Booking', ta: 'மனை & முன்பதிவு', hi: 'प्लॉट और बुकिंग' },
  layout: { en: 'Layout', ta: 'திட்டம்', hi: 'लेआउट' },
  plotNo: { en: 'Plot No', ta: 'மனை எண்', hi: 'प्लॉट नंबर' },
  bookingNo: { en: 'Booking No', ta: 'முன்பதிவு எண்', hi: 'बुकिंग नंबर' },
  milestone: { en: 'Payment Milestone', ta: 'கட்டண நிலை', hi: 'भुगतान चरण' },
  totalPrice: { en: 'Total Agreed Price', ta: 'மொத்த மனை விலை', hi: 'कुल सहमत मूल्य' },
  totalPaid: { en: 'Total Paid (Cum.)', ta: 'இதுவரை செலுத்தியது', hi: 'अब तक कुल भुगतान' },
  pending: { en: 'Pending Balance', ta: 'மீதி நிலுவை', hi: 'शेष बकाया' },
  remarks: { en: 'Remarks:', ta: 'குறிப்பு:', hi: 'टिप्पणी:' },
  custSign: { en: 'Customer Signature', ta: 'வாங்குநர் கையொப்பம்', hi: 'खरीदार के हस्ताक्षर' },
  forCompany: { en: 'For SRI RAM CITY HOME DEVELOPERS', ta: 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ் சார்பில்', hi: 'श्री राम सिटी होम डेवलपर्स के लिए' },
  signatory: { en: 'Authorized Signatory / Accounts Desk', ta: 'அங்கீகரிக்கப்பட்ட கையொப்பதாரர் / கணக்குப் பிரிவு', hi: 'अधिकृत हस्ताक्षरकर्ता / लेखा डेस्क' },
  noticeLabel: { en: 'Statutory Notice:', ta: 'சட்டப்பூர்வ அறிவிப்பு:', hi: 'वैधानिक सूचना:' },
  notice: {
    en: 'Subject to realization of cheque/bank transfer. Plot ownership transfers strictly upon execution and registration of Sale Deed & Sub-Registrar Patta mutation.',
    ta: 'காசோலை / வங்கிப் பரிமாற்றம் வசூலானால் மட்டுமே செல்லுபடியாகும். கிரயப் பத்திரம் நிறைவேற்றி பதிவு செய்து, சார்பதிவாளர் பட்டா மாற்றம் முடிந்த பின்பே மனை உரிமை மாற்றம் ஆகும்.',
    hi: 'चेक/बैंक ट्रांसफर की वसूली के अधीन। प्लॉट का स्वामित्व केवल विक्रय विलेख के निष्पादन व पंजीकरण तथा उप-पंजीयक पट्टा नामांतरण के बाद ही हस्तांतरित होगा।',
  },
  contact: { en: 'Contact', ta: 'தொடர்புக்கு', hi: 'संपर्क' },
  // WhatsApp
  waOrg: { en: 'Sri Ram City Home Developers', ta: 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ்', hi: 'श्री राम सिटी होम डेवलपर्स' },
  waReceiptNo: { en: 'Receipt No', ta: 'ரசீது எண்', hi: 'रसीद संख्या' },
  waDate: { en: 'Date', ta: 'தேதி', hi: 'तिथि' },
  waBuyer: { en: 'Buyer', ta: 'வாங்குநர்', hi: 'खरीदार' },
  waPlot: { en: 'Plot', ta: 'மனை', hi: 'प्लॉट' },
  waMilestone: { en: 'Milestone', ta: 'நிலை', hi: 'चरण' },
  waAmount: { en: 'Amount Paid', ta: 'பெற்ற தொகை', hi: 'भुगतान की गई राशि' },
  waRef: { en: 'Reference / UTR', ta: 'குறிப்பு எண் (Ref)', hi: 'संदर्भ / UTR' },
  waPending: { en: 'Pending Balance', ta: 'மீதி நிலுவை', hi: 'शेष बकाया' },
  waThanks: { en: 'Thank you! Helpdesk', ta: 'நன்றி! தொடர்புக்கு', hi: 'धन्यवाद! हेल्पडेस्क' },
} satisfies Record<string, ReceiptText>;

const resolveReceiptLang = (p: { lang?: ReceiptLang; isTa?: boolean }): ReceiptLang =>
  p.lang ?? (p.isTa ? 'ta' : 'en');

export interface PaymentReceiptPayload {
  receiptNumber: string;
  receiptDate: string;
  buyerName: string;
  buyerPhone?: string;
  buyerCode?: string;
  plotNumber: string;
  layoutName: string;
  bookingNumber: string;
  paymentStageLabel: string;
  paymentMethodLabel: string;
  transactionReference: string;
  bankName?: string;
  amount: number;
  agreedTotal?: number;
  totalPaid?: number;
  pendingBalance?: number;
  statusLabel: string;
  notes?: string;
  /** Receipt language. Falls back to `isTa` (Tamil) / English when omitted. */
  lang?: ReceiptLang;
  /** @deprecated use `lang` */
  isTa?: boolean;
}

export const printBrandedPaymentReceipt = (p: PaymentReceiptPayload) => {
  const lang = resolveReceiptLang(p);
  const tr = (k: keyof typeof RT) => RT[k][lang];
  const formattedAmt = `₹${Number(p.amount || 0).toLocaleString('en-IN')}`;
  const formattedTotal = p.agreedTotal != null ? `₹${Number(p.agreedTotal).toLocaleString('en-IN')}` : '-';
  const formattedPaid = p.totalPaid != null ? `₹${Number(p.totalPaid).toLocaleString('en-IN')}` : formattedAmt;
  const formattedPending =
    p.pendingBalance != null ? `₹${Number(p.pendingBalance).toLocaleString('en-IN')}` : '-';
  const amountWords = lang === 'hi' ? numberToHindiWords(p.amount || 0) : numberToIndianWords(p.amount || 0);

  const title = tr('docTitle');

  const html = `<!DOCTYPE html>
  <html lang="${lang}">
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(p.receiptNumber)} - ${escapeHtml(tr('pageTitle'))}</title>
      <style>
        @page { size: A4 portrait; margin: 12mm; }
        * { box-sizing: border-box; }
        body {
          font-family: Arial, "Noto Sans Tamil", "Noto Sans Devanagari", "Nirmala UI", Mangal, Helvetica, sans-serif;
          color: #042017;
          margin: 0;
          padding: 0;
          background: #ffffff;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .receipt-box {
          max-width: 184mm;
          margin: 0 auto;
          border: 2px solid #064e3b;
          border-radius: 12px;
          overflow: hidden;
        }
        .top-bar {
          background: #042017;
          color: #ffffff;
          padding: 16px 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 4px solid #10b981;
        }
        .lh-left { display: flex; align-items: center; gap: 14px; }
        .seal {
          width: 66px;
          height: 66px;
          background: #ffffff;
          border-radius: 10px;
          padding: 4px;
          flex-shrink: 0;
        }
        .org { font-size: 16px; font-weight: 800; letter-spacing: 0.4px; }
        .sub { font-size: 10px; color: #a7f3d0; margin-top: 3px; line-height: 1.45; }
        .rcpt-tag {
          text-align: right;
        }
        .rcpt-pill {
          display: inline-block;
          background: #10b981;
          color: #022c22;
          font-weight: 800;
          font-size: 11px;
          padding: 4px 10px;
          border-radius: 999px;
          font-family: monospace;
        }
        .rcpt-date { font-size: 10.5px; color: #ecfdf5; margin-top: 5px; }
        .title-band {
          background: #ecfdf5;
          border-bottom: 1px solid #a7f3d0;
          padding: 10px 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .title-text { font-size: 14px; font-weight: 800; color: #064e3b; text-transform: uppercase; }
        .status-badge {
          font-size: 10.5px;
          font-weight: 800;
          padding: 3px 10px;
          border-radius: 999px;
          background: #ffffff;
          border: 1.5px solid #059669;
          color: #065f46;
        }
        .content { padding: 18px 20px; }
        .amount-hero {
          background: #f0fdf4;
          border: 1.5px solid #34d399;
          border-radius: 10px;
          padding: 14px 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }
        .amt-val { font-size: 24px; font-weight: 800; color: #064e3b; font-family: monospace; }
        .amt-words { font-size: 11px; color: #065f46; font-weight: 700; margin-top: 2px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
        .panel {
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 10px 12px;
          background: #ffffff;
        }
        .panel-title {
          font-size: 10px;
          font-weight: 800;
          color: #065f46;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          border-bottom: 1px solid #e2e8f0;
          padding-bottom: 4px;
          margin-bottom: 7px;
        }
        .row { display: flex; justify-content: space-between; gap: 8px; font-size: 11px; margin-bottom: 4px; }
        .lbl { color: #475569; }
        .val { font-weight: 700; color: #0f172a; text-align: right; }
        table.summary { width: 100%; border-collapse: collapse; margin-top: 8px; }
        table.summary th {
          background: #064e3b;
          color: #ffffff;
          font-size: 10.5px;
          text-align: left;
          padding: 7px 10px;
          border: 1px solid #064e3b;
        }
        table.summary td {
          font-size: 11.5px;
          padding: 8px 10px;
          border: 1px solid #cbd5e1;
          font-weight: 700;
        }
        .num { text-align: right !important; font-family: monospace; }
        .sig-row {
          margin-top: 28px;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          font-size: 10.5px;
          color: #475569;
          border-top: 1px dashed #cbd5e1;
          padding-top: 14px;
        }
        .sig-box { text-align: center; min-width: 180px; }
        .sig-line { border-top: 1.5px solid #0f172a; padding-top: 4px; font-weight: 700; color: #042017; }
        .legal-note {
          margin-top: 14px;
          padding: 8px 10px;
          background: #f8fafc;
          border-radius: 6px;
          font-size: 9.5px;
          color: #475569;
          line-height: 1.45;
        }
      </style>
    </head>
    <body>
      <div class="receipt-box">
        <div class="top-bar">
          <div class="lh-left">
            <div class="seal">${CORPORATE_SEAL_SVG}</div>
            <div>
              <div class="org">SRI RAM CITY HOME DEVELOPERS</div>
              <div class="sub">
                Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052, Erode Dist., TN<br/>
                 Approved • +91 97916 66137
              </div>
            </div>
          </div>
          <div class="rcpt-tag">
            <div class="rcpt-pill">${escapeHtml(p.receiptNumber)}</div>
            <div class="rcpt-date">${escapeHtml(tr('date'))} ${escapeHtml(p.receiptDate)}</div>
          </div>
        </div>

        <div class="title-band">
          <div class="title-text">${escapeHtml(title)}</div>
          <span class="status-badge">${escapeHtml(p.statusLabel)}</span>
        </div>

        <div class="content">
          <div class="amount-hero">
            <div>
              <div style="font-size:10.5px;font-weight:700;color:#065f46;text-transform:uppercase;">
                ${escapeHtml(tr('received'))}
              </div>
              <div class="amt-val">${escapeHtml(formattedAmt)}</div>
              <div class="amt-words">${escapeHtml(amountWords)}</div>
            </div>
            <div style="text-align:right;font-size:11px;">
              <div style="color:#475569;">${escapeHtml(tr('mode'))}</div>
              <div style="font-weight:800;color:#042017;">${escapeHtml(p.paymentMethodLabel)}</div>
              <div style="font-family:monospace;font-size:10.5px;color:#065f46;margin-top:2px;">
                ${escapeHtml(tr('ref'))}: ${escapeHtml(p.transactionReference)}
              </div>
            </div>
          </div>

          <div class="grid">
            <div class="panel">
              <div class="panel-title">${escapeHtml(tr('buyerDetails'))}</div>
              <div class="row"><span class="lbl">${escapeHtml(tr('name'))}</span><span class="val">${escapeHtml(p.buyerName)}</span></div>
              <div class="row"><span class="lbl">${escapeHtml(tr('mobile'))}</span><span class="val">${escapeHtml(p.buyerPhone || '-')}</span></div>
              <div class="row"><span class="lbl">${escapeHtml(tr('buyerId'))}</span><span class="val">${escapeHtml(p.buyerCode || '-')}</span></div>
            </div>
            <div class="panel">
              <div class="panel-title">${escapeHtml(tr('plotBooking'))}</div>
              <div class="row"><span class="lbl">${escapeHtml(tr('layout'))}</span><span class="val">${escapeHtml(p.layoutName)}</span></div>
              <div class="row"><span class="lbl">${escapeHtml(tr('plotNo'))}</span><span class="val">${escapeHtml(p.plotNumber)}</span></div>
              <div class="row"><span class="lbl">${escapeHtml(tr('bookingNo'))}</span><span class="val">${escapeHtml(p.bookingNumber)}</span></div>
            </div>
          </div>

          <table class="summary">
            <thead>
              <tr>
                <th>${escapeHtml(tr('milestone'))}</th>
                <th class="num">${escapeHtml(tr('totalPrice'))}</th>
                <th class="num">${escapeHtml(tr('totalPaid'))}</th>
                <th class="num">${escapeHtml(tr('pending'))}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${escapeHtml(p.paymentStageLabel)}${p.bankName ? ` • ${escapeHtml(p.bankName)}` : ''}</td>
                <td class="num">${escapeHtml(formattedTotal)}</td>
                <td class="num">${escapeHtml(formattedPaid)}</td>
                <td class="num">${escapeHtml(formattedPending)}</td>
              </tr>
            </tbody>
          </table>

          ${
            p.notes
              ? `<div style="margin-top:10px;font-size:10.5px;color:#334155;"><strong>${escapeHtml(
                  tr('remarks')
                )}</strong> ${escapeHtml(p.notes)}</div>`
              : ''
          }

          <div class="sig-row">
            <div>
              <div><strong>${escapeHtml(lang === 'en' ? 'Customer Signature' : `${RT.custSign.en} / ${tr('custSign')}`)}</strong></div>
              <div style="margin-top:26px;">_____________________________</div>
            </div>
            <div class="sig-box">
              <div style="height:28px;"></div>
              <div class="sig-line">${escapeHtml(tr('forCompany'))}</div>
              <div style="font-size:9.5px;color:#64748b;">${escapeHtml(tr('signatory'))}</div>
            </div>
          </div>

          <div class="legal-note">
            <strong>${escapeHtml(tr('noticeLabel'))}</strong> ${escapeHtml(tr('notice'))} ${escapeHtml(tr('contact'))}: contact@sriramcityhomedevelper.com
          </div>
        </div>
      </div>
    </body>
  </html>`;

  openPrintIframe(html);
};

export const buildWhatsAppReceiptText = (p: PaymentReceiptPayload): string => {
  const lang = resolveReceiptLang(p);
  const tr = (k: keyof typeof RT) => RT[k][lang];
  const amtStr = `₹${Number(p.amount || 0).toLocaleString('en-IN')}`;
  const balStr = p.pendingBalance != null ? `₹${Number(p.pendingBalance).toLocaleString('en-IN')}` : '-';

  return [
    `*${tr('waOrg')}*`,
    `${tr('waReceiptNo')}: *${p.receiptNumber}*`,
    `${tr('waDate')}: ${p.receiptDate}`,
    `${tr('waBuyer')}: ${p.buyerName}`,
    `${tr('waPlot')}: ${p.plotNumber} (${p.layoutName})`,
    `${tr('waMilestone')}: ${p.paymentStageLabel}`,
    `${tr('waAmount')}: *${amtStr}* (${p.paymentMethodLabel})`,
    `${tr('waRef')}: ${p.transactionReference}`,
    `${tr('waPending')}: *${balStr}*`,
    `${tr('waThanks')}: +91 97916 66137`,
  ].join('\n');
};

export const openWhatsAppReceiptShare = (p: PaymentReceiptPayload): string => {
  const text = buildWhatsAppReceiptText(p);
  const digits = String(p.buyerPhone || '').replace(/\D/g, '');
  const phone = digits.length === 10 ? `91${digits}` : digits.length === 12 ? digits : '';
  const url = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
  return text;
};

export const downloadDailySummaryCsv = (
  headers: string[],
  rows: Array<Array<string | number>>,
  prefix = 'Daily_Owner_Summary'
) => {
  exportRowsToExcel(headers, rows, prefix);
};

export const printDailySummaryReport = (config: {
  title: string;
  kpis: Array<{ label: string; value: string | number }>;
  headers: string[];
  rows: Array<Array<string | number>>;
}) => {
  printCorporateReport({
    title: config.title,
    reportCode: `SRC-DAILY-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`,
    kpis: config.kpis,
    headers: config.headers,
    rows: config.rows,
  });
};
