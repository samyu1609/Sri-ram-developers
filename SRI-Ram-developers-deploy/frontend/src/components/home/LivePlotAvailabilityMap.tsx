import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Calculator,
  Calendar,
  Compass,
  Filter,
  MapPin,
  MessageSquare,
  Ruler,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { landApi, normalizePlotRecord } from '@/services/api';
import type { ShowcasePlot } from '@/data/homeContent';

interface LivePlotAvailabilityMapProps {
  onBookSiteVisit: (plot: ShowcasePlot) => void;
  onSelectForEmi?: (plot: ShowcasePlot) => void;
  onEnquirePlot?: (plot: ShowcasePlot) => void;
}

type StatusFilter = 'ALL' | 'AVAILABLE' | 'BLOCKED' | 'BOOKED_SOLD';
type FacingFilter = 'ALL' | 'NORTH' | 'EAST' | 'CORNER' | 'WEST' | 'SOUTH';
type SizeFilter = 'ALL' | 'SMALL' | 'MEDIUM' | 'LARGE';

const isCornerPlot = (plot: ShowcasePlot): boolean => {
  const num = (plot.plot_number || '').toLowerCase();
  const facing = (plot.facing_direction || '').toUpperCase();
  const desc = (plot.description || '').toLowerCase();
  return (
    num.includes('corner') ||
    desc.includes('corner') ||
    ['NORTH_EAST', 'SOUTH_EAST', 'NORTH_WEST', 'SOUTH_WEST'].includes(facing)
  );
};

const formatFacingLabel = (facing?: string): string => {
  const map: Record<string, string> = {
    NORTH: 'North',
    SOUTH: 'South',
    EAST: 'East',
    WEST: 'West',
    NORTH_EAST: 'North-East (Corner)',
    NORTH_WEST: 'North-West (Corner)',
    SOUTH_EAST: 'South-East (Corner)',
    SOUTH_WEST: 'South-West (Corner)',
  };
  return map[(facing || '').toUpperCase()] || facing || '—';
};

