const escapeHtml = (val: string): string =>
  val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const CORPORATE_SEAL_SVG = `<svg viewBox="2 2 60 60" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <circle cx="32" cy="32" r="28" fill="#ffffff" stroke="#0d5c3e" stroke-width="2.5"/>
  <circle cx="32" cy="32" r="22" fill="#f0fdf4" stroke="#15803d" stroke-width="1.2" stroke-dasharray="2.5 2"/>
  <circle cx="32" cy="32" r="15" fill="#0d5c3e"/>
  <path d="M23 36v-8l9-6 9 6v8h-4v-5h-10v5h-4z" fill="#fbbf24"/>
  <rect x="29.5" y="32" width="5" height="5" fill="#ffffff"/>
  <path d="M19 42c3.5 3.5 8 5 13 5s9.5-1.5 13-5" fill="none" stroke="#b45309" stroke-width="2" stroke-linecap="round"/>
</svg>`;

export const exportRowsToExcel = (
  headers: string[],
  rows: Array<Array<string | number>>,
  filePrefix: string
) => {
  if (!headers.length) return;
  const csvBody = [
    headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(','),
    ...rows.map((row) =>
      row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
    ),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `sriram_city_${filePrefix}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export interface TableAnalysis {
  isNumericCol: boolean[];
  totalsRow: {
    labelInIndexCol: boolean;
    cells: string[];
  } | null;
}

const NON_NUMERIC_HEADER_RE = /\b(id|code|phone|mobile|contact|date|ref|utr|year|level|pin|no|plot|status|mode|type)\b/i;
const SUMMABLE_HEADER_RE = /\b(amount|total|stock|commission|gross|net|tds|payout|reserve|revenue|retained|investment|capital|volume|capacity|slots|members|area|cents|balance|paid|price|cost|qty|quantity|share)\b/i;
const EXCLUDE_SUM_HEADER_RE = /\b(rate|per\s*member|joining\s*(?:fee|unit)|unit|fill|%|ratio|level|score|date|id|status)\b/i;

const parseNumericCell = (raw: string | number): { num: number; hasRupee: boolean; decimals: number } | null => {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const s = String(raw);
    const dot = s.indexOf('.');
    return { num: raw, hasRupee: false, decimals: dot >= 0 ? s.length - dot - 1 : 0 };
  }
  const str = String(raw ?? '').trim();
  if (!str || str === '-' || str === '—') return null;
  const hasRupee = str.includes('₹');
  const cleaned = str.replace(/[₹,\s]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  const dot = cleaned.indexOf('.');
  return { num, hasRupee, decimals: dot >= 0 ? cleaned.length - dot - 1 : 0 };
};

/**
 * Compute numeric alignment flags and an optional TOTAL ledger row matching formal report layouts.
 */
export const analyzeReportTable = (
  headers: string[],
  rows: Array<Array<string | number>>
): TableAnalysis => {
  const colCount = headers.length;
  const isNumericCol = new Array<boolean>(colCount).fill(false);

  if (rows.length === 0 || colCount === 0) {
    return { isNumericCol, totalsRow: null };
  }

  for (let c = 0; c < colCount; c++) {
    const hdr = headers[c] || '';
    if (NON_NUMERIC_HEADER_RE.test(hdr)) continue;
    let seenNumeric = false;
    let allValid = true;
    for (const r of rows) {
      const val = String(r[c] ?? '').trim();
      if (!val || val === '-' || val === '—') continue;
      if (parseNumericCell(val) === null) {
        allValid = false;
        break;
      }
      seenNumeric = true;
    }
    if (seenNumeric && allValid) {
      isNumericCol[c] = true;
    }
  }

  const summableCols = isNumericCol.map(
    (isNum, c) =>
      isNum &&
      SUMMABLE_HEADER_RE.test(headers[c] || '') &&
      !EXCLUDE_SUM_HEADER_RE.test(headers[c] || '')
  );

  const firstSumIdx = summableCols.findIndex(Boolean);
  if (firstSumIdx === -1) {
    return { isNumericCol, totalsRow: null };
  }

  const cells = new Array<string>(colCount).fill('');
  for (let c = 0; c < colCount; c++) {
    if (!summableCols[c]) continue;
    let sum = 0;
    let anyRupee = false;
    let maxDec = 0;
    for (const r of rows) {
      const parsed = parseNumericCell(r[c]);
      if (parsed) {
        sum += parsed.num;
        if (parsed.hasRupee) anyRupee = true;
        if (parsed.decimals > maxDec) maxDec = parsed.decimals;
      }
    }
    const dec = Math.min(maxDec, 3);
    const formatted = sum.toLocaleString('en-IN', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
    cells[c] = anyRupee ? `₹${formatted}` : formatted;
  }

  const labelInIndexCol = firstSumIdx === 0;
  if (!labelInIndexCol) {
    cells[firstSumIdx - 1] = 'TOTAL';
  }

  return {
    isNumericCol,
    totalsRow: {
      labelInIndexCol,
      cells,
    },
  };
};

export interface ReportPrintConfig {
  title: string;
  subtitle?: string;
  reportCode?: string;
  filtersSummary?: string;
  kpis?: Array<{ label: string; value: string | number }>;
  headers: string[];
  rows: Array<Array<string | number>>;
  footerNote?: string;
}

export interface FormalPrintDocumentOptions {
  documentTitle: string;
  reportTitle: string;
  reportCode?: string;
  headHtml: string;
  bodyHtml: string;
  dense?: boolean;
}

export const buildFormalPrintHtml = ({
  documentTitle,
  reportTitle,
  reportCode = 'SRC-357',
  headHtml,
  bodyHtml,
  dense = false,
}: FormalPrintDocumentOptions): string => {
  const thFontSize = dense ? '8.5px' : '9.5px';
  const tdFontSize = dense ? '9px' : '9.8px';
  const cellPad = dense ? '5.5px 4px' : '6.5px 6px';
  const todayStr = new Date().toLocaleDateString('en-IN');

  return `<!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(documentTitle)} - Sri Ram City</title>
      <style>
        @page { size: A4 portrait; margin: 12mm 11mm; }
        * { box-sizing: border-box; }
        html, body {
          width: 100%;
          max-width: 100%;
          margin: 0;
          padding: 0;
          overflow-x: hidden;
          font-family: Arial, Helvetica, sans-serif;
          color: #000000;
          font-size: 10.5px;
          line-height: 1.4;
          background: #ffffff;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .sheet {
          width: 100%;
          max-width: 182mm;
          margin: 0 auto;
          padding: 0 1.5mm;
          min-height: 266mm;
          display: flex;
          flex-direction: column;
        }
        .sheet-main {
          flex: 1;
          width: 100%;
        }
        .letterhead {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          width: 100%;
        }
        .lh-left {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
          flex: 1;
        }
        .lh-text {
          min-width: 0;
          flex: 1;
          overflow-wrap: break-word;
        }
        .seal-box {
          width: 76px;
          height: 76px;
          padding: 3px;
          border-radius: 10px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .code-pill {
          display: inline-block;
          background: #e8f0fe !important;
          color: #2563eb !important;
          font-size: 9.5px;
          font-weight: 700;
          padding: 2px 9px;
          border-radius: 5px;
          margin-bottom: 4px;
          letter-spacing: 0.2px;
        }
        .org-name {
          font-size: 13px;
          font-weight: 800;
          color: #000000;
          text-transform: uppercase;
          letter-spacing: 0.15px;
        }
        .org-meta {
          font-size: 9.5px;
          color: #475569;
          margin-top: 2px;
        }
        .org-meta strong {
          color: #000000;
          font-weight: 700;
        }
        .meta-gap {
          display: inline-block;
          width: 10px;
        }
        .lh-date {
          text-align: right;
          font-size: 10px;
          color: #475569;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .lh-date strong {
          color: #000000;
          font-weight: 700;
        }
        .title-band {
          text-align: center;
          font-size: 12px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.35px;
          color: #000000;
          padding: 9px 0 6px 0;
          border-bottom: 2px solid #000000;
          margin-bottom: 12px;
        }
        table {
          width: 100%;
          max-width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
        }
        thead { display: table-header-group; }
        tr { page-break-inside: avoid; }
        th {
          background: #000000 !important;
          color: #ffffff !important;
          border: 1px solid #000000;
          text-align: left;
          padding: ${cellPad};
          font-size: ${thFontSize};
          font-weight: 700;
          line-height: 1.25;
          overflow-wrap: break-word;
          word-break: normal;
        }
        td {
          background: #ffffff;
          border: 1px solid #000000;
          padding: ${cellPad};
          vertical-align: middle;
          font-size: ${tdFontSize};
          color: #000000;
          overflow-wrap: break-word;
          word-break: break-word;
        }
        .col-idx {
          width: 30px;
          text-align: center !important;
        }
        .num {
          text-align: right !important;
        }
        .sub-line {
          color: #475569;
          font-size: 8.2px;
        }
        .total-row td {
          font-weight: 700;
          color: #000000;
          padding: 6px 5px;
        }
        .footer {
          padding-top: 14px;
          text-align: right;
          font-size: 10px;
          font-weight: 700;
          color: #334155;
        }
      </style>
    </head>
    <body>
      <div class="sheet">
        <div class="sheet-main">
          <div class="letterhead">
            <div class="lh-left">
              <div class="seal-box">${CORPORATE_SEAL_SVG}</div>
              <div class="lh-text">
                <div class="code-pill">${escapeHtml(reportCode)}</div>
                <div class="org-name">SRI RAM CITY HOME DEVELOPERS</div>
                <div class="org-meta">Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052, Tamil Nadu, India</div>


              </div>
            </div>
            <div class="lh-date">
              Date: <strong>${escapeHtml(todayStr)}</strong>
            </div>
          </div>

          <div class="title-band">${escapeHtml(reportTitle)}</div>

          <table>
            <thead>${headHtml}</thead>
            <tbody>${bodyHtml}</tbody>
          </table>
        </div>

        <div class="footer">Page 1/1</div>
      </div>
    </body>
  </html>`;
};

/**
 * Render HTML inside an authentic A4-width offscreen iframe so Chromium lays out fixed tables cleanly before print.
 */
export const openPrintIframe = (html: string) => {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = '720px';
  iframe.style.height = '1040px';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (document.body.contains(iframe)) document.body.removeChild(iframe);
    }, 1500);
  }, 200);
};

export const printCorporateReport = ({
  title,
  reportCode = 'SRC-357',
  headers,
  rows,
}: ReportPrintConfig) => {
  const { isNumericCol, totalsRow } = analyzeReportTable(headers, rows);

  const headHtml = `<tr><th class="col-idx">S.No</th>${headers
    .map((h, ci) => `<th class="${isNumericCol[ci] ? 'num' : ''}">${escapeHtml(h)}</th>`)
    .join('')}</tr>`;

  const bodyRowsHtml = rows
    .map(
      (r, idx) =>
        `<tr><td class="col-idx">${idx + 1}</td>${r
          .map(
            (cell, ci) =>
              `<td class="${isNumericCol[ci] ? 'num' : ''}">${escapeHtml(String(cell ?? '-'))}</td>`
          )
          .join('')}</tr>`
    )
    .join('');

  const totalsHtml = totalsRow
    ? `<tr class="total-row"><td class="col-idx">${totalsRow.labelInIndexCol ? '<strong>TOTAL</strong>' : ''}</td>${totalsRow.cells
        .map((val, ci) => {
          const isLabelCell = !totalsRow.labelInIndexCol && val === 'TOTAL';
          const cls = isNumericCol[ci] || isLabelCell ? 'num' : '';
          return `<td class="${cls}"><strong>${escapeHtml(val)}</strong></td>`;
        })
        .join('')}</tr>`
    : '';

  const html = buildFormalPrintHtml({
    documentTitle: title,
    reportTitle: title,
    reportCode,
    headHtml,
    bodyHtml: `${bodyRowsHtml}${totalsHtml}`,
    dense: headers.length >= 7,
  });

  openPrintIframe(html);
};

/* ------------------------------------------------------------------ */
/* Single-record "PDF sheet" (A4 portrait) used by the View / details  */
/* ------------------------------------------------------------------ */
export interface RecordSection {
  heading: string;
  fields: Array<{ label: string; value: string | number | null | undefined }>;
}

export interface RecordSheetConfig {
  title: string;
  reportCode: string;
  sections: RecordSection[];
}

export const printRecordSheet = ({ title, reportCode, sections }: RecordSheetConfig) => {
  const sectionsHtml = sections
    .map(
      (s) => `
      <h3>${escapeHtml(s.heading)}</h3>
      <table class="kv">
        ${s.fields
          .map(
            (f) =>
              `<tr><th>${escapeHtml(f.label)}</th><td>${escapeHtml(String(f.value ?? '-') || '-')}</td></tr>`
          )
          .join('')}
      </table>`
    )
    .join('');

  const html = `<!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(title)} - Sri Ram City</title>
      <style>
        @page { size: A4 portrait; margin: 14mm; }
        body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; font-size: 12px; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #065f46; padding-bottom: 10px; margin-bottom: 14px; }
        .brand { font-size: 17px; font-weight: 800; color: #065f46; }
        .sub { font-size: 10px; color: #475569; margin-top: 2px; max-width: 340px; }
        .meta { text-align: right; font-size: 10px; color: #334155; line-height: 1.5; }
        h2 { font-size: 15px; color: #065f46; margin: 0 0 8px; text-transform: uppercase; letter-spacing: .04em; }
        h3 { font-size: 11px; background: #ecfdf5; color: #065f46; border-left: 4px solid #10b981; padding: 6px 9px; margin: 16px 0 0; text-transform: uppercase; letter-spacing: .05em; }
        table.kv { width: 100%; border-collapse: collapse; }
        table.kv th { width: 32%; text-align: left; background: #f8fafc; color: #475569; font-size: 10.5px; padding: 8px 10px; border: 1px solid #e2e8f0; }
        table.kv td { padding: 8px 10px; border: 1px solid #e2e8f0; font-weight: 600; }
        .footer { display: flex; justify-content: space-between; border-top: 1px solid #cbd5e1; margin-top: 28px; padding-top: 8px; font-size: 10px; color: #475569; }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="brand">SRI RAM CITY HOME DEVELOPERS</div>
          <div class="sub">Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052 • +91 97916 66137</div>
        </div>
        <div class="meta">
          <strong>Ref:</strong> ${escapeHtml(reportCode)}<br/>
          <strong>Generated:</strong> ${escapeHtml(new Date().toLocaleString('en-IN'))}
        </div>
      </div>
      <h2>${escapeHtml(title)}</h2>
      ${sectionsHtml}
      <div class="footer">
        <span>Sri Ram City Home Developers • Official Record Sheet</span>
        <span>Authorized Signatory: _______________________</span>
      </div>
    </body>
  </html>`;

  openPrintIframe(html);
};
