import { normalizeRole } from '../../services/permissionService';
import { User } from '../../types';
import { formatDateTime } from '../../utils/formatters';
import { BRAND } from '@/config/theme';

const escapeHtml = (val: string): string =>
  val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Download users as an Excel-friendly UTF-8 BOM CSV file.
 */
export const exportUsersExcel = (users: User[], label = 'users_roles') => {
  if (!users.length) return;
  const headers = [
    'User ID',
    'Full Name',
    'Role',
    'Department',
    'Email Address',
    'Mobile Number',
    'Membership Tier',
    'Account Status',
    'Created Date',
    'Last Login',
  ];

  const rows = users.map((u) => [
    u.id,
    u.name,
    normalizeRole(u.role),
    u.department || 'Operations',
    u.email,
    u.phone,
    u.membershipLevel || 'N/A (Staff/Board)',
    u.status,
    u.createdDate?.slice(0, 10) || '-',
    u.lastLogin === 'Never' ? 'Never' : formatDateTime(u.lastLogin),
  ]);

  const csvBody = [
    headers.join(','),
    ...rows.map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sriram_city_${label}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

/**
 * Render an isolated corporate A4 print sheet via hidden iframe so sidebar/chrome never prints.
 */
export const printCorporateUserReport = (
  users: User[],
  filters: { role: string; status: string; search: string }
) => {
  const counts = {
    total: users.length,
    ADMIN: users.filter((u) => normalizeRole(u.role) === 'ADMIN').length,
    DIRECTOR: users.filter((u) => normalizeRole(u.role) === 'DIRECTOR').length,
    STAFF: users.filter((u) => normalizeRole(u.role) === 'STAFF').length,
    CUSTOMER: users.filter((u) => normalizeRole(u.role) === 'CUSTOMER').length,
    active: users.filter((u) => u.status === 'Active').length,
  };

  const rowsHtml = users
    .map(
      (u, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td style="font-family:monospace;font-weight:700;">${escapeHtml(u.id)}</td>
        <td>
          <strong>${escapeHtml(u.name)}</strong><br/>
          <span style="color:#475569;font-size:10px;">${escapeHtml(u.department || 'Operations')}</span>
        </td>
        <td>
          ${escapeHtml(u.email)}<br/>
          <span style="color:#475569;font-size:10px;">${escapeHtml(u.phone)}</span>
        </td>
        <td><span class="pill">${escapeHtml(normalizeRole(u.role))}</span></td>
        <td>${escapeHtml(u.membershipLevel || 'N/A')}</td>
        <td>${escapeHtml(u.status)}</td>
        <td style="white-space:nowrap;">${escapeHtml(u.createdDate?.slice(0, 10) || '-')}</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
  <html>
    <head>
      <meta charset="utf-8" />
      <title>Sri Ram City - Users & Roles Directory Report</title>
      <style>
        @page { size: A4 landscape; margin: 14mm; }
        body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 11px; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid ${BRAND[800]}; padding-bottom: 10px; margin-bottom: 14px; }
        .brand { font-size: 18px; font-weight: 800; color: ${BRAND[800]}; letter-spacing: 0.4px; }
        .sub { font-size: 10px; color: #475569; margin-top: 2px; }
        .meta { text-align: right; font-size: 10px; color: #334155; }
        .kpis { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-bottom: 14px; }
        .kpi { border: 1px solid #cbd5e1; border-left: 3px solid ${BRAND[800]}; border-radius: 6px; padding: 7px 10px; background: #f8fafc; }
        .kpi-lbl { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; }
        .kpi-val { font-size: 15px; font-weight: 800; color: ${BRAND[800]}; margin-top: 2px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
        th { background: ${BRAND[800]}; color: #ffffff; text-align: left; padding: 7px 8px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.4px; }
        td { border-bottom: 1px solid #e2e8f0; padding: 7px 8px; vertical-align: top; }
        tr:nth-child(even) td { background: #f8fafc; }
        .pill { display: inline-block; padding: 2px 6px; border-radius: 4px; background: ${BRAND[50]}; border: 1px solid ${BRAND[200]}; color: ${BRAND[800]}; font-weight: 700; font-size: 9px; }
        .footer { display: flex; justify-content: space-between; border-top: 1px solid #cbd5e1; padding-top: 10px; font-size: 10px; color: #475569; }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="brand">SRI RAM CITY HOME DEVELOPERS — USERS & ROLES DIRECTORY</div>
          <div class="sub">Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052 |  | +91 97916 66137</div>
        </div>
        <div class="meta">
          <strong>Generated:</strong> ${escapeHtml(new Date().toLocaleString('en-IN'))}<br/>
          <strong>Filters:</strong> Role=${escapeHtml(filters.role)} | Status=${escapeHtml(filters.status)}${filters.search ? ` | Query="${escapeHtml(filters.search)}"` : ''}
        </div>
      </div>

      <div class="kpis">
        <div class="kpi"><div class="kpi-lbl">Total Listed</div><div class="kpi-val">${counts.total}</div></div>
        <div class="kpi"><div class="kpi-lbl">Admin</div><div class="kpi-val">${counts.ADMIN}</div></div>
        <div class="kpi"><div class="kpi-lbl">Director</div><div class="kpi-val">${counts.DIRECTOR}</div></div>
        <div class="kpi"><div class="kpi-lbl">Staff</div><div class="kpi-val">${counts.STAFF}</div></div>
        <div class="kpi"><div class="kpi-lbl">Customer</div><div class="kpi-val">${counts.CUSTOMER}</div></div>
        <div class="kpi"><div class="kpi-lbl">Active</div><div class="kpi-val">${counts.active}</div></div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="text-align:center;">#</th>
            <th>User ID</th>
            <th>Name & Department</th>
            <th>Contact</th>
            <th>Role</th>
            <th>Membership Tier</th>
            <th>Status</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      <div class="footer">
        <span>System Audit Report • Sri Ram City Corporate Portal</span>
        <span>Authorized Compliance Signature: ________________________</span>
      </div>
    </body>
  </html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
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
      if (document.body.contains(iframe)) {
        document.body.removeChild(iframe);
      }
    }, 1500);
  }, 200);
};
