import React, { useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Table, Column } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Plus, MapPin, Edit, CheckCircle2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { landApi } from '@/services/api';

export const LandManagement: React.FC = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPlot, setSelectedPlot] = useState<any>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    survey_number: 'Sy. No. 142/3C',
    plot_number: 'Plot #18',
    layout_name: 'Sri Ram City - Royal Enclave Phase 1',
    project_name: 'Sri Ram City - Royal Enclave Phase 1',
    location: 'Chinna Madathupalayam',
    city: 'Perundurai',
    state: 'Tamil Nadu',
    total_area_sqft: 1500,
    price_per_sqft: 1400,
    plot_dimensions: '30 x 50 ft (1500 sqft)',
    road_width_ft: 30,
    water_facility: true,
    electricity_facility: true,
    nearby_landmarks: 'Near Chinna Madathupalayam Highway Junction',
    status: 'AVAILABLE',
    legal_clearance_status: 'VERIFIED',
    dtcp_approval_number: '',
    rera_approval_number: '',
  });

  const queryClient = useQueryClient();

  const { data: landRes, isLoading } = useQuery({
    queryKey: ['adminLandRecordsList'],
    queryFn: () => landApi.getLands({ limit: 100 }),
  });

  const addPlotMutation = useMutation({
    mutationFn: landApi.createLand,
    onSuccess: () => {
      setSuccessMsg('Land plot added successfully to inventory!');
      queryClient.invalidateQueries({ queryKey: ['adminLandRecordsList'] });
      setModalOpen(false);
    },
  });

  const updatePlotMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) => landApi.updateLand(id, payload),
    onSuccess: () => {
      setSuccessMsg('Plot record updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['adminLandRecordsList'] });
      setSelectedPlot(null);
    },
  });

  const plotRecords = landRes?.data || [];

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addPlotMutation.mutate(formData);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlot) return;
    updatePlotMutation.mutate({
      id: selectedPlot.id,
      payload: {
        status: selectedPlot.status,
        price_per_sqft: selectedPlot.price_per_sqft,
        nearby_landmarks: selectedPlot.nearby_landmarks,
      },
    });
  };

  const columns: Column<any>[] = [
    {
      key: 'plot_number',
      header: 'Plot & Survey Number',
      render: (r) => (
        <div>
          <div className="font-bold text-midnight">{r.plot_number}</div>
          <div className="text-[11px] text-navy-500 font-mono">{r.survey_number}</div>
        </div>
      ),
    },
    {
      key: 'layout_name',
      header: 'Layout & Location',
      render: (r) => (
        <div>
          <div className="font-semibold text-midnight">{r.layout_name}</div>
          <div className="text-[11px] text-navy-500 flex items-center gap-1">
            <MapPin className="w-3 h-3 text-emerald-600" /> {r.location}, {r.city}
          </div>
        </div>
      ),
    },
    {
      key: 'total_area_sqft',
      header: 'Area & Dimensions',
      render: (r) => (
        <div>
          <span className="font-mono text-xs font-bold block">{Number(r.total_area_sqft).toLocaleString()} sqft</span>
          <span className="text-[10px] text-navy-500">{r.plot_dimensions || '30 x 40 ft'}</span>
        </div>
      ),
    },
    {
      key: 'total_valuation',
      header: 'Total Valuation',
      render: (r) => (
        <span className="font-serif font-bold text-midnight">
          ₹{Number(r.total_valuation).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Inventory Status',
      render: (r) => (
        <span
          className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
            r.status === 'AVAILABLE'
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          {r.status}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <Button variant="outline" size="sm" leftIcon={<Edit className="w-3.5 h-3.5" />} onClick={() => setSelectedPlot({ ...r })}>
          Edit Status
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-16">
      <PageHeader
        title="Land & Plot Inventory Management"
        subtitle="Manage master layouts, survey numbers, sqft areas, and statutory RERA verified land records in Perundurai."
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Land Records' }]}
        actions={
          <Button variant="gold" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
            Add New Plot
          </Button>
        }
      />

      {successMsg && (
        <Alert variant="success" title="Success">
          {successMsg}
        </Alert>
      )}

      <Table
        columns={columns}
        data={plotRecords}
        keyExtractor={(r) => r.id || r.plot_number}
        isLoading={isLoading}
        emptyMessage="No plot records currently in inventory. Click 'Add New Plot' to create one."
      />

      {/* Add Plot Modal */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Register New Plot in Layout"
        >
          <form onSubmit={handleAddSubmit} className="space-y-4 text-xs sm:text-sm">
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Plot Number"
                value={formData.plot_number}
                onChange={(e) => setFormData({ ...formData, plot_number: e.target.value })}
                required
              />
              <Input
                label="Survey Number"
                value={formData.survey_number}
                onChange={(e) => setFormData({ ...formData, survey_number: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Layout Name"
                value={formData.layout_name}
                onChange={(e) => setFormData({ ...formData, layout_name: e.target.value })}
                required
              />
              <Input
                label="Dimensions"
                value={formData.plot_dimensions}
                onChange={(e) => setFormData({ ...formData, plot_dimensions: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Total Area (Sq. Ft)"
                type="number"
                value={formData.total_area_sqft}
                onChange={(e) => setFormData({ ...formData, total_area_sqft: Number(e.target.value) })}
                required
              />
              <Input
                label="Rate per Sq. Ft (₹)"
                type="number"
                value={formData.price_per_sqft}
                onChange={(e) => setFormData({ ...formData, price_per_sqft: Number(e.target.value) })}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Location"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                required
              />
              <Input
                label="DTCP Approval Number"
                value={formData.dtcp_approval_number}
                onChange={(e) => setFormData({ ...formData, dtcp_approval_number: e.target.value })}
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gold" isLoading={addPlotMutation.isPending}>
                Save Plot Record
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Plot Modal */}
      {selectedPlot && (
        <Modal
          isOpen={!!selectedPlot}
          onClose={() => setSelectedPlot(null)}
          title={`Edit Plot: ${selectedPlot.plot_number}`}
        >
          <form onSubmit={handleEditSubmit} className="space-y-4 text-xs sm:text-sm">
            <div className="p-3 rounded-xl bg-ivory-100 text-xs">
              <div>Survey: <strong>{selectedPlot.survey_number}</strong></div>
              <div>Layout: <strong>{selectedPlot.layout_name}</strong></div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-navy-800">
                Inventory Status
              </label>
              <select
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy-200 text-xs font-medium text-midnight bg-white"
                value={selectedPlot.status}
                onChange={(e) => setSelectedPlot({ ...selectedPlot, status: e.target.value })}
              >
                <option value="AVAILABLE">AVAILABLE - Ready for Sale</option>
                <option value="RESERVED">RESERVED - Under Hold</option>
                <option value="BOOKED">BOOKED - Deposit Received</option>
                <option value="REGISTERED">REGISTERED - Sale Deed Executed</option>
              </select>
            </div>

            <Input
              label="Price per Sq. Ft (₹)"
              type="number"
              value={selectedPlot.price_per_sqft}
              onChange={(e) => setSelectedPlot({ ...selectedPlot, price_per_sqft: Number(e.target.value) })}
            />

            <Input
              label="Nearby Landmarks / Notes"
              value={selectedPlot.nearby_landmarks || ''}
              onChange={(e) => setSelectedPlot({ ...selectedPlot, nearby_landmarks: e.target.value })}
            />

            <div className="flex items-center justify-end gap-3 pt-3">
              <Button type="button" variant="outline" onClick={() => setSelectedPlot(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="gold" isLoading={updatePlotMutation.isPending}>
                Update Plot
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
