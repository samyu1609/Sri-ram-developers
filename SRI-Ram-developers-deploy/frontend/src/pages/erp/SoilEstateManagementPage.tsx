import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Droplets,
  FlaskConical,
  Home,
  Layers,
  Plus,
  Sprout,
  Sun,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Badge, getStatusBadgeVariant } from '@/components/common/Badge';
import { Input } from '@/components/common/Input';
import { ModuleBanner, KpiGrid, KpiItem, Button, Modal } from '@/components/portal';
import { ErpSessionNotice } from '@/components/erp/ErpSessionNotice';
import { useToast } from '@/context/ToastContext';
import { landAllocationApi, landApi, soilApi } from '@/services/api';
import { useErpLang } from '@/utils/erpI18n';
import { formatDate, formatINR } from '@/utils/formatters';
import type {
  ErpPlotRecord,
  EstateAddonRecord,
  PlotBookingRecord,
  SoilTestRequestRecord,
} from '@/types/erp';
import { getAccessToken } from '../../services/session';

type SoilTab = 'lab' | 'addons' | 'guide';

const ADDON_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  FARMHOUSE_CONSTRUCTION: Home,
  FRUIT_AGRO_PLANTATION: Sprout,
  DRIP_IRRIGATION: Droplets,
  SOLAR_SETUP: Sun,
};

