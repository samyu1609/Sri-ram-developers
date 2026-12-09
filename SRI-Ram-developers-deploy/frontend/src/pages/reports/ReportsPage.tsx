import React, { useState, useEffect, useMemo } from 'react';
import {
  FileBarChart,
  Users,
  TrendingUp,
  Coins,
  Building2,
  GitFork,
  Award,
  Map,
  CreditCard,
  RefreshCw,
} from 'lucide-react';
import {
  PageShell,
  ModuleBanner,
  FilterBar,
  FilterDate,
  DataTable,
  DataColumn,
  Pagination,
  Button,
  usePt,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '@/components/enterprise';
import { reportService, ReportType } from '@/services/reportService';
import { useToast } from '@/context/ToastContext';
import { useErpLang } from '@/utils/erpI18n';
import { reportCellValue, reportColumnLabel } from './reportLabels';

type Tri = { en: string; ta: string; hi: string };

const REPORT_TYPES: Array<{
  type: ReportType;
  label: Tri;
  desc: Tri;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: 'customer', icon: Users,
    label: { en: 'Customer Registry', ta: 'வாடிக்கையாளர் பதிவேடு', hi: 'ग्राहक रजिस्टर' },
    desc: { en: 'All members, tiers & KYC standing', ta: 'அனைத்து உறுப்பினர்கள், நிலைகள் & KYC நிலை', hi: 'सभी सदस्य, स्तर व KYC स्थिति' } },
  { type: 'investment', icon: TrendingUp,
    label: { en: 'Investment Capital', ta: 'முதலீட்டு மூலதனம்', hi: 'निवेश पूंजी' },
    desc: { en: 'Share subscriptions & plot bookings', ta: 'பங்கு சந்தாக்கள் & மனை முன்பதிவுகள்', hi: 'शेयर सदस्यता व प्लॉट बुकिंग' } },
  { type: 'commission', icon: Coins,
    label: { en: 'Sample Commissions', ta: 'மாதிரி கமிஷன்கள்', hi: 'नमूना कमीशन' },
    desc: { en: 'Sample bonus ledger & TDS entries', ta: 'மாதிரி போனஸ் பேரேடு & TDS பதிவுகள்', hi: 'नमूना बोनस बही व TDS प्रविष्टियाँ' } },
  { type: 'earnings' as ReportType, icon: Building2,
    label: { en: 'Corporate Earnings', ta: 'நிறுவன வருவாய்', hi: 'कॉर्पोरेट आय' },
    desc: { en: 'Monthly revenue vs. retained net', ta: 'மாத வருவாய் vs. நிகர மீதம்', hi: 'मासिक राजस्व बनाम शुद्ध बचत' } },
  { type: 'team' as ReportType, icon: GitFork,
    label: { en: 'Binary Team Matrix', ta: 'பைனரி குழு அட்டவணை', hi: 'बाइनरी टीम मैट्रिक्स' },
    desc: { en: '7-level 1:2 slot occupancy fill rates', ta: '7 நிலை 1:2 இடங்கள் நிரம்பிய விகிதம்', hi: '7-स्तरीय 1:2 स्लॉट भराव दर' } },
  { type: 'level' as ReportType, icon: Award,
    label: { en: 'Level Projections', ta: 'நிலை முன்னறிவிப்புகள்', hi: 'स्तर अनुमान' },
    desc: { en: '7-tier 35% land & 65% cash schedule', ta: '7 அடுக்கு 35% நிலம் & 65% ரொக்க அட்டவணை', hi: '7-स्तरीय 35% भूमि व 65% नकद अनुसूची' } },
  { type: 'land', icon: Map,
    label: { en: 'Land & Plot Stock', ta: 'நிலம் & மனை இருப்பு', hi: 'भूमि व प्लॉट स्टॉक' },
    desc: { en: 'Township plot inventory & allotments', ta: 'டவுன்ஷிப் மனை இருப்பு & ஒதுக்கீடுகள்', hi: 'टाउनशिप प्लॉट इन्वेंटरी व आवंटन' } },
  { type: 'payment', icon: CreditCard,
    label: { en: 'Inward Payments', ta: 'பெறப்பட்ட கட்டணங்கள்', hi: 'प्राप्त भुगतान' },
    desc: { en: 'UTR receipts & verification ledger', ta: 'UTR ரசீதுகள் & சரிபார்ப்பு பேரேடு', hi: 'UTR रसीदें व सत्यापन बही' } },
];

