import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/ui/PageHeader';
import { MessageSquare, Calendar, CheckCircle2, FlaskConical, MapPin, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { employeesApi, enquiryApi, siteVisitsApi, soilApi } from '@/services/api';
import { usePt } from '@/components/portal/i18n';

export const StaffDashboard: React.FC = () => {
  const { pt } = usePt();
  const { data: enquiriesRes } = useQuery({
    queryKey: ['staffEnquiriesOverview'],
    queryFn: () => enquiryApi.listEnquiries({ limit: 10 }),
  });

  const { data: visitsRes } = useQuery({
    queryKey: ['staffSiteVisitsOverview'],
    queryFn: () => siteVisitsApi.listSiteVisits({ limit: 10 }),
  });

  const { data: soilRes } = useQuery({
    queryKey: ['staffSoilOverview'],
    queryFn: () => soilApi.listSoilTests({ limit: 10 }),
  });
  const { data: assignmentRes, isLoading, isError } = useQuery({
    queryKey: ['staffAssignmentsOverview'],
    queryFn: employeesApi.getMyAssignments,
    retry: 0,
  });

  const enquiries = enquiriesRes?.data || [];
  const visits = visitsRes?.data || [];
  const soilTests = soilRes?.data || [];
  const assignmentData = assignmentRes?.data || {};
  const assignments = [...(assignmentData.enquiries || []), ...(assignmentData.site_visits || [])];

  return (
    <div className="space-y-8 pb-16">
      <PageHeader
        title={pt('portal.dash.staff.title','Staff Operations & Lead Management CRM')}
        subtitle={pt('portal.dash.staff.sub','Manage live prospect enquiries, coordinate scheduled site visits, and track geotechnical investigation requests.')}
        breadcrumbs={[{ label: pt('portal.dash.staff.crumb','Staff'), href: '/staff' }, { label: pt('portal.dash.overview','Overview') }]}
      />

      {isError && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{pt('portal.dash.staff.err',"Your assigned work could not be loaded. Use the relevant module to retry or contact an administrator.")}</div>}

      {/* Key Metric Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-navy-100 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-navy-500 uppercase">{pt('portal.dash.staff.k1',"Incoming Enquiries")}</span>
            <MessageSquare className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-3xl font-bold font-serif text-midnight">{isLoading ? '—' : enquiries.length} {pt('portal.dash.staff.leads','Leads')}</div>
          <div className="text-xs text-navy-500 font-medium">{pt('portal.dash.staff.k1s',"Assigned operational enquiries")}</div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-navy-100 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-navy-500 uppercase">{pt('portal.dash.staff.k2',"Site Visits Scheduled")}</span>
            <Calendar className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-3xl font-bold font-serif text-midnight">{isLoading ? '—' : visits.length} {pt('portal.dash.staff.booked','Booked')}</div>
          <div className="text-xs text-emerald-700 font-medium">{pt('portal.dash.staff.k2s',"Transportation Coordinated")}</div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-navy-100 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-navy-500 uppercase">{pt('portal.dash.staff.k3',"Soil Test Requests")}</span>
            <FlaskConical className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-3xl font-bold font-serif text-midnight">{isLoading ? '—' : soilTests.length} {pt('portal.dash.staff.pending','Pending')}</div>
          <div className="text-xs text-navy-500 font-medium">{pt('portal.dash.staff.k3s',"Geotechnical Engineering")}</div>
        </div>
      </div>

      <section className="rounded-3xl border border-navy-100 bg-white p-6 shadow-sm"><div className="mb-3 flex items-center justify-between"><div><span className="text-xs font-bold uppercase tracking-wider text-emerald-700">{pt('portal.dash.staff.wa',"Work assignments")}</span><h3 className="font-serif text-xl font-bold text-midnight">{pt('portal.dash.staff.mt',"My assigned tasks")}</h3></div><Link to="/staff/customers" className="text-sm font-semibold text-emerald-800">{pt('portal.dash.staff.cr',"Customer records")}</Link></div>{isLoading ? <p className="text-sm text-slate-500">{pt('portal.dash.staff.load',"Loading assigned work\u2026")}</p> : assignments.length ? <ul className="divide-y">{assignments.slice(0, 10).map((item: any) => <li key={item.id || item.assignment_id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span>{item.title || item.enquiry_title || item.customer_name || pt('portal.dash.staff.rec','Assigned record')}</span><span className="text-slate-500">{item.status || 'Assigned'}</span></li>)}</ul> : <p className="text-sm text-slate-500">{pt('portal.dash.staff.none',"No additional tasks have been assigned.")}</p>}</section>

      {/* Scheduled Site Visits CRM Preview */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-navy-100 shadow-luxury space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-navy-100">
          <div>
            <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider block">{pt('portal.dash.staff.tours',"CRM Field Tours")}</span>
            <h3 className="font-serif text-xl font-bold text-midnight">{pt('portal.dash.staff.up',"Upcoming Site Visits")}</h3>
          </div>
          <Link to="/staff/enquiries">
            <Button variant="outline" size="sm">
              {pt('portal.dash.staff.all',"View All Leads")}
            </Button>
          </Link>
        </div>

        {visits.length === 0 ? (
          <p className="text-xs text-navy-500 py-4">{pt('portal.dash.staff.nov',"No site visits scheduled for this period.")}</p>
        ) : (
          <div className="divide-y divide-navy-50">
            {visits.slice(0, 5).map((v: any) => (
              <div key={v.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-bold text-midnight text-sm">{v.customer_name} ({v.customer_phone})</div>
                  <div className="text-xs text-navy-500 flex items-center gap-2">
                    <span>{pt('portal.dash.staff.proj','Project')}: {v.project_name}</span>
                    <span>•</span>
                    <span>{pt('portal.dash.staff.date','Date')}: {new Date(v.scheduled_datetime).toLocaleString()}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {v.pickup_required && (
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      {pt('portal.dash.staff.pickup','Pickup')}: {v.pickup_location || pt('portal.dash.yes','Yes')}
                    </span>
                  )}
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                    {v.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Enquiries CRM Link */}
      <div className="bg-midnight rounded-3xl p-6 sm:p-8 text-ivory-50 flex flex-col sm:flex-row items-center justify-between gap-4 border border-emerald-500/40">
        <div className="space-y-1 text-center sm:text-left">
          <h3 className="font-serif text-xl font-bold">{pt('portal.dash.staff.cons',"Comprehensive Lead Ingestion Console")}</h3>
          <p className="text-xs text-ivory-300">{pt('portal.dash.staff.cons2',"Update interaction logs, follow-up dates, and conversion notes for every incoming prospect.")}</p>
        </div>
        <Link to="/staff/enquiries">
          <Button variant="gold" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
            {pt('portal.dash.staff.open',"Open Enquiry CRM")}
          </Button>
        </Link>
      </div>
    </div>
  );
};