export const LivePlotAvailabilityMap: React.FC<LivePlotAvailabilityMapProps> = ({
  onBookSiteVisit,
  onSelectForEmi,
  onEnquirePlot,
}) => {
  const { language } = useLanguage();
  const isTa = language === 'ta';
  const isHi = language === 'hi';
  const tr = (en: string, ta: string, hi: string) => (isTa ? ta : isHi ? hi : en);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [facingFilter, setFacingFilter] = useState<FacingFilter>('ALL');
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>('ALL');
  const [layoutFilter, setLayoutFilter] = useState<string>('ALL');
  const [activePlot, setActivePlot] = useState<ShowcasePlot | null>(null);

  const {
    data: liveRes,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['livePlotAvailabilityMap'],
    queryFn: () => landApi.getLands({ limit: 100 }),
    retry: 1,
  });

  const apiPlots: ShowcasePlot[] = Array.isArray(liveRes?.data) ? liveRes.data : [];
  const allPlots = apiPlots;

  const layoutNames = useMemo(() => {
    return Array.from(new Set(allPlots.map((p) => p.layout_name).filter(Boolean)));
  }, [allPlots]);

  const counts = useMemo(() => {
    return {
      total: allPlots.length,
      available: allPlots.filter((p) => p.status === 'AVAILABLE').length,
      blocked: allPlots.filter((p) => p.status === 'BLOCKED').length,
      booked: allPlots.filter((p) => p.status === 'BOOKED' || p.status === 'REGISTERED').length,
    };
  }, [allPlots]);

  const filteredPlots = useMemo(() => {
    return allPlots.filter((plot) => {
      if (layoutFilter !== 'ALL' && plot.layout_name !== layoutFilter) return false;

      if (statusFilter === 'AVAILABLE' && plot.status !== 'AVAILABLE') return false;
      if (statusFilter === 'BLOCKED' && plot.status !== 'BLOCKED') return false;
      if (statusFilter === 'BOOKED_SOLD' && plot.status !== 'BOOKED' && plot.status !== 'REGISTERED') {
        return false;
      }

      const facing = (plot.facing_direction || '').toUpperCase();
      if (facingFilter === 'NORTH' && !facing.includes('NORTH')) return false;
      if (facingFilter === 'EAST' && !facing.includes('EAST')) return false;
      if (facingFilter === 'WEST' && !facing.includes('WEST')) return false;
      if (facingFilter === 'SOUTH' && !facing.includes('SOUTH')) return false;
      if (facingFilter === 'CORNER' && !isCornerPlot(plot)) return false;

      const sqft = Number(plot.area_sqft || plot.total_area_sqft || 0);
      if (sizeFilter === 'SMALL' && sqft > 1200) return false;
      if (sizeFilter === 'MEDIUM' && (sqft <= 1200 || sqft > 2000)) return false;
      if (sizeFilter === 'LARGE' && sqft <= 2000) return false;

      return true;
    });
  }, [allPlots, layoutFilter, statusFilter, facingFilter, sizeFilter]);

  const getStatusBadgeClasses = (status: string) => {
    if (status === 'AVAILABLE') {
      return {
        card: 'bg-emerald-50/90 border-emerald-400 hover:border-[#1b5e20] hover:shadow-[0_12px_28px_rgba(27,94,32,0.16)]',
        pill: 'bg-[#1b5e20] text-[#6ee7b7]',
        dot: 'bg-emerald-500',
        label: tr('Available', 'விற்பனைக்கு', 'उपलब्ध'),
      };
    }
    if (status === 'BLOCKED') {
      return {
        card: 'bg-amber-50/90 border-amber-400 hover:border-amber-600 hover:shadow-md',
        pill: 'bg-amber-500 text-slate-950',
        dot: 'bg-amber-500',
        label: tr('Blocked', 'தற்காலிக ஒதுக்கீடு', 'ब्लॉक्ड'),
      };
    }
    return {
      card: 'bg-rose-50/90 border-rose-300 hover:border-rose-500 hover:shadow-md',
      pill: 'bg-rose-600 text-white',
      dot: 'bg-rose-600',
      label: status === 'REGISTERED' ? tr('Registered', 'பத்திரப்பதிவு முடிந்தது', 'पंजीकृत') : tr('Booked / Sold', 'முன்பதிவானது', 'बुक / विक्रय'),
    };
  };

  const activeCost = activePlot
    ? Number(activePlot.total_price ?? activePlot.total_valuation ?? 0)
    : 0;
  const activeArea = activePlot
    ? Number(activePlot.area_sqft ?? activePlot.total_area_sqft ?? 0)
    : 0;
  const activeRate = activePlot?.price_per_sqft;

  return (
    <section
      id="live-plot-map"
      className="py-20 bg-[#f8faf7] border-y border-emerald-900/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-100/80 border border-emerald-200 text-[11px] font-bold uppercase tracking-[0.15em] text-[#1b5e20]">
              <MapPin className="w-3.5 h-3.5 text-[#059669]" />
              {tr('Interactive Masterplan Grid', 'நேரடி மனைப் பிரிவு வரைபடம்', 'इंटरैक्टिव लाइव प्लॉट मानचित्र')}
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-extrabold text-[#042017] leading-tight">
              {tr(
                'Live Plot Availability Map',
                'நேரடி மனை இருப்பு & வரைபடப் பார்வை',
                'लाइव प्लॉट उपलब्धता मानचित्र'
              )}
            </h2>
            <p className="text-sm text-slate-600 font-normal leading-relaxed">
              {tr(
                'Filter plots by recorded booking status, facing and area. Select a plot to review the details available in its property record.',
                'பதிவுசெய்யப்பட்ட முன்பதிவு நிலை, திசை, பரப்பளவு அடிப்படையில் மனைகளைத் தேர்ந்தெடுக்கவும். சொத்து பதிவில் உள்ள விவரங்களைப் பார்க்க மனையைத் தேர்வு செய்யவும்.',
                'दर्ज बुकिंग स्थिति, दिशा और क्षेत्रफल के अनुसार प्लॉट फ़िल्टर करें। संपत्ति रिकॉर्ड में उपलब्ध विवरण देखने के लिए प्लॉट चुनें।'
              )}
            </p>
          </div>

          {/* Live Status Legend */}
          <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-[#1b5e20]">
              <span className="w-3 h-3 rounded bg-emerald-500 inline-block" />
              {tr('Available', 'கிடைப்பவை', 'उपलब्ध')} ({counts.available})
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-800">
              <span className="w-3 h-3 rounded bg-amber-500 inline-block" />
              {tr('Blocked', 'ஒதுக்கப்பட்டது', 'ब्लॉक्ड')} ({counts.blocked})
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-800">
              <span className="w-3 h-3 rounded bg-rose-600 inline-block" />
              {tr('Booked / Sold', 'விற்பனையானது', 'बुक / विक्रय')} ({counts.booked})
            </span>
          </div>
        </div>

        {/* Multi-Facet Filter Bar */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-emerald-900/12 shadow-[0_8px_28px_rgba(4,32,23,0.05)] space-y-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#042017]">
            <Filter className="w-4 h-4 text-[#10b981]" />
            <span>{tr('Filter Plots', 'மனைகளை வடிகட்டு', 'प्लॉट फ़िल्टर')}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* Status Filter */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">
                {tr('Plot Status', 'மனை நிலை', 'प्लॉट स्थिति')}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'ALL', label: tr('All', 'அனைத்தும்', 'सभी') },
                  { id: 'AVAILABLE', label: tr('Available', 'கிடைப்பவை', 'उपलब्ध') },
                  { id: 'BLOCKED', label: tr('Blocked', 'ஒதுக்கீடு', 'ब्लॉक्ड') },
                  { id: 'BOOKED_SOLD', label: tr('Booked/Sold', 'விற்பனை', 'बुक/विक्रय') },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id as StatusFilter)}
                    className={`px-2.5 py-2 rounded-xl font-bold transition-all cursor-pointer border ${
                      statusFilter === opt.id
                        ? 'bg-[#042017] text-[#6ee7b7] border-[#042017] shadow-xs'
                        : 'bg-[#f8faf7] text-slate-700 border-slate-200 hover:border-emerald-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Facing Filter */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">
                {tr('Facing Direction', 'திசை / கார்னர்', 'दिशा / कॉर्नर')}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'ALL', label: tr('All Facings', 'அனைத்தும்', 'सभी') },
                  { id: 'NORTH', label: tr('North', 'வடக்கு', 'उत्तर') },
                  { id: 'EAST', label: tr('East', 'கிழக்கு', 'पूर्व') },
                  { id: 'CORNER', label: tr('Corner', 'கார்னர்', 'कॉर्नर') },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFacingFilter(opt.id as FacingFilter)}
                    className={`px-2.5 py-2 rounded-xl font-bold transition-all cursor-pointer border ${
                      facingFilter === opt.id
                        ? 'bg-[#1b5e20] text-white border-[#1b5e20] shadow-xs'
                        : 'bg-[#f8faf7] text-slate-700 border-slate-200 hover:border-emerald-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sq.Ft Size Filter */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">
                {tr('Plot Size (Sq.Ft)', 'மனை அளவு (ச.அடி)', 'प्लॉट आकार (वर्ग फुट)')}
              </label>
              <select
                value={sizeFilter}
                onChange={(e) => setSizeFilter(e.target.value as SizeFilter)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-[#f8faf7] text-xs font-bold text-slate-900 focus:border-[#1b5e20] outline-none"
              >
                <option value="ALL">{tr('All Sizes', 'அனைத்து அளவுகள்', 'सभी आकार')}</option>
                <option value="SMALL">{tr('Up to 1,200 Sq.Ft', '1,200 ச.அடி வரை', '1,200 वर्ग फुट तक')}</option>
                <option value="MEDIUM">{tr('1,201 – 2,000 Sq.Ft', '1,201 – 2,000 ச.அடி', '1,201 – 2,000 वर्ग फुट')}</option>
                <option value="LARGE">{tr('2,001+ Sq.Ft (Villa / Farm)', '2,001+ ச.அடி (பண்ணை/வில்லா)', '2,001+ वर्ग फुट (विला/फार्म)')}</option>
              </select>
            </div>

            {/* Layout Filter */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">
                {tr('Sanctioned Layout', 'மனைப் பிரிவு', 'स्वीकृत लेआउट')}
              </label>
              <select
                value={layoutFilter}
                onChange={(e) => setLayoutFilter(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-[#f8faf7] text-xs font-bold text-slate-900 focus:border-[#1b5e20] outline-none"
              >
                <option value="ALL">{tr('All Layouts', 'அனைத்து மனைப்பிரிவுகள்', 'सभी लेआउट')} ({allPlots.length})</option>
                {layoutNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Masterplan Blueprint Frame */}
        <div className="bg-white rounded-3xl p-5 sm:p-8 border border-emerald-900/15 shadow-[0_16px_44px_rgba(4,32,23,0.08)] space-y-5">
          {/* Top Masterplan Compass & Avenue Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-3 text-xs font-bold text-[#042017]">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#042017] text-[#6ee7b7]">
                <Compass className="w-4 h-4" />
                <span>N ↑</span>
              </span>
              <span>
                {tr(
                  `Showing ${filteredPlots.length} of ${allPlots.length} Demarcated Plots`,
                  `${allPlots.length} மனைகளில் ${filteredPlots.length} காட்டப்படுகின்றன`,
                  `${allPlots.length} में से ${filteredPlots.length} प्लॉट दिखाए जा रहे हैं`
                )}
              </span>
            </div>

            <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-2">
              <Ruler className="w-3.5 h-3.5 text-[#10b981]" />
              <span>30ft &amp; 40ft Bituminous Approach Roads • Clear Survey Boundaries</span>
            </div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="h-36 rounded-2xl bg-slate-100 animate-pulse border border-slate-200" />
              ))}
            </div>
          ) : filteredPlots.length === 0 ? (
            <div className="py-12 text-center space-y-3 bg-[#f8faf7] rounded-2xl border border-dashed border-slate-300">
              <MapPin className="w-8 h-8 text-[#10b981] mx-auto" />
              <div className="font-serif text-lg font-bold text-[#042017]">
                {tr('No plots match the selected filters', 'தேர்ந்தெடுத்த வடிப்பான்களுக்கு மனைகள் இல்லை', 'चयनित फ़िल्टर से कोई प्लॉट नहीं मिला')}
              </div>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('ALL');
                  setFacingFilter('ALL');
                  setSizeFilter('ALL');
                  setLayoutFilter('ALL');
                }}
                className="px-4 py-2 rounded-xl bg-[#1b5e20] text-white text-xs font-bold cursor-pointer hover:bg-[#064e3b]"
              >
                {tr('Reset Filters', 'மீட்டமை', 'फ़िल्टर रीसेट करें')}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Road Schematic Corridor Strip */}
              <div className="w-full py-1.5 px-4 rounded-xl bg-slate-800 text-slate-200 text-[10px] font-mono uppercase tracking-[0.2em] flex items-center justify-between">
                <span>40 FT MAIN BITUMINOUS AVENUE ROAD</span>
                <span>• STREETLIGHT &amp; DRAINAGE LINE •</span>
              </div>

              {/* Interactive Plot Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredPlots.map((plot) => {
                  const badge = getStatusBadgeClasses(plot.status);
                  const sqft = Number(plot.area_sqft ?? plot.total_area_sqft ?? 0);
                  const rate = Number(plot.price_per_sqft ?? 0);
                  const total = Number(plot.total_price ?? plot.total_valuation ?? sqft * rate);
                  const corner = isCornerPlot(plot);

                  return (
                    <button
                      key={plot.id}
                      type="button"
                      onClick={() => setActivePlot(plot)}
                      className={`group text-left rounded-2xl border-2 p-4 transition-all duration-200 cursor-pointer flex flex-col justify-between gap-3 ${badge.card}`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-extrabold text-[#042017] group-hover:text-[#1b5e20]">
                            {plot.plot_number}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide ${badge.pill}`}>
                            {badge.label}
                          </span>
                        </div>

                        <div className="text-[11px] font-semibold text-slate-600 line-clamp-1">
                          {plot.layout_name}
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <span className="px-2 py-0.5 rounded bg-white/90 border border-slate-200 text-[10px] font-bold text-slate-800">
                            {sqft.toLocaleString('en-IN')} Sq.Ft
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white/90 border border-slate-200 text-[10px] font-bold text-[#1b5e20]">
                            {formatFacingLabel(plot.facing_direction)}
                          </span>
                          {corner && (
                            <span className="px-2 py-0.5 rounded bg-emerald-900 text-[#6ee7b7] text-[10px] font-extrabold">
                              CORNER
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-300/60 flex items-end justify-between">
                        <div>
                          <div className="font-serif text-base font-extrabold text-[#042017]">
                            ₹{total.toLocaleString('en-IN')}
                          </div>
                          <div className="text-[10px] font-mono text-slate-600">
                            ₹{rate.toLocaleString('en-IN')} / Sq.Ft • {plot.road_width_ft}ft Rd
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-[#1b5e20] group-hover:underline">
                          {tr('Inspect →', 'விபரம் →', 'देखें →')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Plot Details & Stamp Duty Side Drawer */}
      {activePlot && (
        <div
          onClick={() => setActivePlot(null)}
          className="fixed inset-0 z-50 flex justify-end bg-emerald-950/75 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-lg h-full shadow-2xl border-l border-emerald-200 overflow-hidden flex flex-col"
          >
            {/* Dark Forest Emerald Modal Header */}
            <div className="bg-gradient-to-br from-[#064e3b] via-[#043426] to-[#042017] text-white p-6 flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-white/15 border border-[#34d399]/40 text-[10px] font-bold uppercase tracking-wider text-[#6ee7b7]">
                    {activePlot.status}
                  </span>
                  <span className="text-[11px] font-mono text-emerald-200/90">
                    DTCP: {activePlot.dtcp_approval_number}
                  </span>
                </div>
                <h3 className="font-serif text-2xl font-extrabold text-white">
                  {activePlot.plot_number}
                </h3>
                <p className="text-xs text-emerald-100/85">
                  {activePlot.layout_name} • {activePlot.village || activePlot.city}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePlot(null)}
                aria-label="Close plot details"
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-5 overflow-y-auto text-xs sm:text-sm">
              {/* Primary Spec Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-[#f8faf7] border border-slate-200">
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 block font-bold">
                    {tr('Plot No.', 'மனை எண்', 'प्लॉट नंबर')}
                  </span>
                  <span className="font-mono font-extrabold text-[#042017] mt-0.5 block">
                    {activePlot.plot_number}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#f8faf7] border border-slate-200">
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 block font-bold">
                    {tr('Survey No.', 'சர்வே எண்', 'सर्वे नंबर')}
                  </span>
                  <span className="font-mono font-extrabold text-[#042017] mt-0.5 block">
                    {activePlot.survey_number || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#f8faf7] border border-slate-200">
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 block font-bold">
                    {tr('Area (Sq.Ft)', 'பரப்பளவு', 'क्षेत्रफल')}
                  </span>
                  <span className="font-extrabold text-[#042017] mt-0.5 block">
                    {activeArea.toLocaleString('en-IN')} Sq.Ft ({(activeArea / 435.6).toFixed(2)} Cent)
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#f8faf7] border border-slate-200">
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 block font-bold">
                    {tr('Facing & Road', 'திசை & சாலை', 'दिशा व सड़क')}
                  </span>
                  <span className="font-bold text-[#1b5e20] mt-0.5 block">
                    {formatFacingLabel(activePlot.facing_direction)}{activePlot.road_width_ft != null ? ` • ${activePlot.road_width_ft}ft` : ''}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#f8faf7] border border-slate-200">
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 block font-bold">
                    {tr('Price / Sq.Ft', 'ஒரு ச.அடி விலை', 'दर / वर्ग फुट')}
                  </span>
                  <span className="font-mono font-extrabold text-[#042017] mt-0.5 block">
                    {activeRate != null ? `₹${Number(activeRate).toLocaleString('en-IN')}` : '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] uppercase tracking-wider text-[#1b5e20] block font-bold">
                    {tr('Total Cost', 'மொத்த மனை விலை', 'कुल प्लॉट मूल्य')}
                  </span>
                  <span className="font-serif text-base font-extrabold text-[#042017] mt-0.5 block">
                    {activePlot.total_price != null || activePlot.total_valuation != null ? `₹${activeCost.toLocaleString('en-IN')}` : '—'}
                  </span>
                </div>
              </div>

              <p className="rounded-2xl bg-[#f8faf7] border border-emerald-900/15 p-4 text-xs leading-relaxed text-slate-700">
                {tr('Stamp duty and registration charges vary with current government schedules and property records. Confirm the applicable amount with the relevant Sub-Registrar.', 'முத்திரைத் தீர்வையும் பதிவு கட்டணமும் தற்போதைய அரசு விகிதங்கள் மற்றும் சொத்து பதிவுகளின் அடிப்படையில் மாறும். சார்பதிவாளர் அலுவலகத்தில் உறுதிசெய்யவும்.', 'स्टाम्प शुल्क और पंजीकरण शुल्क सरकारी दरों और संपत्ति रिकॉर्ड के अनुसार बदलते हैं। संबंधित उप-पंजीयक कार्यालय से पुष्टि करें।')}
              </p>

              {activePlot.boundaries && (
                <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-700">
                  <strong className="text-[#042017] block mb-0.5">
                    {tr('Boundary Schedule:', 'எல்லை விவரங்கள்:', 'सीमा विवरण:')}
                  </strong>
                  <span>{activePlot.boundaries}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const chosen = activePlot;
                    setActivePlot(null);
                    onBookSiteVisit(chosen);
                  }}
                  className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-[#1b5e20] to-[#064e3b] hover:brightness-110 text-white font-bold text-xs shadow-md transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Calendar className="w-4 h-4 text-[#6ee7b7]" />
                  <span>{tr('Request a site visit', 'தளப்பார்வை கோரவும்', 'साइट विज़िट का अनुरोध करें')}</span>
                </button>

                {onSelectForEmi && (
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = activePlot;
                      setActivePlot(null);
                      onSelectForEmi(chosen);
                    }}
                    className="py-3 px-4 rounded-xl bg-[#ecfdf5] hover:bg-emerald-100 text-[#064e3b] border border-[#34d399]/50 font-bold text-xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Calculator className="w-4 h-4" />
                    <span>{tr('Calculate EMI', 'EMI கணக்கிடு', 'EMI कैलकुलेट')}</span>
                  </button>
                )}

                {onEnquirePlot && (
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = activePlot;
                      setActivePlot(null);
                      onEnquirePlot(chosen);
                    }}
                    className="py-3 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold text-xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4 text-[#1b5e20]" />
                    <span>{tr('Enquire Now', 'விசாரணை', 'पूछताछ')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