export const ReportsPage: React.FC = () => {
  const { pt } = usePt();
  const { L, language, statusLabel, stageLabel, methodLabel } = useErpLang();
  const tri = (t: Tri) => (language === 'ta' ? t.ta : language === 'hi' ? t.hi : t.en);
  const toast = useToast();
  const [selectedType, setSelectedType] = useState<ReportType>('customer');
  const [startDate, setStartDate] = useState('2026-01-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(true);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [reportMode, setReportMode] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const generateReport = async (type = selectedType) => {
    setLoading(true);
    const data = await reportService.generateReportData({
      type,
      startDate,
      endDate,
    });
    setRows(data);
    setPage(1);
    setLoading(false);
  };

  useEffect(() => {
    generateReport(selectedType);
  }, [selectedType]);

  const activeMeta = REPORT_TYPES.find((r) => r.type === selectedType) || REPORT_TYPES[0];
  const activeLabel = tri(activeMeta.label);
  const activeDesc = tri(activeMeta.desc);

  const displayCell = (col: string, val: unknown): string => {
    if (val === null || val === undefined || val === '') return '—';
    if (col === 'Status' || col === 'KYCStatus' || col === 'ProfileStatus') return statusLabel(String(val));
    if (col === 'Stage') return stageLabel(String(val));
    if (col === 'Method') return methodLabel(String(val));
    return reportCellValue(val, language);
  };
  const rawColumns = useMemo(() => (rows.length > 0 ? Object.keys(rows[0]) : []), [rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q))
    );
  }, [rows, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const exportRows: Array<Array<string | number>> = filteredRows.map((row) =>
    rawColumns.map((col) => {
      const val = row[col];
      return typeof val === 'number' ? val : displayCell(col, val);
    })
  );
  const headerLabels = rawColumns.map((col) => reportColumnLabel(col, language));

  const tableColumns: DataColumn<Record<string, unknown>>[] = rawColumns.map((col, idx) => ({
    key: col,
    header: reportColumnLabel(col, language),
    render: (row) => (
      <span className={idx === 0 ? 'font-mono font-bold text-brand-800' : 'font-medium text-slate-800'}>
        {typeof row[col] === 'number' ? String(row[col]) : displayCell(col, row[col])}
      </span>
    ),
  }));

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title={`${activeLabel} — ${L('Official Statement', 'அதிகாரப்பூர்வ அறிக்கை', 'आधिकारिक विवरण')}`}
        subtitle={`${activeDesc} · ${L('Sri Ram City Home Developers', 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ்', 'श्री राम सिटी होम डेवलपर्स')}`}
        reportCode={`RPT-${selectedType.toUpperCase()}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`}
        filtersSummary={`${L('Period', 'காலம்', 'अवधि')}: ${startDate} → ${endDate} | ${L('Matching Entries', 'பொருந்தும் பதிவுகள்', 'मेल खाती प्रविष्टियाँ')}: ${filteredRows.length}`}
        kpis={[
          { label: L('Selected Module', 'தேர்ந்த பிரிவு', 'चुना गया मॉड्यूल'), value: activeLabel },
          { label: L('Matching Records', 'பொருந்தும் பதிவுகள்', 'मेल खाते रिकॉर्ड'), value: filteredRows.length },
          { label: L('Columns Exported', 'ஏற்றுமதி நெடுவரிசைகள்', 'निर्यात कॉलम'), value: rawColumns.length },
        ]}
        headers={headerLabels}
        rows={exportRows}
        excelPrefix={`SriRamCity_${selectedType}_Report`}
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <PageShell>
      <ModuleBanner
        icon={<FileBarChart className="w-5 h-5" />}
        title={pt('portal.reports.title', 'Executive Reports & Audit Statements')}
        subtitle={pt('portal.reports.subtitle', 'Generate official printable A4 statements, UTF-8 Excel workbooks, and filtered tabular schedules across all 8 corporate modules.')}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((prev) => !prev)}
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => {
          exportRowsToExcel(headerLabels, exportRows, `SriRamCity_${selectedType}_Report`);
          toast.success(L(`Exported ${exportRows.length} report row(s)`, `${exportRows.length} அறிக்கை வரிசைகள் ஏற்றுமதி செய்யப்பட்டன`, `${exportRows.length} रिपोर्ट पंक्तियाँ निर्यात हुईं`));
        }}
        onPrintReport={() =>
          printCorporateReport({
            title: `${activeLabel} ${L('Report', 'அறிக்கை', 'रिपोर्ट')}`,
            subtitle: activeDesc,
            filtersSummary: `${L('Window', 'காலம்', 'अवधि')}: ${startDate} → ${endDate} | ${L('Rows', 'வரிசைகள்', 'पंक्तियाँ')}: ${filteredRows.length}`,
            kpis: [
              { label: L('Report Module', 'அறிக்கைப் பிரிவு', 'रिपोर्ट मॉड्यूल'), value: activeLabel },
              { label: L('Records Listed', 'பட்டியலிட்ட பதிவுகள்', 'सूचीबद्ध रिकॉर्ड'), value: filteredRows.length },
            ],
            headers: headerLabels,
            rows: exportRows,
          })
        }
        primaryAction={{
          label: pt('portal.reports.regenerate', 'Regenerate Dataset'),
          icon: <RefreshCw className="w-4 h-4" />,
          onClick: () => generateReport(selectedType),
        }}
      />

      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-3">
        {REPORT_TYPES.map((item) => {
          const Icon = item.icon;
          const active = item.type === selectedType;
          return (
            <button
              key={item.type}
              type="button"
              onClick={() => setSelectedType(item.type)}
              className={`text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3 cursor-pointer min-w-0 ${
                active
                  ? 'bg-brand-50 border-2 border-brand-800 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-brand-800/40 hover:bg-slate-50/70'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  active ? 'bg-brand-800 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className={`text-xs font-extrabold leading-snug break-words ${active ? 'text-brand-800' : 'text-slate-900'}`}>
                  {tri(item.label)}
                </div>
                <div className="mt-0.5 text-[10.5px] leading-snug text-slate-500 break-words">{tri(item.desc)}</div>
              </div>
            </button>
          );
        })}
      </div>

      <FilterBar
        open={searchOpen}
        search={searchQuery}
        onSearchChange={(v) => {
          setSearchQuery(v);
          setPage(1);
        }}
        searchPlaceholder={pt('portal.reports.search', 'Search any column value...')}
        onClear={() => {
          setSearchQuery('');
          setStartDate('2026-01-01');
          setEndDate('2026-12-31');
        }}
        hasActiveFilters={Boolean(searchQuery || startDate !== '2026-01-01' || endDate !== '2026-12-31')}
      >
        <FilterDate label={L('From Date', 'தொடக்கத் தேதி', 'आरंभ तारीख')} value={startDate} onChange={setStartDate} />
        <FilterDate label={L('To Date', 'முடிவுத் தேதி', 'अंतिम तारीख')} value={endDate} onChange={setEndDate} />
        <Button variant="primary" size="sm" onClick={() => generateReport(selectedType)}>
          {L('Apply', 'பயன்படுத்து', 'लागू करें')}
        </Button>
      </FilterBar>

      <DataTable<Record<string, unknown>>
        columns={tableColumns}
        rows={paginatedRows}
        rowKey={(_, idx) => String((safePage - 1) * pageSize + idx)}
        loading={loading}
        emptyTitle={L('No report entries found matching your filter', 'வடிகட்டிக்குப் பொருந்தும் அறிக்கைப் பதிவுகள் இல்லை', 'फ़िल्टर से मेल खाती कोई रिपोर्ट प्रविष्टि नहीं मिली')}
        footer={
          <Pagination
            currentPage={safePage}
            totalItems={filteredRows.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        }
      />
    </PageShell>
  );
};
