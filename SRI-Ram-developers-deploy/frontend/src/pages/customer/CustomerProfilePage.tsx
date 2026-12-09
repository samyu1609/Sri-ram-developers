import React, { useState, useEffect } from 'react';
import { maskAadhaar, maskPan } from '../../utils/mask';
import { RoleBadge, Badge, getStatusBadgeVariant } from '../../components/common/Badge';
import { formatDate } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { customerService } from '../../services/customerService';
import { Customer } from '../../types';
import {
  ModuleBanner,
  LoadingState,
  StatusBadge,
} from '@/components/portal';
import {
  FullScreenReportPreview,
  exportRowsToExcel,
  printCorporateReport,
} from '../../components/enterprise';
import {
  User,
  Phone,
  Mail,
  CreditCard,
  Calendar,
  ShieldCheck,
  Users,
} from 'lucide-react';

export const CustomerProfilePage: React.FC = () => {
  const { user } = useAuth();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [reportMode, setReportMode] = useState(false);

  useEffect(() => {
    customerService.getAllCustomers().then((list) => {
      let matched = list.find((c) => c.id === user?.customerId);
      if (!matched && user?.email) {
        matched = list.find((c) => c.email.toLowerCase() === user.email.toLowerCase());
      }
      if (!matched) {
        matched = list.find((c) => c.id === 'SRC-MEM-1004') || list[0];
      }
      setCustomer(matched);
    });
  }, [user]);

  if (!customer) {
    return <LoadingState />;
  }

  const profileHeaders = ['Field Name', 'Registered Credential Value'];
  const profileRows: Array<Array<string | number>> = [
    ['Member ID', customer.id],
    ['Full Name', customer.name],
    ['Email', customer.email],
    ['Phone', customer.phone],
    ['KYC Status', customer.status],
    ['PAN Number', maskPan(customer.panNumber)],
    ['Aadhaar Number', maskAadhaar(customer.aadhaarNumber)],
    ['Present Address', `${customer.address.street}, ${customer.address.city}, ${customer.address.state} - ${customer.address.pincode}`],
    ['Permanent Address', customer.permanentAddress ? `${customer.permanentAddress.street}, ${customer.permanentAddress.city}, ${customer.permanentAddress.state} - ${customer.permanentAddress.pincode}` : '—'],
    ['Bank Name', customer.bankDetails.bankName],
    ['Account Number', customer.bankDetails.accountNumber],
    ['IFSC Code', customer.bankDetails.ifscCode],
    ['Nominee Name', `${customer.nominee.name} (${customer.nominee.relationship})`],
    ['Nominee DOB / Age', customer.nominee.dateOfBirth ? `${customer.nominee.dateOfBirth} / ${customer.nominee.age ?? ''} yrs` : '—'],
  ];

  const handlePrint = () => {
    printCorporateReport({
      title: `Member KYC & Banking Dossier — ${customer.name}`,
      subtitle: `Member ID: ${customer.id} · Status: ${customer.status}`,
      headers: profileHeaders,
      rows: profileRows,
    });
  };

  if (reportMode) {
    return (
      <FullScreenReportPreview
        title={`Member KYC & Bank Dossier — ${customer.name}`}
        subtitle="Sri Ram City Home Developers — Verified Identity & Nominee Statement"
        reportCode={`KYC-MEM-${customer.id}`}
        filtersSummary={`Joined: ${formatDate(customer.joinedDate)} | KYC Status: ${customer.status}`}
        kpis={[
          { label: 'Member ID', value: customer.id },
          { label: 'KYC Status', value: customer.status },
          { label: 'Joining Plan', value: '₹10,000' },
        ]}
        headers={profileHeaders}
        rows={profileRows}
        excelPrefix={`SriRamCity_${customer.id}_Profile`}
        onBack={() => setReportMode(false)}
      />
    );
  }

  return (
    <div className="space-y-6 page-transition">
      <ModuleBanner
        icon={<User className="w-6 h-6" />}
        title="My Profile & KYC Credentials"
        subtitle="Verified identity records, registered settlement banking account, and family nominee declaration."
        onPdfReport={() => setReportMode(true)}
        onExcelExport={() => exportRowsToExcel(profileHeaders, profileRows, `SriRamCity_${customer.id}_Profile`)}
        onPrintReport={handlePrint}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 border-t-4 border-t-brand-500 shadow-sm p-6 text-center space-y-4">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-brand-800 border-2 border-brand-500 text-brand-500 flex items-center justify-center text-2xl font-extrabold font-serif shadow-md">
            {customer.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">{customer.name}</h3>
            <div className="text-xs font-mono font-bold text-brand-800 mt-1">{customer.id}</div>
            {customer.referralReferenceId && (
              <div className="text-[11px] font-mono text-slate-600 mt-1">
                Referral Reference ID: {customer.referralReferenceId}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <RoleBadge role="CUSTOMER" size="sm" />
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-[11px] font-extrabold text-emerald-900">
              ₹10,000 Plan
            </span>
            <Badge variant={getStatusBadgeVariant(customer.status)} size="sm">
              {customer.status}
            </Badge>
          </div>

          <div className="pt-4 border-t border-slate-200 text-left text-xs space-y-2.5">
            <div className="flex items-center gap-2.5 text-slate-700">
              <Mail className="w-4 h-4 text-brand-800 shrink-0" />
              <span className="truncate font-medium">{customer.email}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700">
              <Phone className="w-4 h-4 text-brand-800 shrink-0" />
              <span className="font-medium">{customer.phone}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-700">
              <Calendar className="w-4 h-4 text-brand-800 shrink-0" />
              <span className="font-medium">Joined: {formatDate(customer.joinedDate)}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h4 className="text-xs font-extrabold text-brand-800 uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 pb-3">
              <ShieldCheck className="w-4 h-4" /> Government Identity &amp; Address Records
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-bold uppercase text-[10px] block">PAN Card Number</span>
                <span className="text-slate-900 font-mono font-bold text-sm mt-0.5 block">
                  {maskPan(customer.panNumber)}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Aadhaar Reference</span>
                <span className="text-slate-900 font-mono font-bold text-sm mt-0.5 block">
                  {maskAadhaar(customer.aadhaarNumber)}
                </span>
              </div>
              <div className="sm:col-span-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-bold uppercase text-[10px] block">
                  Present Address
                </span>
                <span className="text-slate-900 font-medium text-sm mt-0.5 block">
                  {customer.address.street}, {customer.address.city}, {customer.address.state} -{' '}
                  {customer.address.pincode}
                </span>
              </div>
              <div className="sm:col-span-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Permanent Address</span>
                <span className="text-slate-900 font-medium text-sm mt-0.5 block">
                  {customer.permanentAddress
                    ? `${customer.permanentAddress.street}, ${customer.permanentAddress.city}, ${customer.permanentAddress.state} - ${customer.permanentAddress.pincode}`
                    : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h4 className="text-xs font-extrabold text-brand-800 uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 pb-3">
              <CreditCard className="w-4 h-4" /> Registered Banking Information
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Bank Name</span>
                <span className="text-slate-900 font-bold text-sm mt-0.5 block">
                  {customer.bankDetails.bankName}
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Account Number</span>
                <span className="text-slate-900 font-mono font-bold text-sm mt-0.5 block">
                  {customer.bankDetails.accountNumber}
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-bold uppercase text-[10px] block">IFSC Code</span>
                <span className="text-slate-900 font-mono font-bold text-sm mt-0.5 block">
                  {customer.bankDetails.ifscCode}
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Branch</span>
                <span className="text-slate-900 font-semibold text-sm mt-0.5 block">
                  {customer.bankDetails.branch}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h4 className="text-xs font-extrabold text-brand-800 uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 pb-3">
              <Users className="w-4 h-4" /> Registered Nominee Declaration
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Nominee Name</span>
                <span className="text-slate-900 font-bold text-sm mt-0.5 block">
                  {customer.nominee.name}
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Relationship</span>
                <span className="text-slate-900 font-semibold text-sm mt-0.5 block">
                  {customer.nominee.relationship}
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Date of Birth / Age</span>
                <span className="text-slate-900 font-semibold text-sm mt-0.5 block">
                  {customer.nominee.dateOfBirth ? `${customer.nominee.dateOfBirth} • ${customer.nominee.age ?? ''} yrs` : '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-bold uppercase text-[10px] block">Phone</span>
                <span className="text-slate-900 font-mono font-bold text-sm mt-0.5 block">
                  {customer.nominee.phone}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
