import React, { useEffect, useState } from 'react';
import { Building2, Copy, Star } from 'lucide-react';
import { companyBankApi } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import type { CompanyBankAccount } from '@/types/accounts';

/**
 * Read-only "where to pay" panel for buyers. Shows ACTIVE company accounts only (the API already filters them for
 * non-finance users). Renders nothing while loading, on error, or when there are no accounts.
 */
export const CompanyBankPanel: React.FC = () => {
  const toast = useToast();
  const [rows, setRows] = useState<CompanyBankAccount[]>([]);

  useEffect(() => {
    let alive = true;
    companyBankApi.list().then((res) => {
      if (alive) setRows((res.data ?? []).filter((a) => a.is_active));
    }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  if (rows.length === 0) return null;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied');
    } catch {
      toast.error('Copy failed', 'Select the text and copy it manually.');
    }
  };

  return (
    <section className="portal-card p-4" aria-label="Company bank details">
      <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
        <Building2 className="h-4 w-4 text-brand-700" /> Pay to these accounts only
      </h3>
      <p className="mt-1 text-[12px] text-slate-600">
        Always keep the UTR / reference number. Your payment counts once Accounts verifies it. If these details ever
        differ from what you were told elsewhere, do not pay and contact the office.
      </p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {rows.map((a) => (
          <div key={a.id} className="rounded-xl border border-line p-3 text-[12.5px]">
            <div className="flex items-center justify-between">
              <b className="text-slate-900">{a.label}</b>
              {a.is_primary && <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700"><Star className="h-3 w-3" />Primary</span>}
            </div>
            <div className="mt-1 text-slate-700">{a.account_name} • {a.bank_name}{a.branch_name ? `, ${a.branch_name}` : ''}</div>
            <div className="mt-1 flex items-center gap-2 font-mono">
              <span>A/c {a.account_number}</span>
              <button type="button" aria-label="Copy account number" className="text-brand-700" onClick={() => copy(a.account_number)}><Copy className="h-3.5 w-3.5" /></button>
            </div>
            <div className="font-mono">IFSC {a.ifsc}</div>
            {a.upi_id && <div className="font-mono">UPI {a.upi_id}</div>}
            {a.purpose && <div className="mt-1 text-slate-500">{a.purpose}</div>}
          </div>
        ))}
      </div>
    </section>
  );
};
