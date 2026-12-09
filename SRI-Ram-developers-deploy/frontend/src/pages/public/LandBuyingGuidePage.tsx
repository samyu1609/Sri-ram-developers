import React from 'react';
import {
  FileCheck, ShieldAlert, CheckCircle2, AlertTriangle, ArrowRight,
  BookOpen, Scale, Award, FileSearch, Building2, HelpCircle
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Link } from 'react-router-dom';
import { useLanguage } from '@/context/LanguageContext';

export const LandBuyingGuidePage: React.FC = () => {
  const { t } = useLanguage();

  const documents = [
    {
      code: 'PATTA',
      name: 'Patta (பட்டா)',
      desc: 'Legal revenue document issued by the Tahsildar establishing the registered ownership and subdivision identity of the land parcel in the government revenue registry.',
    },
    {
      code: 'CHITTA',
      name: 'Chitta (சிட்டா)',
      desc: 'Revenue register extract providing classification of land (Nanjai / Punjai - wetland or dryland), extent of area in acres/cents, and annual land tax assessment.',
    },
    {
      code: 'ADANGAL',
      name: 'Adangal (அடங்கல்)',
      desc: 'Village administrative record maintained by the Village Administrative Officer (VAO) documenting historical crop records, land usage, tenancy, and seasonal cultivation entries.',
    },
    {
      code: 'EC',
      name: 'Encumbrance Certificate - EC (வில்லங்கச் சான்றிதழ்)',
      desc: 'Sub-Registrar record evidencing all registered financial transactions, mortgages, hypothecations, gift deeds, court attachments, or prior sales over a minimum period of 30 years.',
    },
    {
      code: 'FMB',
      name: 'Field Measurement Book - FMB Sketch (புல வரைபடம்)',
      desc: 'Government cadastral map depicting exact plot boundaries, survey numbers, subdivision lines, physical dimensions in links/meters, and neighbor coordinates.',
    },
    {
      code: 'PARENT_DEEDS',
      name: 'Parent Title Documents (மூலப் பத்திரங்கள்)',
      desc: 'Continuous chronological chain of title deeds dating back at least 30 to 45 years proving lawful and unbroken devolution of ownership to the current vendor.',
    },
    {
      code: 'SALE_DEED',
      name: 'Registered Sale Deed (கிரயப் பத்திரம்)',
      desc: 'The definitive conveyance deed executed between buyer and seller, stamped in compliance with the Indian Stamp Act and registered under the Registration Act 1908.',
    },
    {
      code: 'SURVEY_NUMBER',
      name: 'Survey Number & Subdivision Records',
      desc: 'Crucial verification ensuring that the survey number stated in the title deed matches the revenue subdivision in the online Tamil Nilam portal.',
    },
    {
      code: 'LAYOUT_APPROVAL',
      name: 'DTCP / CMDA Layout Approval Order',
      desc: 'Sanction letter confirming that the residential layout satisfies statutory road widths (min 30ft), Open Space Reservation (OSR) gifting to the local body, and stormwater drainage.',
    },
    {
      code: 'TAX_RECORDS',
      name: 'Property Tax & Land Revenue Receipts',
      desc: 'Up-to-date receipts confirming no arrears in municipal property tax, vacant land tax (VLT), or water charges.',
    },
  ];

  const legalSteps = [
    { num: '01', title: 'Collect 30-Year Certified Copies', text: 'Obtain certified copies of all registered deeds from the Sub-Registrar Office (SRO) for unbroken title trace.' },
    { num: '02', title: 'Independent Legal Audit by Qualified Property Advocate', text: 'Never rely solely on seller assurances. Commission an independent advocate to scrutinize minor rights, ancestral claims, partition deeds, and court encumbrances.' },
    { num: '03', title: 'Verify Government Online Revenue Portals', text: 'Cross-check Patta/Chitta extracts on the official Tamil Nadu "eservices.tn.gov.in" Tamil Nilam portal.' },
    { num: '04', title: 'Physical Demarcation & Boundary Pegging', text: 'Employ a government licensed surveyor to match physical field measurements with the FMB sketch.' },
    { num: '05', title: 'Drafting Sale Agreement & Advance Terms', text: 'Draft comprehensive agreement with clear timeline for title scrutiny, refund clauses in case of defect, and possession schedule.' },
    { num: '06', title: 'Registration & Immediate Patta Name Transfer', text: 'Execute registration at the jurisdictional Sub-Registrar Office and apply immediately for online Patta mutation.' },
  ];

  return (
    <div className="space-y-16 pb-24">
      {/* Hero Header */}
      <section className="bg-navy-gradient text-ivory-50 pt-16 pb-20 border-b border-emerald-500/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-xs font-semibold text-emerald-200 uppercase tracking-wider">
              <Scale className="w-4 h-4 text-emerald-300" />
              Buyer Protection & Institutional Legal Verification
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold leading-tight">
              {t('sec.buying_title')}
            </h1>
            <p className="text-sm sm:text-base text-ivory-300 leading-relaxed">
              {t('sec.buying_sub')} A step-by-step master guide to acquiring real estate with 100% legal safety and clean marketability in Tamil Nadu.
            </p>
          </div>
        </div>
      </section>

      {/* Critical Advocate Advice Box */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8">
        <div className="p-6 sm:p-8 rounded-3xl bg-midnight text-ivory-50 border-2 border-emerald-500/60 shadow-elevated flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 border border-emerald-500/40">
              <Scale className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-serif text-lg sm:text-xl font-bold text-ivory-50">
                Why You Must Consult a Qualified Property Lawyer Before Purchasing
              </h3>
              <p className="text-xs sm:text-sm text-ivory-300 leading-relaxed max-w-3xl">
                Land in Tamil Nadu is subject to complex inheritance succession laws, temple / Wakf land protections, ceiling limits, and unauthorized subdivision bans under Section 22-A of the Registration Act. 
                <strong> A qualified property lawyer independently traces 30-year parent titles, scrutinizes legal heir certificates, verifies court cases, and validates layout sanctions</strong>—protecting your hard-earned life savings from irreversible litigation.
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <Link to="/contact">
              <Button variant="gold" size="md">
                Talk to Legal Cell
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Key Land Documents Breakdown */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="max-w-2xl">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-midnight">
            Essential Land Documents Decoded
          </h2>
          <p className="text-xs sm:text-sm text-navy-600 mt-1">
            Every prospective buyer must demand, inspect, and verify the following 10 statutory documents prior to paying advance tokens.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {documents.map((doc) => (
            <div
              key={doc.code}
              className="bg-white p-6 rounded-2xl border border-navy-100 shadow-sm hover:border-emerald-300 transition-all space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold px-2.5 py-1 rounded bg-navy-100 text-midnight">
                  {doc.code}
                </span>
                <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Mandatory
                </span>
              </div>
              <h3 className="font-serif text-lg font-bold text-midnight">
                {doc.name}
              </h3>
              <p className="text-xs sm:text-sm text-navy-600 leading-relaxed">
                {doc.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 6 Sequential Purchase Steps */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="max-w-2xl">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-midnight">
            The 6-Step Safe Land Acquisition Process
          </h2>
          <p className="text-xs sm:text-sm text-navy-600 mt-1">
            Follow this disciplined legal workflow to guarantee an unchallengeable, clear-marketable title.
          </p>
        </div>

        <div className="space-y-4">
          {legalSteps.map((step) => (
            <div
              key={step.num}
              className="bg-white p-6 rounded-2xl border border-navy-100 shadow-sm flex flex-col sm:flex-row items-start sm:items-center gap-5 hover:border-emerald-300 transition-all"
            >
              <div className="w-12 h-12 rounded-xl bg-midnight text-emerald-300 font-serif text-lg font-bold flex items-center justify-center shrink-0">
                {step.num}
              </div>
              <div>
                <h3 className="font-serif text-base sm:text-lg font-bold text-midnight">
                  {step.title}
                </h3>
                <p className="text-xs sm:text-sm text-navy-600 mt-0.5 leading-relaxed">
                  {step.text}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Land Enquiry CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-50 rounded-3xl p-8 sm:p-12 text-ivory-50 border border-emerald-500/40 shadow-elevated flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl text-center md:text-left">
            <h3 className="font-serif text-2xl sm:text-3xl font-bold">
              Looking for 100% Legally Verified Plots?
            </h3>
            <p className="text-xs sm:text-sm text-ivory-300 leading-relaxed">
              Approval, title and registration status can differ by property. Review the specific published records for a property and seek independent legal advice before proceeding.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Link to="/properties">
              <Button variant="gold" size="lg" rightIcon={<ArrowRight className="w-4 h-4" />}>
                Explore Verified Plots
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

