import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/ui/PageHeader';
import { Table, Column } from '@/components/ui/Table';
import { MapPin, FileText, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { landAllocationApi } from '@/services/api';
import { useLanguage } from '@/context/LanguageContext';

export const MyPlots: React.FC = () => {
  const { t } = useLanguage();

  const { data: response, isLoading } = useQuery({
    queryKey: ['myAllocationsList'],
    queryFn: landAllocationApi.getMyAllocations,
  });

  const allocations = response?.data || [];

  const columns: Column<any>[] = [
    {
      key: 'plot_number',
      header: 'Plot & Survey Number',
      render: (a) => (
        <div>
          <div className="font-bold text-midnight">{a.plot_number}</div>
          <div className="text-[11px] text-navy-500 font-mono">{a.survey_number}</div>
        </div>
      ),
    },
    {
      key: 'layout_name',
      header: 'Layout & Location',
      render: (a) => (
        <div className="flex items-center gap-1.5 font-medium text-navy-900">
          <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{a.layout_name}</span>
        </div>
      ),
    },
    {
      key: 'allocated_area_sqft',
      header: 'Allocated Extent',
      render: (a) => `${a.allocated_area_sqft} Sq.Ft`,
    },
    {
      key: 'allocation_status',
      header: 'Legal Status',
      render: (a) => {
        const isRegistered = a.allocation_status === 'REGISTERED_OWNERSHIP';
        const isPurchase = a.allocation_status === 'PURCHASE_COMPLETED';
        return (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
              isRegistered
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : isPurchase
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : 'bg-amber-100 text-amber-800 border border-amber-300'
            }`}
          >
            {isRegistered ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
            {a.allocation_status}
          </span>
        );
      },
    },
    {
      key: 'patta_number',
      header: 'Patta / Deed Ref',
      render: (a) => (
        <div className="text-xs font-mono">
          <div>Patta: {a.patta_number || 'Under Mutation'}</div>
          <div className="text-navy-500 text-[11px]">Deed: {a.sale_deed_number || 'Pending Reg No'}</div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Legal Documents',
      render: () => (
        <Button variant="outline" size="sm" leftIcon={<FileText className="w-3.5 h-3.5" />}>
          View Certificate
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-16">
      <PageHeader
        title="My Land Holdings & Plot Allocations"
        subtitle="Review title deed documentation, registered plot numbers, Patta certificates, and legal clearance records."
        breadcrumbs={[{ label: 'Member', href: '/member' }, { label: 'My Plots' }]}
      />

      {/* Mandatory Statutory Distinction Note */}
      <div className="p-5 rounded-2xl bg-amber-50 border border-amber-300/80 text-xs sm:text-sm text-amber-900 leading-relaxed flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <strong className="block font-bold uppercase tracking-wider">
            Legal Distinction of Real Estate Ownership:
          </strong>
          <span>
            Under Tamil Nadu property statutes, a <strong>Reservation</strong> or <strong>Provisional Allocation</strong> does not constitute transferred legal ownership until the execution of a registered sale deed at the Sub-Registrar Office and issuance of individual computerized Patta.
          </span>
        </div>
      </div>

      <Table
        columns={columns}
        data={allocations}
        keyExtractor={(a) => a.id}
        emptyMessage="No land plot allocations currently registered for this account."
      />
    </div>
  );
};
