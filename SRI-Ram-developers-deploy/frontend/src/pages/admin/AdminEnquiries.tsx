import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  MessageSquare,
  Phone,
  Mail,
  Calendar,
  CheckCircle2,
  Clock,
  UserCheck,
  Filter,
} from 'lucide-react';
import { enquiryApi } from '@/services/api';
import { DataTable, Column } from '@/components/ui/DataTable';
import { FilterBar } from '@/components/ui/FilterBar';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/context/LanguageContext';

export const AdminEnquiries: React.FC = () => {
  const { t, language } = useLanguage();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedEnquiry, setSelectedEnquiry] = useState<any | null>(null);
  const [updateStatus, setUpdateStatus] = useState('CONTACTED');
  const [notes, setNotes] = useState('');

  const { data: enquiriesResponse, isLoading, error, refetch } = useQuery({
    queryKey: ['adminEnquiries', statusFilter],
    queryFn: () => enquiryApi.listEnquiries({ status: statusFilter || undefined }),
  });

  const mutation = useMutation({
    mutationFn: ({ id, status, notes }: { id: string; status: string; notes?: string }) =>
      enquiryApi.updateEnquiry(id, { status, notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminEnquiries'] });
      setSelectedEnquiry(null);
    },
  });

  const rawData = enquiriesResponse?.data || [];
  const filteredData = rawData.filter((item: any) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      item.prospect_name?.toLowerCase().includes(q) ||
      item.prospect_phone?.toLowerCase().includes(q) ||
      item.interested_project?.toLowerCase().includes(q)
    );
  });

  const columns: Column<any>[] = [
    {
      header: 'Prospect Name',
      accessorKey: 'prospect_name',
      sortable: true,
      cell: (row) => (
        <div>
          <div className="font-bold text-navy-950">{row.prospect_name}</div>
          <div className="text-xs text-navy-500">{row.prospect_email || 'No email'}</div>
        </div>
      ),
    },
    {
      header: 'Contact Phone',
      accessorKey: 'prospect_phone',
      cell: (row) => (
        <a href={`tel:${row.prospect_phone}`} className="text-xs font-mono font-bold text-navy-800 hover:text-emerald-600 flex items-center gap-1">
          <Phone className="w-3.5 h-3.5 text-emerald-600" />
          <span>{row.prospect_phone}</span>
        </a>
      ),
    },
    {
      header: 'Interested Project',
      accessorKey: 'interested_project',
      cell: (row) => (
        <span className="text-xs font-semibold text-navy-800 bg-navy-50 px-2.5 py-1 rounded-lg border border-navy-200">
          {row.interested_project || 'General Inquiry'}
        </span>
      ),
    },
    {
      header: 'Status',
      accessorKey: 'status',
      sortable: true,
      cell: (row) => {
        const colors: Record<string, string> = {
          NEW: 'bg-emerald-100 text-emerald-800 border-emerald-200',
          CONTACTED: 'bg-amber-100 text-amber-800 border-amber-200',
          SITE_VISIT_SCHEDULED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
          CONVERTED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
          CLOSED: 'bg-gray-100 text-gray-800 border-gray-200',
        };
        return (
          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${colors[row.status] || colors.NEW}`}>
            {row.status}
          </span>
        );
      },
    },
    {
      header: 'Date',
      accessorKey: 'created_at',
      sortable: true,
      cell: (row) => (
        <span className="text-xs text-navy-500 font-mono">
          {row.created_at ? new Date(row.created_at).toLocaleDateString() : '-'}
        </span>
      ),
    },
    {
      header: 'Action',
      cell: (row) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setSelectedEnquiry(row);
            setUpdateStatus(row.status);
            setNotes(row.notes || '');
          }}
          className="text-xs"
        >
          Manage Lead
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-navy-100">
        <div>
          <h1 className="font-serif text-2xl font-bold text-navy-950 flex items-center gap-2.5">
            <MessageSquare className="w-7 h-7 text-emerald-600" />
            <span>{language === 'ta' ? 'விசாரணைகள் & முன்னணி வாடிக்கையாளர்கள்' : (language === 'hi' ? 'ग्राहक पूछताछ और लीड' : 'Customer Enquiries & Leads')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-navy-600 mt-1">
            {language === 'ta'
              ? 'வலைத்தளம் மற்றும் அலுவலகம் வழியாக வரும் அனைத்து வாடிக்கையாளர் விசாரணைகளையும் கண்காணிக்கவும்.'
              : (language === 'hi' ? 'होमपेज संपर्क फ़ॉर्म, साइट विज़िट और प्लॉट में रुचि से प्राप्त सीधी ग्राहक पूछताछ।' : 'Direct customer inquiries captured from homepage contact forms, site visits, and plot interest.')}
          </p>
        </div>
      </div>

      <FilterBar
        searchQuery={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search leads by name, phone, or project..."
        filters={[
          {
            key: 'status',
            label: 'All Statuses',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { label: 'New Leads', value: 'NEW' },
              { label: 'Contacted', value: 'CONTACTED' },
              { label: 'Site Visit Scheduled', value: 'SITE_VISIT_SCHEDULED' },
              { label: 'Converted', value: 'CONVERTED' },
              { label: 'Closed', value: 'CLOSED' },
            ],
          },
        ]}
        hasActiveFilters={!!statusFilter || !!search}
        onReset={() => {
          setStatusFilter('');
          setSearch('');
        }}
      />

      <DataTable
        columns={columns}
        data={filteredData}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        emptyTitle="No customer enquiries found"
        emptyDescription="There are currently no prospect enquiries matching your active filters."
      />

      <Modal
        isOpen={!!selectedEnquiry}
        onClose={() => setSelectedEnquiry(null)}
        title="Update Customer Inquiry Status"
      >
        {selectedEnquiry && (
          <div className="space-y-4 text-xs text-navy-800">
            <div className="p-3 bg-navy-50 rounded-xl border border-navy-100 space-y-1">
              <div className="font-bold text-navy-950 text-sm">{selectedEnquiry.prospect_name}</div>
              <div className="font-mono text-navy-600">{selectedEnquiry.prospect_phone}</div>
              {selectedEnquiry.notes && (
                <p className="text-navy-600 italic mt-1">Note: "{selectedEnquiry.notes}"</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-navy-900">Lead Progression Status:</label>
              <select
                value={updateStatus}
                onChange={(e) => setUpdateStatus(e.target.value)}
                className="w-full p-2 bg-navy-50 border border-navy-200 rounded-xl text-xs font-semibold"
              >
                <option value="NEW">NEW - Fresh Lead</option>
                <option value="CONTACTED">CONTACTED - Call Completed</option>
                <option value="SITE_VISIT_SCHEDULED">SITE_VISIT_SCHEDULED - Booked Visit</option>
                <option value="CONVERTED">CONVERTED - Plot Reserved / Booked</option>
                <option value="CLOSED">CLOSED - Inactive / Dropped</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-navy-900">Staff Follow-up Notes:</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Enter client conversation summary..."
                className="w-full p-2.5 bg-navy-50 border border-navy-200 rounded-xl text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setSelectedEnquiry(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={mutation.isPending}
                onClick={() =>
                  mutation.mutate({
                    id: selectedEnquiry.id,
                    status: updateStatus,
                    notes,
                  })
                }
              >
                Save Update
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

