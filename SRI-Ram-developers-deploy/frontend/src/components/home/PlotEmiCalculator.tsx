import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Calendar, CheckCircle2, IndianRupee, MessageSquare, Percent } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import type { ShowcasePlot } from '@/data/homeContent';

interface PlotEmiCalculatorProps {
  selectedPlot?: ShowcasePlot | null;
  onBookSiteVisit?: (plot?: ShowcasePlot | null) => void;
  onEnquireBudget?: (budget: number, plot?: ShowcasePlot | null) => void;
}

export const PlotEmiCalculator: React.FC<PlotEmiCalculatorProps> = ({
  selectedPlot,
  onBookSiteVisit,
  onEnquireBudget,
}) => {
  const { language } = useLanguage();
  const isTa = language === 'ta';
  const isHi = language === 'hi';
  const tr = (en: string, ta: string, hi: string) => (isTa ? ta : isHi ? hi : en);

  const [areaSqFt, setAreaSqFt] = useState<number>(1200);
  const [pricePerSqFt, setPricePerSqFt] = useState<number>(0);
  const [downPaymentPercent, setDownPaymentPercent] = useState<number>(20);
  const [interestRate, setInterestRate] = useState<number>(8.75);
  const [tenureYears, setTenureYears] = useState<number>(10);

  useEffect(() => {
    if (!selectedPlot) return;
    const area = Number(selectedPlot.area_sqft ?? selectedPlot.total_area_sqft ?? 1200);
    const rate = Number(selectedPlot.price_per_sqft ?? 0);
    if (area > 0) setAreaSqFt(area);
    if (rate > 0) setPricePerSqFt(rate);
  }, [selectedPlot]);

  const metrics = useMemo(() => {
    const basePlotCost = Math.round(areaSqFt * pricePerSqFt);
    const calculationBase = basePlotCost;
    const downPayment = Math.round((calculationBase * downPaymentPercent) / 100);
    const loanPrincipal = Math.max(0, calculationBase - downPayment);

    const monthlyRate = interestRate / 12 / 100;
    const months = tenureYears * 12;

    let monthlyEmi = 0;
    if (loanPrincipal > 0 && months > 0) {
      if (monthlyRate === 0) {
        monthlyEmi = loanPrincipal / months;
      } else {
        const factor = Math.pow(1 + monthlyRate, months);
        monthlyEmi = (loanPrincipal * monthlyRate * factor) / (factor - 1);
      }
    }

    const totalRepayment = Math.round(monthlyEmi * months);
    const totalInterest = Math.max(0, totalRepayment - loanPrincipal);
    const principalSharePercent =
      totalRepayment > 0 ? Math.round((loanPrincipal / totalRepayment) * 100) : 100;

    return {
      basePlotCost,
      downPayment,
      loanPrincipal,
      monthlyEmi: Math.round(monthlyEmi),
      totalInterest,
      totalRepayment,
      principalSharePercent,
    };
  }, [areaSqFt, pricePerSqFt, downPaymentPercent, interestRate, tenureYears]);

  return (
    <section
      id="plot-emi-calculator"
      className="py-20 bg-white border-b border-slate-200/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold uppercase tracking-[0.15em] text-[#1b5e20]">
            <Calculator className="w-3.5 h-3.5 text-[#10b981]" />
            {tr('Plot Cost & Loan Planner', 'மனை மதிப்பு & EMI கணக்கீட்டாளர்', 'प्लॉट लागत और EMI कैलकुलेटर')}
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl font-extrabold text-[#042017] leading-tight">
            {tr(
              'Plot Cost & Monthly EMI Calculator',
              'மனை மொத்த செலவு & மாதாந்திர EMI கணக்கீடு',
              'प्लॉट कुल लागत और मासिक EMI कैलकुलेटर'
            )}
          </h2>
          <p className="text-sm text-slate-600 font-normal leading-relaxed">
            {selectedPlot
              ? tr(
                  `Pre-loaded from ${selectedPlot.plot_number} (${selectedPlot.layout_name}). Adjust Sq.Ft, down payment or bank loan tenure.`,
                  `${selectedPlot.plot_number} விவரங்கள் ஏற்றப்பட்டுள்ளன. பரப்பளவு மற்றும் கடன் காலத்தை மாற்றவும்.`,
                  `${selectedPlot.plot_number} के लिए प्री-लोड किया गया। क्षेत्रफल, डाउन पेमेंट या अवधि समायोजित करें।`
                )
              : tr(
                  'Illustrative loan EMI only. Enter a plot area, price and loan assumptions to view an estimate.',
                  'இது கடன் EMI-க்கான எடுத்துக்காட்டு கணக்கீடு. மனை பரப்பளவு, விலை மற்றும் கடன் விவரங்களை உள்ளிட்டு மதிப்பீட்டைப் பார்க்கவும்.',
                  'यह केवल EMI का उदाहरण है। अनुमान देखने के लिए प्लॉट क्षेत्रफल, कीमत और ऋण की धारणाएँ दर्ज करें।'
                )}
          </p>
        </div>

        <div className="rounded-3xl border border-emerald-900/15 bg-[#f8faf7] shadow-[0_18px_46px_rgba(4,32,23,0.08)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Inputs Column */}
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 space-y-6 bg-white">
            {/* Area and user or inventory supplied rate */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold text-slate-800">
                    {tr('Plot Area (Sq.Ft)', 'மனை பரப்பளவு (ச.அடி)', 'प्लॉट क्षेत्रफल (वर्ग फुट)')}
                  </label>
                  <span className="font-mono font-extrabold text-[#1b5e20]">
                    {areaSqFt.toLocaleString('en-IN')} Sq.Ft
                  </span>
                </div>
                <input
                  type="range"
                  min={600}
                  max={6000}
                  step={50}
                  value={areaSqFt}
                  onChange={(e) => setAreaSqFt(Number(e.target.value))}
                  className="w-full accent-[#1b5e20] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-400">
                  <span>600 Sq.Ft</span>
                  <span>{(areaSqFt / 435.6).toFixed(2)} Cent</span>
                  <span>6,000 Sq.Ft</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold text-slate-800">
                    {tr('Price / Sq.Ft (₹)', 'ஒரு ச.அடி விலை (₹)', 'दर / वर्ग फुट (₹)')}
                  </label>
                  <span className="font-mono font-extrabold text-[#1b5e20]">
                    ₹{pricePerSqFt.toLocaleString('en-IN')}
                  </span>
                </div>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={pricePerSqFt || ''}
                  onChange={(e) => setPricePerSqFt(Math.max(0, Number(e.target.value)))}
                  placeholder={tr('Enter published rate', 'வெளியிடப்பட்ட விலையை உள்ளிடவும்', 'प्रकाशित दर दर्ज करें')}
                  aria-label={tr('Price per square foot', 'ஒரு சதுர அடிக்கான விலை', 'प्रति वर्ग फुट मूल्य')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-500/30"
                />
              </div>
            </div>

            {/* Down Payment, Interest Rate & Tenure */}
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold text-slate-800">
                    {tr('Down Payment (%)', 'முன்பணம் (%)', 'डाउन पेमेंट (%)')}
                  </label>
                  <span className="font-mono font-extrabold text-[#1b5e20]">
                    {downPaymentPercent}% (₹{metrics.downPayment.toLocaleString('en-IN')})
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={70}
                  step={5}
                  value={downPaymentPercent}
                  onChange={(e) => setDownPaymentPercent(Number(e.target.value))}
                  className="w-full accent-[#1b5e20] cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-bold text-slate-800">
                      {tr('Interest Rate (% p.a.)', 'வட்டி விகிதம் (% வருடம்)', 'ब्याज दर (% वार्षिक)')}
                    </label>
                    <span className="font-mono font-extrabold text-[#1b5e20]">{interestRate.toFixed(2)}%</span>
                  </div>
                  <input
                    type="range"
                    min={7}
                    max={14}
                    step={0.25}
                    value={interestRate}
                    onChange={(e) => setInterestRate(Number(e.target.value))}
                    className="w-full accent-[#1b5e20] cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-bold text-slate-800">
                      {tr('Loan Tenure (Years)', 'கடன் காலம் (ஆண்டுகள்)', 'ऋण अवधि (वर्ष)')}
                    </label>
                    <span className="font-mono font-extrabold text-[#1b5e20]">{tenureYears} Yrs</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    step={1}
                    value={tenureYears}
                    onChange={(e) => setTenureYears(Number(e.target.value))}
                    className="w-full accent-[#1b5e20] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-relaxed text-emerald-950">
              {tr('This estimate excludes stamp duty, registration fees, taxes and lender charges. The example interest rate is not a loan offer; confirm all current terms with your lender and the relevant Sub-Registrar.', 'இந்த மதிப்பீட்டில் முத்திரைத் தீர்வை, பதிவு கட்டணம், வரிகள், கடன் வழங்குநர் கட்டணங்கள் சேர்க்கப்படவில்லை. எடுத்துக்காட்டு வட்டி விகிதம் கடன் சலுகை அல்ல; நடப்பு விதிகளை கடன் வழங்குநர் மற்றும் சார்பதிவாளர் அலுவலகத்தில் உறுதிசெய்யவும்.', 'इस अनुमान में स्टाम्प शुल्क, पंजीकरण शुल्क, कर और ऋणदाता शुल्क शामिल नहीं हैं। उदाहरण की ब्याज दर ऋण प्रस्ताव नहीं है; सभी वर्तमान शर्तें ऋणदाता और उप-पंजीयक कार्यालय से सत्यापित करें।')}
            </p>
          </div>

          {/* Right Dark Forest Emerald Output Panel */}
          <div className="lg:col-span-5 bg-gradient-to-br from-[#064e3b] via-[#043426] to-[#042017] text-white p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#6ee7b7] flex items-center gap-1.5">
                  <IndianRupee className="w-3.5 h-3.5" />
                  <span>{tr('Estimated Monthly EMI', 'மாதாந்திர EMI தொகை', 'अनुमानित मासिक EMI')}</span>
                </span>
                <div className="font-serif text-4xl sm:text-5xl font-extrabold text-white tracking-tight lining-nums tabular-nums">
                  ₹{metrics.monthlyEmi.toLocaleString('en-IN')}
                  <span className="text-sm font-sans font-normal text-emerald-200/80 ml-1.5">/ mo</span>
                </div>
              </div>

              {/* Principal vs Interest Ratio Bar */}
              <div className="space-y-2">
                <div className="w-full h-3 rounded-full bg-white/15 overflow-hidden flex">
                  <div
                    className="h-full bg-[#34d399] transition-all duration-300"
                    style={{ width: `${metrics.principalSharePercent}%` }}
                  />
                  <div
                    className="h-full bg-amber-300 transition-all duration-300"
                    style={{ width: `${100 - metrics.principalSharePercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-100/90">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#34d399]" />
                    {tr('Principal', 'அசல்', 'मूलधन')} ({metrics.principalSharePercent}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-300" />
                    {tr('Interest', 'வட்டி', 'ब्याज')} ({100 - metrics.principalSharePercent}%)
                  </span>
                </div>
              </div>

              {/* Breakdown Rows */}
              <div className="space-y-2.5 pt-3 border-t border-white/15 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-emerald-100/80">{tr('Base Plot Cost', 'அடிப்படை மனை விலை', 'मूल प्लॉट कीमत')}</span>
                  <span className="font-mono font-bold text-white">₹{metrics.basePlotCost.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-emerald-100/80">{tr('Down Payment', 'முன்பணம்', 'डाउन पेमेंट')}</span>
                  <span className="font-mono font-bold text-[#6ee7b7]">₹{metrics.downPayment.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-emerald-100/80">{tr('Loan Principal', 'கடன் தொகை', 'ऋण मूलधन')}</span>
                  <span className="font-mono font-bold text-white">₹{metrics.loanPrincipal.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-emerald-100/80">{tr('Total Interest', 'மொத்த வட்டி', 'कुल ब्याज')}</span>
                  <span className="font-mono font-bold text-amber-300">₹{metrics.totalInterest.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-white/15 text-sm font-extrabold">
                  <span>{tr('Plot cost used for this estimate', 'இந்த மதிப்பீட்டில் பயன்படுத்திய மனை விலை', 'इस अनुमान में प्रयुक्त प्लॉट मूल्य')}</span>
                  <span className="font-mono text-[#6ee7b7]">₹{metrics.basePlotCost.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            {/* Action Triggers */}
            <div className="space-y-2.5 pt-2">
              {onEnquireBudget && (
                <button
                  type="button"
                  disabled={metrics.basePlotCost <= 0}
                  onClick={() => onEnquireBudget(metrics.basePlotCost, selectedPlot)}
                  className="w-full py-3 px-4 rounded-xl bg-gold-gradient hover:brightness-105 text-white font-extrabold text-xs shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>{tr('Enquire With This Plot Budget', 'இந்த பட்ஜெட்டில் விசாரிக்க', 'इस बजट के साथ पूछताछ करें')}</span>
                </button>
              )}

              {onBookSiteVisit && (
                <button
                  type="button"
                  onClick={() => onBookSiteVisit(selectedPlot)}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-[#34d399]/40 text-[#6ee7b7] font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>{tr('Request a site visit', 'தளப்பார்வை கோரவும்', 'साइट विज़िट का अनुरोध करें')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
