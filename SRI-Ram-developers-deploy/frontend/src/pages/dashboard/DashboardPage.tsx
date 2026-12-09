import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Building2, CreditCard, FileCheck2, Map, Users } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { usePt } from '@/components/portal/i18n';
import { authApi, constructionApi, financialApi, landAllocationApi, landApi, membershipApi, siteVisitsApi, enquiryApi } from '@/services/api';

interface DashboardPageProps { onNavigate: (module: string, itemId?: string) => void }
const rows = (r: any) => Array.isArray(r?.data) ? r.data : [];

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { pt } = usePt();
  const users = useQuery({ queryKey: ['admin-summary-users'], queryFn: () => authApi.listUsers({ skip: 0, limit: 100 }) });
  const activeAccounts = useQuery({ queryKey: ['admin-summary-active'], queryFn: () => authApi.listUsers({ is_active: true, skip: 0, limit: 1 }) });
  const leaders = useQuery({ queryKey: ['admin-summary-leaders'], queryFn: () => authApi.listUsers({ role_filter: 'LEADER', skip: 0, limit: 1 }) });
  const members = useQuery({ queryKey: ['admin-summary-members'], queryFn: () => authApi.listUsers({ role_filter: 'MEMBER', skip: 0, limit: 1 }) });
  const applications = useQuery({ queryKey: ['admin-summary-apps'], queryFn: () => membershipApi.listApplications({ skip: 0, limit: 100 }) });
  const plots = useQuery({ queryKey: ['admin-summary-plots'], queryFn: () => landApi.getLands({ skip: 0, limit: 100 }) });
  const bookings = useQuery({ queryKey: ['admin-summary-bookings'], queryFn: () => landAllocationApi.listAllAllocations({ skip: 0, limit: 100 }) });
  const payments = useQuery({ queryKey: ['admin-summary-payments'], queryFn: () => financialApi.listPayments({ skip: 0, limit: 100 }) });
  const enquiries = useQuery({ queryKey: ['admin-summary-enquiries'], queryFn: () => enquiryApi.listEnquiries({ skip: 0, limit: 100 }) });
  const visits = useQuery({ queryKey: ['admin-summary-visits'], queryFn: () => siteVisitsApi.listSiteVisits({ skip: 0, limit: 100 }) });
  const construction = useQuery({ queryKey: ['admin-summary-construction'], queryFn: () => constructionApi.listProjects(100) });
  const all = [users, activeAccounts, leaders, members, applications, plots, bookings, payments, enquiries, visits, construction];
  const loading = all.some((q) => q.isLoading);
  const failed = all.some((q) => q.isError);
  const people = rows(users.data), appRows = rows(applications.data), plotRows = rows(plots.data), bookingRows = rows(bookings.data), paymentRows = rows(payments.data);
  const pending = appRows.filter((x: any) => ['PENDING', 'PENDING_VERIFICATION', 'PENDING_APPROVAL'].includes(String(x.status || x.application_status).toUpperCase())).length;
  const activeUsers = activeAccounts.data?.meta?.total ?? people.filter((x: any) => x.is_active !== false).length;
  const totalUsers = users.data?.meta?.total ?? people.length;
  const totalLeaders = leaders.data?.meta?.total ?? rows(leaders.data).length;
  const totalMembers = members.data?.meta?.total ?? rows(members.data).length;
  const card = (label: string, value: number | string, Icon: any, link: string) => <button key={label} onClick={() => onNavigate(link)} className="rounded-2xl border border-emerald-100 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><div className="flex items-center justify-between text-sm text-slate-600"><span>{label}</span><Icon className="h-5 w-5 text-emerald-700" /></div><div className="mt-3 text-3xl font-semibold text-emerald-950">{loading ? '—' : value}</div></button>;
  const actions = [
    [pt('portal.dash.act.users','Member & leader directory'), 'users'], [pt('portal.dash.act.customers','Customer records and KYC'), 'customers'], [pt('portal.dash.act.employees','Staff and employees'), 'employees'], [pt('portal.dash.act.team','Network hierarchy'), 'team'], [pt('portal.dash.act.land','Land inventory'), 'land'], [pt('portal.dash.act.payments','Payments & receipts'), 'payments'], [pt('portal.dash.act.booking','Plot booking and allocation'), 'erp/plot-booking'], [pt('portal.dash.act.construction','Construction and handover'), 'erp/construction'], [pt('portal.dash.act.leads','Enquiries and site visits'), 'erp/leads-crm'], [pt('portal.dash.act.audit','Audit history'), 'audit'], [pt('portal.dash.act.reports','Financial reports'), 'reports'], [pt('portal.dash.act.settings','System settings'), 'settings'],
  ];
  return <div className="space-y-7">
    <PageHeader title={pt('portal.dash.admin.title','Sri Ram City · Admin ERP')} subtitle={pt('portal.dash.admin.subtitle','Operational overview from authorized live records.')} breadcrumbs={[{ label: pt('portal.dash.admin.crumb','Admin'), href: '/admin' }, { label: pt('portal.dash.admin.cmd','Command center') }]} />
    {failed && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{pt('portal.dash.admin.failed','Some live modules could not be loaded. Use the module links to retry or inspect the connection.')}</div>}
    <section aria-label={pt('portal.dash.admin.overview','Company overview')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {card(pt('portal.dash.admin.accounts','Portal accounts'), totalUsers, Users, 'users')}{card(pt('portal.dash.admin.leaders','Leaders'), totalLeaders, Users, 'users')}{card(pt('portal.dash.admin.members','Members'), totalMembers, Users, 'customers')}{card(pt('portal.dash.admin.active','Active accounts (loaded)'), activeUsers, FileCheck2, 'users')}
      {card(pt('portal.dash.admin.pending','Pending approvals'), pending, FileCheck2, 'verification')}{card(pt('portal.dash.admin.plots','Available plots (loaded)'), plotRows.filter((x: any) => x.status === 'AVAILABLE').length, Map, 'land')}
      {card(pt('portal.dash.admin.bookings','Bookings'), bookingRows.length, Building2, 'erp/plot-booking')}{card(pt('portal.dash.admin.payments','Payments to review'), paymentRows.filter((x: any) => x.status === 'PENDING').length, CreditCard, 'payments')}{card(pt('portal.dash.admin.enquiries','Enquiries'), rows(enquiries.data).length, Users, 'erp/leads-crm')}{card(pt('portal.dash.admin.visits','Site visits'), rows(visits.data).length, Map, 'erp/leads-crm')}
    </section>
    <section className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold text-emerald-950">{pt('portal.dash.admin.ops','Operations')}</h2><p className="text-sm text-slate-600">{pt('portal.dash.admin.opsSub','Open secured modules and complete real workflows.')}</p></div><span className="text-sm text-slate-500">{pt('portal.dash.admin.cp','Construction projects')}: {loading ? '—' : rows(construction.data).length}</span></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{actions.map(([label, path]) => <button key={path} onClick={() => onNavigate(path)} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-left text-sm font-medium text-slate-800 hover:border-emerald-500 hover:bg-emerald-50"><span>{label}</span><ArrowRight className="h-4 w-4 text-emerald-700" /></button>)}</div>
    </section>
  </div>;
};
