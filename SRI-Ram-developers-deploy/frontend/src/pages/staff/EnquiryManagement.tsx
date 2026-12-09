import React, { useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Table, Column } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Phone, Mail, Clock, CheckCircle2, Edit } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { enquiryApi } from '@/services/api';

export const EnquiryManagement: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedEnquiry, setSelectedEnquiry] = useState<any>(null);
  const [statusVal, setStatusVal] = useState('CONTACTED');
  const [notesVal, setNotesVal] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const { data: enquiryRes, isLoading } = useQuery({
    queryKey: ['staffEnquiriesList'],
    queryFn: () => enquiryApi.listEnquiries(),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) => enquiryApi.updateEnquiry(id, payload),
    onSuccess: () => {
      setSuccessMsg('Enquiry updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['staffEnquiriesList'] });
      setSelectedEnquiry(null);
    },
  });

  const enquiries = enquiryRes?.data || [];

  const handleOpenEdit = (enquiry: any) => {
    setSelectedEnquiry(enquiry);
    setStatusVal(enquiry.status || 'CONTACTED');
    setNotesVal(enquiry.notes || '');
  };

  const handleUpdateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEnquiry) return;
    updateMutation.mutate({
      id: selectedEnquiry.id,
      payload: {
        status: statusVal,
        notes: notesVal,
      },
    });
  };

  const columns: Column<any>[] = [
    {
      key: 'prospect_name',
      header: 'Prospect & Project',
      render: (e) => (
        <div>
          <div className="font-bold text-midnight">{e.prospect_name}</div>
          <div className="text-[11px] text-navy-500">{e.interested_project || 'General Inquiry'}</div>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact Details',
      render: (e) => (
        <div className="space-y-0.5 text-xs">
          <div className="flex items-center gap-1 font-mono text-midnight font-bold">
            <Phone className="w-3 h-3 text-emerald-600" /> {e.prospect_phone}
          </div>
          {e.prospect_email && (
            <div className="flex items-center gap-1 text-[11px] text-navy-500">
              <Mail className="w-3 h-3 text-navy-400" /> {e.prospect_email}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'preferred_budget',
      header: 'Budget',
      render: (e) => (
        <span className="font-mono text-xs font-bold text-emerald-700">
          ₹{Number(e.preferred_budget || 0).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (e) => (
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
            e.status === 'NEW'
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
              : e.status === 'CONVERTED'
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
              : 'bg-amber-100 text-amber-800 border border-amber-300'
          }`}
        >
          {e.status}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Received At',
      render: (e) => (
        <span className="text-xs text-navy-600">
          {new Date(e.created_at).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Manage Lead',
      render: (e) => (
        <Button variant="outline" size="sm" leftIcon={<Edit className="w-3.5 h-3.5" />} onClick={() => handleOpenEdit(e)}>
          Log Activity
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-16">
      <PageHeader
        title="Customer Enquiries & Lead Pipeline"
        subtitle="Manage live prospective customer enquiries captured from public website and on-site visits."
        breadcrumbs={[{ label: 'Staff', href: '/staff' }, { label: 'Enquiries' }]}
      />

      {successMsg && (
        <Alert variant="success" title="Success">
          {successMsg}
        </Alert>
      )}

      <Table
        columns={columns}
        data={enquiries}
        keyExtractor={(e) => e.id}
        isLoading={isLoading}
        emptyMessage="No customer enquiries recorded in PostgreSQL yet."
      />

      {/* Edit Enquiry Modal */}
      {selectedEnquiry && (
        <Modal
          isOpen={!!selectedEnquiry}
          onClose={() => setSelectedEnquiry(null)}
          title={`Update Lead: ${selectedEnquiry.prospect_name}`}
        >
          <form onSubmit={handleUpdateSubmit} className="space-y-4 text-xs sm:text-sm">
            <div className="p-3 rounded-xl bg-ivory-100 space-y-1 text-xs">
              <div>Phone: <strong className="font-mono">{selectedEnquiry.prospect_phone}</strong></div>
              <div>Interested In: <strong>{selectedEnquiry.interested_project}</strong></div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-navy-800">
                Pipeline Status
              </label>
              <select
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy-200 text-xs font-medium text-midnight bg-white"
                value={statusVal}
                onChange={(e) => setStatusVal(e.target.value)}
              >
                <option value="NEW">NEW - Incoming Uncontacted</option>
                <option value="CONTACTED">CONTACTED - Call Completed</option>
                <option value="SITE_VISIT_SCHEDULED">SITE_VISIT_SCHEDULED - Inspection Booked</option>
                <option value="CONVERTED">CONVERTED - Plot Reserved</option>
                <option value="CLOSED">CLOSED - Not Interested</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-navy-800">
                Staff Interaction Notes
              </label>
              <textarea
                rows={3}
                className="w-full px-3.5 py-2 rounded-xl border border-navy-200 text-xs text-midnight"
                placeholder="Log discussion points, customer questions, or callback time..."
                value={notesVal}
                onChange={(e) => setNotesVal(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3">
              <Button type="button" variant="outline" onClick={() => setSelectedEnquiry(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="gold" isLoading={updateMutation.isPending}>
                Save Interaction Log
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