export const SoilEstateManagementPage: React.FC = () => {
  const { L, statusLabel } = useErpLang();
  const toast = useToast();
  const queryClient = useQueryClient();
  const hasToken = Boolean(getAccessToken());

  const [activeTab, setActiveTab] = useState<SoilTab>('addons');

  // Soil Lab Modal State
  const [editingSoil, setEditingSoil] = useState<SoilTestRequestRecord | null>(null);
  const [soilForm, setSoilForm] = useState({
    status_update: 'REPORT_GENERATED',
    bearing_capacity: '185 kN/m² (Good SBC)',
    ph_level: '6.8',
    organic_carbon_percent: '0.68',
    nitrogen_kg_ha: '280',
    phosphorus_kg_ha: '22',
    potassium_kg_ha: '210',
    soil_health_grade: 'OPTIMAL',
    recommended_crops: 'Coconut, Guava, Mango, Moringa, Turmeric',
    recommendations: 'Suitable for shallow RCC farmhouse foundation & organic fruit orchard drip irrigation.',
  });

  // New Estate Add-on Modal
  const [showAddAddon, setShowAddAddon] = useState(false);
  const [addonForm, setAddonForm] = useState({
    booking_id: '',
    plot_id: '',
    addon_type: 'FARMHOUSE_CONSTRUCTION',
    package_title: '1-BHK Eco Garden Farmhouse (650 Sq.Ft)',
    estimated_cost: '850000',
    maintenance_notes: 'Foundation prep & borewell line inspection scheduled.',
  });

  // Update Estate Add-on Modal
  const [editingAddon, setEditingAddon] = useState<EstateAddonRecord | null>(null);
  const [addonUpdateForm, setAddonUpdateForm] = useState({
    milestone_status: 'IN_PROGRESS',
    completion_percent: '45',
    maintenance_notes: '',
  });

  const { data: soilTypesRes } = useQuery({
    queryKey: ['erpSoilTypes'],
    queryFn: soilApi.getSoilTypes,
    retry: 0,
  });

  const { data: testReqRes } = useQuery({
    queryKey: ['erpSoilTestRequests'],
    queryFn: () => soilApi.listSoilTests({ limit: 100 }),
    enabled: hasToken,
    retry: 0,
  });

  const { data: addonsRes } = useQuery({
    queryKey: ['erpEstateAddons'],
    queryFn: () => soilApi.listEstateAddons(),
    enabled: hasToken,
    retry: 0,
  });

  const { data: bookingsRes } = useQuery({
    queryKey: ['erpSoilBookings'],
    queryFn: () => landAllocationApi.listAllAllocations({ limit: 100 }),
    enabled: hasToken,
    retry: 0,
  });

  const { data: plotsRes } = useQuery({
    queryKey: ['erpSoilPlots'],
    queryFn: () => landApi.getLands({ limit: 100 }),
    retry: 0,
  });

  const soilTypes: any[] = soilTypesRes?.data || [];
  const soilRequests: SoilTestRequestRecord[] = testReqRes?.data || [];
  const estateAddons: EstateAddonRecord[] = addonsRes?.data || [];
  const bookings: PlotBookingRecord[] = bookingsRes?.data || [];
  const plots: ErpPlotRecord[] = plotsRes?.data || [];

  const plotById = useMemo(() => {
    const map = new Map<string, ErpPlotRecord>();
    plots.forEach((p) => map.set(p.id, p));
    return map;
  }, [plots]);

  const updateSoilMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, any> }) =>
      soilApi.updateSoilTest(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['erpSoilTestRequests'] });
      setEditingSoil(null);
      toast.success(L('Soil Report Updated', 'மண் அறிக்கை புதுப்பிக்கப்பட்டது'));
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to update soil report'),
  });

  const createAddonMutation = useMutation({
    mutationFn: soilApi.createEstateAddon,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['erpEstateAddons'] });
      setShowAddAddon(false);
      toast.success(L('Estate Add-on Created', 'பண்ணை வசதி திட்டம் சேர்க்கப்பட்டது'));
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to create estate add-on'),
  });

  const updateAddonMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, any> }) =>
      soilApi.updateEstateAddon(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['erpEstateAddons'] });
      setEditingAddon(null);
      toast.success(L('Estate Milestone Updated', 'பண்ணை பணி நிலை புதுப்பிக்கப்பட்டது'));
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to update milestone'),
  });

  const kpiItems: KpiItem[] = [
    {
      id: 'addons',
      label: L('Managed Estate Projects', 'பண்ணை மேம்பாட்டுத் திட்டங்கள்'),
      value: estateAddons.length,
      sub: `${estateAddons.filter((a) => a.milestone_status === 'COMPLETED').length} ${L('Completed', 'முடிந்தது')}`,
      icon: Sprout,
      borderL: 'border-l-[#065f46]',
      iconWrap: 'bg-emerald-50 text-[#065f46]',
      isActive: activeTab === 'addons',
      onClick: () => setActiveTab('addons'),
    },
    {
      id: 'lab',
      label: L('Soil Lab Test Reports', 'மண் ஆய்வக அறிக்கைகள்'),
      value: soilRequests.length,
      sub: `${soilRequests.filter((r) => r.status === 'PENDING').length} ${L('Pending Lab', 'ஆய்வு நிலுவை')}`,
      icon: FlaskConical,
      borderL: 'border-l-amber-500',
      iconWrap: 'bg-amber-50 text-amber-800',
      isActive: activeTab === 'lab',
      onClick: () => setActiveTab('lab'),
    },
    {
      id: 'guide',
      label: L('Reference Soil Profiles', 'மண் வகை வழிகாட்டி'),
      value: soilTypes.length,
      sub: L('Geotechnical & Agro catalog', 'கட்டுமானம் & வேளாண்மை'),
      icon: Layers,
      borderL: 'border-l-emerald-600',
      iconWrap: 'bg-emerald-50 text-emerald-700',
      isActive: activeTab === 'guide',
      onClick: () => setActiveTab('guide'),
    },
  ];

  return (
    <div className="space-y-6 page-transition">
      <ErpSessionNotice />

      <ModuleBanner
        icon={<Sprout className="w-6 h-6" />}
        title={L('Soil Health & Managed Estate Operations', 'மண் வளம் & பண்ணை மேம்பாட்டுப் பணிகள்')}
        subtitle={L(
          'Manage geotechnical/NPK soil lab reports and post-sale Farmhouse, Plantation, Drip & Solar add-ons.',
          'மண் பரிசோதனை அறிக்கைகள் மற்றும் பண்ணை வீடு, தோட்டம், சொட்டுநீர், சோலார் திட்டங்களை நிர்வகிக்கவும்.'
        )}
        primaryAction={{
          label: L('Add Estate Add-on', 'புதிய பண்ணை திட்டம்'),
          icon: <Plus className="w-4 h-4" />,
          onClick: () => setShowAddAddon(true),
        }}
      />

      <KpiGrid items={kpiItems} />

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'addons', label: L('Estate Add-ons (Farmhouse / Agro)', 'பண்ணை வசதிகள் (வீடு / தோட்டம்)') },
          { id: 'lab', label: L('Soil Lab Requests & Metrics', 'மண் ஆய்வக சோதனைகள்') },
          { id: 'guide', label: L('Soil Engineering Reference (8 Types)', '8 வகை மண் குறிப்பு') },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as SoilTab)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#065f46] text-white border-[#065f46]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Estate Add-ons */}
      {activeTab === 'addons' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {estateAddons.length === 0 ? (
            <Card className="md:col-span-2 p-10 text-center text-xs text-slate-600">
              {L('No estate add-on projects recorded yet.', 'பண்ணை மேம்பாட்டுப் பணிகள் இன்னும் பதிவு செய்யப்படவில்லை.')}
            </Card>
          ) : (
            estateAddons.map((addon) => {
              const Icon = ADDON_ICONS[addon.addon_type] || Sprout;
              const plot = addon.plot_id ? plotById.get(addon.plot_id) : undefined;
              return (
                <Card key={addon.id} className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-[#065f46] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </span>
                      <div>
                        <span className="font-mono text-[11px] font-bold text-[#065f46]">{addon.addon_code}</span>
                        <h3 className="text-sm font-extrabold text-slate-950">{addon.package_title}</h3>
                        <p className="text-[11px] text-slate-500">
                          {statusLabel(addon.addon_type)} {plot ? `• ${plot.plot_number} (${plot.layout_name})` : ''}
                        </p>
                      </div>
                    </div>
                    <Badge variant={getStatusBadgeVariant(addon.milestone_status)} size="sm">
                      {statusLabel(addon.milestone_status)}
                    </Badge>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold text-slate-700">
                      <span>{L('Completion Progress', 'பணி முன்னேற்றம்')}</span>
                      <span className="font-mono text-[#065f46]">{addon.completion_percent}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#065f46] to-[#10b981] rounded-full"
                        style={{ width: `${Math.min(100, Number(addon.completion_percent || 0))}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500">{L('Est. Cost:', 'மதிப்பீடு:')} </span>
                      <strong className="text-slate-950">{formatINR(Number(addon.estimated_cost || 0))}</strong>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingAddon(addon);
                        setAddonUpdateForm({
                          milestone_status: addon.milestone_status,
                          completion_percent: String(addon.completion_percent || 0),
                          maintenance_notes: addon.maintenance_notes || '',
                        });
                      }}
                    >
                      {L('Update Progress', 'நிலையை மாற்று')}
                    </Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Soil Lab Reports */}
      {activeTab === 'lab' && (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-600">
                  <th className="py-3 px-4">{L('Customer & Site', 'வாடிக்கையாளர் & இடம்')}</th>
                  <th className="py-3 px-4">{L('Category', 'பிரிவு')}</th>
                  <th className="py-3 px-4">{L('pH & Grade', 'pH & தரம்')}</th>
                  <th className="py-3 px-4">{L('Bearing Capacity / NPK', 'தாங்கும் திறன் / NPK')}</th>
                  <th className="py-3 px-4">{L('Status', 'நிலை')}</th>
                  <th className="py-3 px-4 text-right">{L('Action', 'செயல்')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {soilRequests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">
                      {L('No soil test requests logged yet.', 'மண் சோதனை பதிவுகள் இல்லை.')}
                    </td>
                  </tr>
                ) : (
                  soilRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-emerald-50/35">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-950">{req.customer_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {req.site_location} {req.survey_number ? `• ${req.survey_number}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#065f46]">{req.test_category}</td>
                      <td className="py-3 px-4">
                        <div>pH: <strong>{req.ph_level ?? 'Pending'}</strong></div>
                        {req.soil_health_grade && (
                          <div className="text-[11px] text-emerald-700 font-bold">{req.soil_health_grade}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-700">
                        <div>{req.bearing_capacity_measured || 'Awaiting lab test'}</div>
                        {(req.nitrogen_kg_ha || req.phosphorus_kg_ha || req.potassium_kg_ha) && (
                          <div className="font-mono text-slate-500">
                            N:{req.nitrogen_kg_ha ?? '-'} P:{req.phosphorus_kg_ha ?? '-'} K:{req.potassium_kg_ha ?? '-'}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={getStatusBadgeVariant(req.status)} size="sm">
                          {statusLabel(req.status)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingSoil(req);
                            setSoilForm({
                              status_update: 'REPORT_GENERATED',
                              bearing_capacity: req.bearing_capacity_measured || '185 kN/m²',
                              ph_level: String(req.ph_level || '6.8'),
                              organic_carbon_percent: String(req.organic_carbon_percent || '0.68'),
                              nitrogen_kg_ha: String(req.nitrogen_kg_ha || '280'),
                              phosphorus_kg_ha: String(req.phosphorus_kg_ha || '22'),
                              potassium_kg_ha: String(req.potassium_kg_ha || '210'),
                              soil_health_grade: req.soil_health_grade || 'OPTIMAL',
                              recommended_crops: req.recommended_crops || 'Coconut, Mango, Guava, Turf Lawn',
                              recommendations: req.engineer_recommendations || 'Clear red loamy strata suitable for 1-2 floor villas & drip orchards.',
                            });
                          }}
                        >
                          {L('Update Lab Report', 'அறிக்கை பதிவு')}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Tab 3: Soil Types Master Guide */}
      {activeTab === 'guide' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {soilTypes.map((st: any) => (
            <Card key={st.id || st.code} className="p-4 space-y-2 text-xs">
              <div className="font-serif font-extrabold text-sm text-[#042017]">{st.name_en}</div>
              <div className="text-[11px] font-semibold text-emerald-700">{st.name_ta}</div>
              <p className="text-slate-600 line-clamp-3">{st.characteristics}</p>
              <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
                <div><strong>Bearing Capacity:</strong> {st.bearing_capacity_range}</div>
                <div><strong>Drainage:</strong> {st.drainage}</div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Modal: Create Estate Add-on */}
      <Modal
        isOpen={showAddAddon}
        onClose={() => setShowAddAddon(false)}
        title={L('Create Managed Estate Add-on', 'புதிய பண்ணை வசதி திட்டம்')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createAddonMutation.mutate({
              booking_id: addonForm.booking_id || undefined,
              plot_id: addonForm.plot_id || undefined,
              addon_type: addonForm.addon_type,
              package_title: addonForm.package_title,
              estimated_cost: Number(addonForm.estimated_cost || 0),
              maintenance_notes: addonForm.maintenance_notes || undefined,
            });
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-bold text-slate-700 mb-1">{L('Linked Plot Booking', 'இணைக்கப்பட்ட மனை முன்பதிவு')}</label>
            <select
              value={addonForm.booking_id}
              onChange={(e) => setAddonForm({ ...addonForm, booking_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
            >
              <option value="">{L('Select plot booking (optional)', 'முன்பதிவைத் தேர்ந்தெடுக்கவும்')}</option>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.booking_number} • {plotById.get(b.plot_id)?.plot_number || 'Plot'} ({b.booking_status})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">{L('Add-on Category', 'திட்ட வகை')}</label>
            <select
              value={addonForm.addon_type}
              onChange={(e) => setAddonForm({ ...addonForm, addon_type: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
            >
              <option value="FARMHOUSE_CONSTRUCTION">Farmhouse Construction</option>
              <option value="FRUIT_AGRO_PLANTATION">Fruit &amp; Agro Plantation</option>
              <option value="DRIP_IRRIGATION">Drip Irrigation Setup</option>
              <option value="SOLAR_SETUP">Solar Power Setup</option>
            </select>
          </div>
          <Input
            label={L('Package Title', 'திட்டத்தின் பெயர்')}
            value={addonForm.package_title}
            onChange={(e) => setAddonForm({ ...addonForm, package_title: e.target.value })}
            required
          />
          <Input
            label={L('Estimated Cost (INR)', 'மதிப்பீட்டுச் செலவு (₹)')}
            type="number"
            value={addonForm.estimated_cost}
            onChange={(e) => setAddonForm({ ...addonForm, estimated_cost: e.target.value })}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowAddAddon(false)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={createAddonMutation.isPending}>
              {L('Create Add-on', 'சேர்க்கவும்')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Update Estate Add-on Progress */}
      <Modal
        isOpen={!!editingAddon}
        onClose={() => setEditingAddon(null)}
        title={L('Update Estate Milestone', 'பண்ணை பணி நிலை புதுப்பிப்பு')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editingAddon) return;
            updateAddonMutation.mutate({
              id: editingAddon.id,
              payload: {
                milestone_status: addonUpdateForm.milestone_status,
                completion_percent: Number(addonUpdateForm.completion_percent || 0),
                maintenance_notes: addonUpdateForm.maintenance_notes,
              },
            });
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-bold text-slate-700 mb-1">{L('Milestone Status', 'பணி நிலை')}</label>
            <select
              value={addonUpdateForm.milestone_status}
              onChange={(e) => setAddonUpdateForm({ ...addonUpdateForm, milestone_status: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
            >
              <option value="PLANNED">PLANNED</option>
              <option value="SOIL_PREP">SOIL_PREP</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="INSPECTION">INSPECTION</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="ON_HOLD">ON_HOLD</option>
            </select>
          </div>
          <Input
            label={L('Completion Percent (0-100%)', 'முடிவு சதவீதம் (0-100%)')}
            type="number"
            min="0"
            max="100"
            value={addonUpdateForm.completion_percent}
            onChange={(e) => setAddonUpdateForm({ ...addonUpdateForm, completion_percent: e.target.value })}
          />
          <Input
            label={L('Supervisor Notes', 'மேற்பார்வையாளர் குறிப்பு')}
            value={addonUpdateForm.maintenance_notes}
            onChange={(e) => setAddonUpdateForm({ ...addonUpdateForm, maintenance_notes: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEditingAddon(null)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={updateAddonMutation.isPending}>
              {L('Save Progress', 'சேமிக்கவும்')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Update Soil Report */}
      <Modal
        isOpen={!!editingSoil}
        onClose={() => setEditingSoil(null)}
        title={L('Update Soil Lab Report', 'மண் பரிசோதனை முடிவு பதிவு')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editingSoil) return;
            updateSoilMutation.mutate({
              id: editingSoil.id,
              payload: {
                status_update: soilForm.status_update,
                bearing_capacity: soilForm.bearing_capacity,
                ph_level: Number(soilForm.ph_level),
                organic_carbon_percent: Number(soilForm.organic_carbon_percent),
                nitrogen_kg_ha: Number(soilForm.nitrogen_kg_ha),
                phosphorus_kg_ha: Number(soilForm.phosphorus_kg_ha),
                potassium_kg_ha: Number(soilForm.potassium_kg_ha),
                soil_health_grade: soilForm.soil_health_grade,
                recommended_crops: soilForm.recommended_crops,
                recommendations: soilForm.recommendations,
              },
            });
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Status</label>
              <select
                value={soilForm.status_update}
                onChange={(e) => setSoilForm({ ...soilForm, status_update: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="SAMPLE_COLLECTED">SAMPLE_COLLECTED</option>
                <option value="TESTING">TESTING</option>
                <option value="REPORT_GENERATED">REPORT_GENERATED</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Soil Health Grade</label>
              <select
                value={soilForm.soil_health_grade}
                onChange={(e) => setSoilForm({ ...soilForm, soil_health_grade: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="OPTIMAL">OPTIMAL</option>
                <option value="GOOD">GOOD</option>
                <option value="NEEDS_AMENDMENT">NEEDS_AMENDMENT</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Bearing Capacity (SBC)"
              value={soilForm.bearing_capacity}
              onChange={(e) => setSoilForm({ ...soilForm, bearing_capacity: e.target.value })}
            />
            <Input
              label="pH Level"
              value={soilForm.ph_level}
              onChange={(e) => setSoilForm({ ...soilForm, ph_level: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Input
              label="Nitrogen (kg/ha)"
              value={soilForm.nitrogen_kg_ha}
              onChange={(e) => setSoilForm({ ...soilForm, nitrogen_kg_ha: e.target.value })}
            />
            <Input
              label="Phosphorus (kg/ha)"
              value={soilForm.phosphorus_kg_ha}
              onChange={(e) => setSoilForm({ ...soilForm, phosphorus_kg_ha: e.target.value })}
            />
            <Input
              label="Potassium (kg/ha)"
              value={soilForm.potassium_kg_ha}
              onChange={(e) => setSoilForm({ ...soilForm, potassium_kg_ha: e.target.value })}
            />
          </div>
          <Input
            label="Recommended Crops"
            value={soilForm.recommended_crops}
            onChange={(e) => setSoilForm({ ...soilForm, recommended_crops: e.target.value })}
          />
          <Input
            label="Engineer Notes"
            value={soilForm.recommendations}
            onChange={(e) => setSoilForm({ ...soilForm, recommendations: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEditingSoil(null)}>
              {L('Cancel', 'ரத்து')}
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={updateSoilMutation.isPending}>
              {L('Save Lab Report', 'சேமிக்கவும்')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
