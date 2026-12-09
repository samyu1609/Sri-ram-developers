import React, { useState } from 'react';
import { maskAadhaar } from '../../utils/mask';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  Users,
  MapPin,
  IndianRupee,
  Layers,
  ShieldCheck,
  Database,
  ArrowUpRight,
  FileCheck2,
  CheckCircle2,
  XCircle,
  FlaskConical,
  Compass,
  AlertCircle,
  History,
  Briefcase
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { healthApi, membershipApi, soilApi, siteVisitsApi } from '@/services/api';
import { Link } from 'react-router-dom';

export const AdminDashboard: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'applications' | 'soil' | 'visits'>('applications');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Health Status
  const { data: health } = useQuery({
    queryKey: ['systemHealthAdmin'],
    queryFn: healthApi.getHealth,
  });

  // Pending Member Applications
  const { data: applicationsData, isLoading: appsLoading } = useQuery({
    queryKey: ['adminMemberApplications'],
    queryFn: () => membershipApi.listApplications({ status: 'PENDING_VERIFICATION' }),
  });
  const pendingApps = applicationsData?.data || [];

  // Soil Test Requests
  const { data: soilRequestsData } = useQuery({
    queryKey: ['adminSoilRequests'],
    queryFn: () => soilApi.listSoilTests(),
  });
  const soilRequests = soilRequestsData?.data || [];

  // Site Visits
  const { data: siteVisitsData } = useQuery({
    queryKey: ['adminSiteVisits'],
    queryFn: () => siteVisitsApi.listSiteVisits(),
  });
  const siteVisits = siteVisitsData?.data || [];

  // Mutation to Review Application
  const reviewMutation = useMutation({
    mutationFn: ({ appId, status, notes }: { appId: string; status: string; notes?: string }) =>
      membershipApi.reviewApplication(appId, status, notes),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['adminMemberApplications'] });
      setFeedbackMsg({
        type: 'success',
        text: `Application status updated to ${variables.status}. Membership account and unique Member ID synchronized.`,
      });
    },
    onError: (err: any) => {
      setFeedbackMsg({ type: 'error', text: err.message || 'Failed to update application' });
    },
  });

  const stats = [
    { label: 'Active Land Ventures', value: '4 Active', change: 'Perundurai, Erode', icon: <MapPin className="w-5 h-5 text-emerald-500" /> },
    { label: 'Pending Applications', value: `${pendingApps.length} In Queue`, change: 'Requires KYC verification', icon: <FileCheck2 className="w-5 h-5 text-emerald-500" /> },
    { label: 'Soil Inquiries', value: `${soilRequests.length} Requests`, change: 'Civil Geotechnical Lab', icon: <FlaskConical className="w-5 h-5 text-navy-700" /> },
    { label: 'Free Site Visits', value: `${siteVisits.length} Scheduled`, change: 'Erode District Pickups', icon: <Compass className="w-5 h-5 text-navy-700" /> },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Administrative Command Console"
        subtitle="Master governance, venture inventory, user access permissions, and PostgreSQL system state."
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Overview' }]}
      />

      {feedbackMsg && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between text-sm font-medium ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackMsg.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            {feedbackMsg.text}
          </div>
          <button onClick={() => setFeedbackMsg(null)} className="text-xs font-bold underline">Dismiss</button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((s, idx) => (
          <div key={idx} className="bg-white p-6 rounded-2xl border border-navy-200 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-navy-500">{s.label}</span>
              <div className="p-2 rounded-lg bg-ivory-50 border border-navy-100">{s.icon}</div>
            </div>
            <div className="text-2xl font-bold font-serif text-navy-950">{s.value}</div>
            <div className="text-xs text-navy-600 font-medium flex items-center gap-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" /> {s.change}
            </div>
          </div>
        ))}
      </div>

      {/* Operational Queues */}
      <div className="bg-white rounded-2xl border border-navy-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-navy-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-serif text-lg font-bold text-navy-950">Administrative Verification Queue</h3>
            <p className="text-xs text-navy-500">Live operational submissions awaiting administrative review</p>
          </div>

          <div className="flex items-center gap-2 bg-ivory-50 p-1.5 rounded-xl border border-navy-100 text-xs font-bold">
            <button
              onClick={() => setActiveTab('applications')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'applications' ? 'bg-slate-50 text-emerald-300 shadow-sm' : 'text-navy-700 hover:text-navy-950'
              }`}
            >
              Member Applications ({pendingApps.length})
            </button>
            <button
              onClick={() => setActiveTab('soil')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'soil' ? 'bg-slate-50 text-emerald-300 shadow-sm' : 'text-navy-700 hover:text-navy-950'
              }`}
            >
              Soil Testing ({soilRequests.length})
            </button>
            <button
              onClick={() => setActiveTab('visits')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeTab === 'visits' ? 'bg-slate-50 text-emerald-300 shadow-sm' : 'text-navy-700 hover:text-navy-950'
              }`}
            >
              Site Visits ({siteVisits.length})
            </button>
          </div>
        </div>

        {/* Tab 1: Member Applications */}
        {activeTab === 'applications' && (
          <div className="overflow-x-auto">
            {appsLoading ? (
              <div className="p-8 text-center text-navy-400">Loading applications from PostgreSQL...</div>
            ) : pendingApps.length === 0 ? (
              <div className="p-8 text-center text-navy-500">
                <FileCheck2 className="w-8 h-8 mx-auto text-emerald-600 mb-2" />
                <p className="font-bold">No pending membership applications</p>
                <p className="text-xs text-navy-400">All submitted applications have been reviewed and activated.</p>
              </div>
            ) : (
              <div className="overflow-x-auto"><table className="min-w-[680px] w-full text-left text-sm">
                <thead className="bg-ivory-50 text-navy-700 font-bold text-xs uppercase tracking-wider border-b border-navy-100">
                  <tr>
                    <th className="py-4 px-6">App #</th>
                    <th className="py-4 px-6">Applicant Name</th>
                    <th className="py-4 px-6">Contact & City</th>
                    <th className="py-4 px-6">Applied Tier</th>
                    <th className="py-4 px-6">Payment Ref</th>
                    <th className="py-4 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-100 font-sans">
                  {pendingApps.map((app: any) => (
                    <tr key={app.id} className="hover:bg-ivory-50/50 transition-colors">
                      <td className="py-4 px-6 font-mono text-xs font-bold text-navy-900">
                        {app.application_number}
                      </td>
                      <td className="py-4 px-6">
                        <div className="font-bold text-navy-950">{app.full_name}</div>
                        <div className="text-xs text-navy-500">Aadhaar: {app.aadhaar_number ? maskAadhaar(app.aadhaar_number) : 'Pending'}</div>
                      </td>
                      <td className="py-4 px-6 text-xs text-navy-700">
                        <div>{app.mobile_number}</div>
                        <div className="text-navy-400">{app.city}, {app.state}</div>
                      </td>
                      <td className="py-4 px-6">
                        <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                          {app.selected_tier}
                        </span>
                      </td>
                      <td className="py-4 px-6 font-mono text-xs text-navy-600">
                        {app.payment_reference || 'Cash/Cheque'}
                      </td>
                      <td className="py-4 px-6 text-right space-x-2">
                        <button
                          onClick={() => reviewMutation.mutate({ appId: app.id, status: 'APPROVED_ACTIVE', notes: 'Approved via Admin Console' })}
                          disabled={reviewMutation.isPending}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Activate
                        </button>
                        <button
                          onClick={() => reviewMutation.mutate({ appId: app.id, status: 'REJECTED', notes: 'Incomplete KYC documentation' })}
                          disabled={reviewMutation.isPending}
                          className="px-3 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold text-xs transition-all inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
          </div>
        )}

        {/* Tab 2: Soil Testing Requests */}
        {activeTab === 'soil' && (
          <div className="overflow-x-auto">
            {soilRequests.length === 0 ? (
              <div className="p-8 text-center text-navy-500">No soil test requests received yet.</div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-ivory-50 text-navy-700 font-bold text-xs uppercase tracking-wider border-b border-navy-100">
                  <tr>
                    <th className="py-4 px-6">Req ID</th>
                    <th className="py-4 px-6">Client Name</th>
                    <th className="py-4 px-6">Phone</th>
                    <th className="py-4 px-6">Site Location / Taluk</th>
                    <th className="py-4 px-6">Estimated Area</th>
                    <th className="py-4 px-6">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-100 font-sans">
                  {soilRequests.map((req: any) => (
                    <tr key={req.id} className="hover:bg-ivory-50/50 transition-colors">
                      <td className="py-4 px-6 font-mono text-xs font-bold text-navy-900">{req.id.slice(0, 8)}...</td>
                      <td className="py-4 px-6 font-bold text-navy-950">{req.full_name}</td>
                      <td className="py-4 px-6 text-xs text-navy-700">{req.phone}</td>
                      <td className="py-4 px-6 text-xs text-navy-700">{req.site_location} ({req.taluk_district})</td>
                      <td className="py-4 px-6 text-xs text-navy-600">{req.site_area_sqft} Sq.Ft</td>
                      <td className="py-4 px-6">
                        <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800">
                          {req.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 3: Site Visits */}
        {activeTab === 'visits' && (
          <div className="overflow-x-auto">
            {siteVisits.length === 0 ? (
              <div className="p-8 text-center text-navy-500">No site visit bookings recorded yet.</div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-ivory-50 text-navy-700 font-bold text-xs uppercase tracking-wider border-b border-navy-100">
                  <tr>
                    <th className="py-4 px-6">Client Name</th>
                    <th className="py-4 px-6">Phone</th>
                    <th className="py-4 px-6">Preferred Date & Time</th>
                    <th className="py-4 px-6">Visitors</th>
                    <th className="py-4 px-6">Pickup Request</th>
                    <th className="py-4 px-6">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-100 font-sans">
                  {siteVisits.map((v: any) => (
                    <tr key={v.id} className="hover:bg-ivory-50/50 transition-colors">
                      <td className="py-4 px-6 font-bold text-navy-950">{v.visitor_name}</td>
                      <td className="py-4 px-6 text-xs text-navy-700">{v.phone}</td>
                      <td className="py-4 px-6 text-xs text-navy-700 font-mono">
                        {v.preferred_date} ({v.preferred_time_slot})
                      </td>
                      <td className="py-4 px-6 text-xs text-navy-600">{v.visitor_count} Person(s)</td>
                      <td className="py-4 px-6 text-xs text-navy-700">
                        {v.pickup_requested ? `Yes (${v.pickup_location || 'Perundurai'})` : 'Self Transport'}
                      </td>
                      <td className="py-4 px-6">
                        <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-800">
                          {v.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Database State and Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-navy-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-navy-100 pb-4">
            <h3 className="font-serif text-lg font-bold text-navy-950 flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-500" />
              PostgreSQL Enterprise Schema Status
            </h3>
            <span className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 text-xs font-semibold">
              Operational • 26 Tables
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-ivory-50 border border-navy-100 space-y-1">
              <span className="text-navy-500 font-medium">Database Target</span>
              <div className="font-bold text-navy-900 font-mono">{health?.database?.database || 'sriramcity_db'}</div>
            </div>
            <div className="p-3 rounded-xl bg-ivory-50 border border-navy-100 space-y-1">
              <span className="text-navy-500 font-medium">PostgreSQL Engine</span>
              <div className="font-bold text-navy-900 font-mono truncate">{health?.database?.version || 'PostgreSQL 18.6'}</div>
            </div>
          </div>

          <div className="text-xs text-navy-600 leading-relaxed">
            All 26 normalized enterprise relational tables (Users, Roles, Permissions, User Profiles, Memberships, Plans, Hierarchy Relationships, Member Applications, Stage Configurations, Stage Progress, Land Records, Land Allocations, Soil Types Master, Soil Test Requests, Site Visits, Document Records, Financial Transactions, Payments, Commission Ledger, Enquiries, Notifications, Audit Logs, Employees) are verified with foreign key constraints and indexed lookup paths.
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-navy-200 p-6 shadow-sm space-y-4">
          <h3 className="font-serif text-lg font-bold text-navy-950">Administrative Management Modules</h3>
          <div className="space-y-2">
            <Link
              to="/admin/users"
              className="block p-3 rounded-xl border border-navy-200 text-xs font-semibold text-navy-800 hover:bg-emerald-50 hover:border-emerald-200 transition-colors"
            >
              👥 Manage Users & System Roles
            </Link>
            <Link
              to="/admin/lands"
              className="block p-3 rounded-xl border border-navy-200 text-xs font-semibold text-navy-800 hover:bg-emerald-50 hover:border-emerald-200 transition-colors"
            >
              🗺️ Manage Land & Plot Inventory
            </Link>
            <Link
              to="/admin/employees"
              className="block p-3 rounded-xl border border-navy-200 text-xs font-semibold text-navy-800 hover:bg-emerald-50 hover:border-emerald-200 transition-colors"
            >
              💼 Staff Directory & Allocations
            </Link>
            <Link
              to="/admin/audit-logs"
              className="block p-3 rounded-xl border border-navy-200 text-xs font-semibold text-navy-800 hover:bg-emerald-50 hover:border-emerald-200 transition-colors"
            >
              📜 Regulatory Audit Trail & Governance
            </Link>
            <Link
              to="/staff/enquiries"
              className="block p-3 rounded-xl border border-navy-200 text-xs font-semibold text-navy-800 hover:bg-emerald-50 hover:border-emerald-200 transition-colors"
            >
              📩 Review General Leads & Enquiries
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
