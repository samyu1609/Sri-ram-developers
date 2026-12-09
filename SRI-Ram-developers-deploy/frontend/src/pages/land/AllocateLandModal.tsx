import React, { useState } from 'react';
import { CheckCircle2, MapPin, ShieldCheck, User } from 'lucide-react';
import {
  PageShell,
  FormHeader,
  FormActions,
  FormSection,
  Field,
  FieldSelect,
  usePt,
} from '@/components/portal';
import { Customer, LandRecord } from '@/types';
import { formatINR } from '@/utils/formatters';
import { useToast } from '@/context/ToastContext';

interface AllocateLandModalProps {
  onClose: () => void;
  plot: LandRecord | null;
  customers: Customer[];
  onAllocate: (plotId: string, customer: { id: string; name: string; phone: string }) => Promise<void>;
}

export const AllocateLandModal: React.FC<AllocateLandModalProps> = ({
  onClose,
  plot,
  customers,
  onAllocate,
}) => {
  const { pt, tx } = usePt();
  const toast = useToast();
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [loading, setLoading] = useState(false);

  if (!plot) return null;

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

  const handleSave = async (mode: 'save' | 'draftPrint' | 'savePrint' | 'saveNew') => {
    if (!selectedCustomer) {
      toast.error(tx('Please select a registered member for allotment'));
      return;
    }
    setLoading(true);
    try {
      await onAllocate(plot.id, {
        id: selectedCustomer.id,
        name: selectedCustomer.name,
        phone: selectedCustomer.phone,
      });
      if (mode === 'savePrint' || mode === 'draftPrint') {
        setTimeout(() => window.print(), 150);
      }
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageShell>
      <FormHeader
        icon={<MapPin />}
        title={`${pt('portal.land.allocateTitle', 'Allocate Land Plot')}: ${plot.plotNo}`}
        subtitle={`${plot.layoutName} • Survey No: ${plot.surveyNumber} • ${plot.location}`}
        refNo={plot.id}
        onBack={onClose}
        actions={
          <FormActions
            busy={loading}
            onSave={() => handleSave('save')}
            onDraftPrint={() => handleSave('draftPrint')}
            onSavePrint={() => handleSave('savePrint')}
            onSaveNew={() => handleSave('saveNew')}
          />
        }
      />

      <div className="space-y-6">
        <FormSection
          title={tx('Plot Specifications & Valuation')}
          description={tx('Audited dimensions & survey metadata')}
          icon={<MapPin />}
          columns={3}
        >
          {[
            { label: 'Plot ID & Number', value: `${plot.plotNo} (${plot.id})` },
            { label: 'Survey Number', value: plot.surveyNumber, mono: true },
            { label: 'Total Dimension', value: `${plot.landAreaSqFt} Sq.Ft (${plot.areaCents} Cents)` },
            { label: 'Market Valuation', value: formatINR(plot.marketValuation) },
            { label: 'Layout Project', value: plot.layoutName },
            { label: 'Location', value: plot.location },
          ].map((item) => (
            <div key={item.label} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">{item.label}</span>
              <span className={`text-sm font-bold text-slate-950 mt-1 block ${item.mono ? 'font-mono' : ''}`}>
                {item.value}
              </span>
            </div>
          ))}
        </FormSection>

        <FormSection
          title={tx('Select Member for Allotment')}
          description={tx('Choose eligible verified member from directory')}
          icon={<User />}
          columns={1}
        >
          <Field label={tx('Member Account')} required>
            <FieldSelect
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
            >
              <option value="">{tx('-- Choose Registered Member --')}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.id}) — {c.phone}
                </option>
              ))}
            </FieldSelect>
          </Field>

          {selectedCustomer && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-brand-800">
                <CheckCircle2 className="w-4 h-4" />
                <span>{selectedCustomer.name}</span>
              </div>
              <div className="text-slate-700">
                {tx('Mobile:')} <span className="font-mono font-semibold">{selectedCustomer.phone}</span> {tx('• Status:')}{' '}
                <strong>{selectedCustomer.status}</strong>
              </div>
              <div className="text-slate-700">
                {tx('Total Invested:')} <strong>{formatINR(selectedCustomer.totalInvestment)}</strong>
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-brand-50 border border-brand-200 flex items-start gap-2.5 text-xs text-slate-700">
            <ShieldCheck className="w-4 h-4 text-brand-700 shrink-0 mt-0.5" />
            <span>{tx('Plot ownership status updates immediately upon allotment confirmation and is logged in the audit ledger.')}</span>
          </div>
        </FormSection>
      </div>
    </PageShell>
  );
};
