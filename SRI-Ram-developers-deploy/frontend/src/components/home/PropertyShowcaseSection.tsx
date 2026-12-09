import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Calendar, Droplets, MapPin, ShieldCheck, Zap
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { type ShowcasePlot } from '@/data/homeContent';

interface PropertyShowcaseSectionProps {
  plots: any[];
  isLoading: boolean;
  onReserveClick: (plot: any) => void;
  onVisitClick: (plot: any) => void;
  onEnquireClick: (plot: any) => void;
}

export const PropertyShowcaseSection: React.FC<PropertyShowcaseSectionProps> = ({
  plots,
  isLoading,
  onReserveClick,
  onVisitClick,
  onEnquireClick,
}) => {
  const { t, language } = useLanguage();
  const isTa = language === 'ta';

  const displayPlots: ShowcasePlot[] = Array.isArray(plots) ? plots.slice(0, 6) : [];

  return (
    <section
      id="featured-plots"
      className="relative py-20 bg-gradient-to-b from-[#064e3b] via-[#053e2f] to-[#042017] text-white overflow-hidden"
    >
      {/* Subtle top hairline & ambient glow */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#34d399]/60 to-transparent" />
      <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-[#34d399]/10 blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Centered Luxury Header (matching reference site .bb-prop__header) */}
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
          <span className="inline-block px-4 py-1.5 rounded-full bg-white/10 border border-[#34d399]/40 text-[11px] font-bold uppercase tracking-[0.18em] text-[#6ee7b7]">
            {isTa ? 'விற்பனைக்கு உள்ள மனைகள்' : (language === 'hi' ? 'लाइव प्लॉट पोर्टफ़ोलियो' : 'Live Plotted Portfolio')}
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-[2.6rem] font-bold text-white leading-tight">
            {t('sec.plots_title')}
          </h2>
          <p className="text-sm sm:text-base text-emerald-100/85 font-normal leading-relaxed">
            {t('sec.plots_sub')}
          </p>
          <div className="w-16 h-[3px] mx-auto rounded-full bg-gradient-to-r from-[#6ee7b7] via-[#34d399] to-emerald-400 pt-0.5" />
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-2xl bg-white/10 border border-white/15 h-[440px] animate-pulse"
              />
            ))}
          </div>
        ) : displayPlots.length === 0 ? (
          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-[#34d399]/30 p-12 text-center max-w-2xl mx-auto">
            <MapPin className="w-10 h-10 text-[#6ee7b7] mx-auto mb-3 opacity-85" />
            <h3 className="font-serif text-xl font-bold text-white">
              {isTa
                ? 'தற்போது வெளியிடப்பட்ட மனைகள் எதுவும் இல்லை'
                : language === 'hi'
                ? 'फ़िलहाल कोई प्रकाशित प्लॉट उपलब्ध नहीं है'
                : 'No Live Plots Published Yet'}
            </h3>
            <p className="text-sm text-emerald-100/80 mt-2 leading-relaxed">
              {isTa
                ? 'நிர்வாகி புதிய நிலப் பதிவுகளைச் சேர்க்கும்போது அவை இங்கே நேரடியாகத் தோன்றும்.'
                : language === 'hi'
                ? 'नए स्वीकृत प्लॉट जोड़ते ही वे यहाँ लाइव दिखाई देंगे।'
                : 'Property records will appear here when published in the land inventory.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {displayPlots.map((plot) => {
              const title = plot.layout_name || plot.project_name || (isTa ? 'வெளியிடப்பட்ட சொத்து' : language === 'hi' ? 'प्रकाशित संपत्ति' : 'Published property');
              const plotNumber = plot.plot_number || '';
              const areaSqFt = Number(plot.total_area_sqft || plot.area_sqft || 0);
              const pricePerSqFt = Number(plot.price_per_sqft || 0);
              const valuation = Number(plot.total_valuation || plot.price_inr || plot.total_price || 0);
              const roadWidth = Number(plot.road_width_ft || plot.road_access_width_ft || 0);
              const locationLabel = [plot.location, plot.city].filter(Boolean).join(', ');
              const imageUrl = plot.site_photo_url;
              const isAvailable = (plot.status || '').toUpperCase() === 'AVAILABLE';
              const isFarm = title.toLowerCase().includes('agro') || title.toLowerCase().includes('farm');

              return (
                <article
                  key={plot.id}
                  className="bg-white text-slate-900 rounded-2xl overflow-hidden shadow-[0_14px_40px_rgba(0,0,0,0.28)] border border-emerald-200/30 flex flex-col group hover:-translate-y-1.5 transition-all duration-300"
                >
                  {/* 16:10 Media Card Top */}
                  <div className="relative aspect-[16/10] overflow-hidden bg-emerald-950">
                    {imageUrl ? <img src={imageUrl} alt={`${title}${plotNumber ? ` - ${plotNumber}` : ''}`} loading="lazy" decoding="async" className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105" /> : <div className="flex h-full items-center justify-center bg-gradient-to-br from-[#064e3b] to-[#022c22] text-center text-sm text-emerald-100/80">{language === 'ta' ? 'படம் வெளியிடப்படவில்லை' : language === 'hi' ? 'तस्वीर प्रकाशित नहीं है' : 'No property image published'}</div>}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#042017]/80 via-[#042017]/15 to-transparent pointer-events-none" />

                    {/* Top-left Status Badge */}
                    <span
                      className={`absolute top-3 left-3 px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wider shadow-md ${
                        isAvailable
                          ? 'bg-gradient-to-r from-[#6ee7b7] to-[#34d399] text-[#042017]'
                          : 'bg-amber-500 text-slate-950'
                      }`}
                    >
                      {isAvailable
                        ? isTa
                          ? 'விற்பனைக்கு'
                          : (language === 'hi' ? 'उपलब्ध' : 'Available')
                        : plot.status}
                    </span>

                    {/* Top-right Category Glass Badge */}
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-white/90 backdrop-blur-md text-[#042017] text-[10px] font-bold shadow-sm">
                      {isFarm
                        ? isTa
                          ? 'பண்ணை மனைகள்'
                          : (language === 'hi' ? 'कृषि और फार्म प्लॉट' : 'Agro & Farm Plots')
                        : isTa
                        ? 'குடியிருப்பு மனை'
                        : (language === 'hi' ? 'आवासीय प्लॉट' : 'Residential Plots')}
                    </span>

                    {/* Bottom-left RERA/DTCP Shield Overlay */}
                    <div className="absolute bottom-2.5 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#042017]/85 backdrop-blur-md border border-[#34d399]/40 text-[10px] font-semibold text-[#6ee7b7]">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>
                        {plot.dtcp_approval_number
                          ? `DTCP • ${plot.dtcp_approval_number}`
                          : 'View published property documents'}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-[#1b5e20] border border-emerald-200">
                      {plotNumber || (language === 'ta' ? 'குறிப்பிடப்படவில்லை' : language === 'hi' ? 'उल्लेख नहीं' : 'Reference not provided')}
                        </span>
                      </div>

                      <h3 className="font-serif text-lg font-bold text-slate-950 group-hover:text-[#1b5e20] transition-colors leading-snug">
                        {title}
                      </h3>

                      {locationLabel && <p className="text-xs text-slate-600 flex items-start gap-1.5 font-normal">
                        <MapPin className="w-3.5 h-3.5 text-[#34d399] shrink-0 mt-0.5" />
                        <span className="line-clamp-1">{locationLabel}</span>
                      </p>}

                      {plot.description && (
                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed font-normal pt-0.5">
                          {plot.description}
                        </p>
                      )}
                    </div>

                    {/* Specs + Facilities */}
                    <div className="space-y-3 pt-3 border-t border-slate-100">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2 rounded-lg bg-[#f8faf7] border border-slate-200/70">
                          <span className="text-[10px] uppercase tracking-wider text-slate-500 block">
                            {isTa ? 'பரப்பளவு' : (language === 'hi' ? 'प्लॉट क्षेत्रफल' : 'Plot Area')}
                          </span>
                          <span className="font-bold text-slate-900">
                            {areaSqFt > 0 ? `${areaSqFt.toLocaleString('en-IN')} Sq.Ft` : '—'}
                          </span>
                        </div>
                        {roadWidth > 0 && <div className="p-2 rounded-lg bg-[#f8faf7] border border-slate-200/70">
                          <span className="text-[10px] uppercase tracking-wider text-slate-500 block">
                            {isTa ? 'சாலை அகலம்' : (language === 'hi' ? 'तारकोल सड़क' : 'Tar Road')}
                          </span>
                          <span className="font-bold text-slate-900">{roadWidth} Ft Wide</span>
                        </div>}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-500 block">
                            {isTa ? 'மொத்த மதிப்பு' : (language === 'hi' ? 'कुल मूल्यांकन' : 'Total Valuation')}
                          </span>
                          <div className="font-serif text-xl font-extrabold text-[#042017]">
                            {valuation > 0
                              ? `₹${valuation.toLocaleString('en-IN')}`
                              : (isTa ? 'விலை விவரங்களுக்கு தொடர்புகொள்ளவும்' : language === 'hi' ? 'मूल्य के लिए संपर्क करें' : 'Contact for pricing')}
                          </div>
                          <span className="text-[11px] font-mono text-slate-500">
                            {pricePerSqFt > 0 ? `₹${pricePerSqFt.toLocaleString('en-IN')} / Sq.Ft` : (isTa ? 'விலை / ச.அடி கிடைக்கவில்லை' : language === 'hi' ? 'दर उपलब्ध नहीं' : 'Rate unavailable')}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                          {plot.water_facility === true && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <Droplets className="w-3 h-3" />
                              {isTa ? 'நீர்' : (language === 'hi' ? 'पानी' : 'Water')}
                            </span>
                          )}
                          {plot.electricity_facility === true && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                              <Zap className="w-3 h-3" />
                              EB
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3-Action Card Footer (matching reference .bb-prop__card-footer) */}
                  <div className="px-5 py-3.5 bg-[#f8faf7] border-t border-slate-200/80 flex items-center gap-2">
                    <button
                      onClick={() => onReserveClick(plot)}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-[#1b5e20] hover:bg-[#064e3b] text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <span>{t('plot.reserve_btn')}</span>
                    </button>

                    <button type="button" onClick={() => onEnquireClick(plot)} className="flex-1 rounded-xl border border-emerald-800/25 px-3 py-2.5 text-xs font-bold text-[#064e3b] transition hover:bg-emerald-50" aria-label={language === 'ta' ? 'இந்த சொத்தைப் பற்றி விசாரிக்கவும்' : language === 'hi' ? 'इस संपत्ति के बारे में पूछें' : 'Enquire about this property'}>
                      {language === 'ta' ? 'விசாரிக்க' : language === 'hi' ? 'पूछताछ' : 'Enquire'}
                    </button>

                    <button
                      onClick={() => onVisitClick(plot)}
                      aria-label="Schedule Site Visit"
                      title={isTa ? 'தளப்பார்வை கோரவும்' : (language === 'hi' ? 'साइट विज़िट का अनुरोध करें' : 'Request a site visit')}
                      className="w-10 h-10 rounded-xl bg-[#ecfdf5] hover:bg-[#34d399] text-[#047857] hover:text-[#042017] border border-[#34d399]/45 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Calendar className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* View All Properties Outlined Gold CTA */}
        <div className="mt-10 sm:mt-12 text-center">
          <Link
            to="/properties"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl border-2 border-[#34d399]/70 text-[#6ee7b7] hover:bg-[#34d399] hover:text-[#042017] font-bold text-xs sm:text-sm tracking-wide transition-all hover:-translate-y-0.5 text-center"
          >
            <span>
              {isTa
                ? `அனைத்து மனைகளையும் பார்க்க (${displayPlots.length})`
                : (language === 'hi' ? `सभी संपत्तियाँ और इंटरैक्टिव लेआउट मानचित्र देखें` : `View All Properties & Interactive Layout Map`)}
            </span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
};
