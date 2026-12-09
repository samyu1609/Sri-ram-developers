import React, { useState } from 'react';
import { maskAadhaar, maskPan } from '../../utils/mask';
import {
  Activity,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  Edit2,
  FileText,
  GitFork,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Badge, getStatusBadgeVariant, MembershipBadge } from '../../components/common/Badge';
import { Tabs, TabItem } from '../../components/common/Tabs';
import { FormScreenShell } from '../../components/enterprise';
import { Customer } from '../../types';
import { formatDate, formatINR } from '../../utils/formatters';
import { usePt } from '@/components/portal/i18n';

interface CustomerProfileModalProps {
  onClose: () => void;
  customer: Customer | null;
  onVerify?: (customerId: string) => void;
  onEdit?: (customer: Customer) => void;
}

export const CustomerProfileModal: React.FC<CustomerProfileModalProps> = ({
  onClose,
  customer,
  onVerify,
  onEdit,
}) => {
  const { tx } = usePt();
  const [activeTab, setActiveTab] = useState('overview');

  if (!customer) return null;

  const tabs: TabItem[] = [
    { id: 'overview', label: tx('Overview'), icon: <User className="w-3.5 h-3.5" /> },
    { id: 'personal', label: tx('Personal & KYC'), icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'investment', label: tx('Investment'), icon: <CreditCard className="w-3.5 h-3.5" />, badge: formatINR(customer.totalInvestment, true) },
    { id: 'team', label: tx('1:2 Team'), icon: <GitFork className="w-3.5 h-3.5" />, badge: customer.leftLegMembers + customer.rightLegMembers },
    { id: 'level', label: tx('Joining Plan'), icon: <Award className="w-3.5 h-3.5" /> },
    { id: 'commission', label: tx('Commission'), icon: <DollarSign className="w-3.5 h-3.5" /> },
    { id: 'land', label: tx('Land Plots'), icon: <MapPin className="w-3.5 h-3.5" />, badge: customer.allocatedPlotsCount },
    { id: 'payments', label: tx('Payments'), icon: <Clock className="w-3.5 h-3.5" /> },
    { id: 'activity', label: tx('Audit Trail'), icon: <Activity className="w-3.5 h-3.5" /> },
  ];

  return (
    <FormScreenShell
      icon={<User className="w-5 h-5" />}
      title={`Member Profile: ${customer.name}`}
      subtitle={`Member ID: ${customer.id} • Joined ${formatDate(customer.joinedDate)} • Status: ${customer.status}`}
      readOnly
      onBack={onClose}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(customer)}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5 text-amber-600" />
              <span>{tx('Edit Profile')}</span>
            </button>
          )}
          {customer.status !== 'Verified' && onVerify && (
            <button
              type="button"
              onClick={() => onVerify(customer.id)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#6ee7b7] to-brand-500 hover:brightness-105 text-[#042017] text-xs font-extrabold shadow-md inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{tx('Approve KYC')}</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Crisp Light-Frost Member Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-800 to-brand-700 text-brand-500 font-black font-serif text-2xl flex items-center justify-center shadow-md shrink-0 border border-brand-500/45">
              {customer.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-extrabold text-slate-950">{customer.name}</h2>
                <MembershipBadge level={customer.membershipLevel} size="sm" />
                <Badge variant={getStatusBadgeVariant(customer.status)} size="sm">
                  {customer.status}
                </Badge>
              </div>
              <div className="text-xs text-slate-700 mt-1.5 flex items-center gap-4 flex-wrap font-medium">
                <span className="flex items-center gap-1.5 font-mono">
                  <Phone className="w-3.5 h-3.5 text-brand-800" />
                  {customer.phone}
                </span>
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-brand-800" />
                  {customer.email}
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-brand-700" />
                  {tx('Joined')} {formatDate(customer.joinedDate)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6 text-xs">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-[10px] uppercase font-bold text-brand-800">{tx('Total Invested')}</div>
              <div className="text-lg font-extrabold text-brand-800 mt-0.5">{formatINR(customer.totalInvestment)}</div>
            </div>
            <div className="p-3 rounded-xl bg-brand-50 border border-brand-500/40">
              <div className="text-[10px] uppercase font-bold text-brand-700">{tx('Sample Commission')}</div>
              <div className="text-lg font-extrabold text-brand-700 mt-0.5">{formatINR(customer.totalCommission)}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 col-span-2 sm:col-span-1">
              <div className="text-[10px] uppercase font-bold text-slate-600">{tx('Allocated Plots')}</div>
              <div className="text-lg font-extrabold text-slate-900 mt-0.5">{customer.allocatedPlotsCount} {tx('Plot(s)')}</div>
            </div>
          </div>
        </div>

        {/* 9-Tab Body */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-brand-800">
                  <span className="text-[10px] uppercase text-slate-600 font-bold">{tx('Upline Sponsor')}</span>
                  <div className="text-sm font-bold text-slate-900 mt-1">{customer.sponsorName || 'Head Office Apex'}</div>
                  <div className="text-[11px] text-slate-600 font-mono">{customer.sponsorId || 'SRC-APEX'}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-brand-500">
                  <span className="text-[10px] uppercase text-slate-600 font-bold">{tx('1:2 Binary Team')}</span>
                  <div className="text-sm font-bold text-slate-900 mt-1">
                    L: {customer.leftLegMembers} | R: {customer.rightLegMembers}
                  </div>
                  <div className="text-[11px] text-emerald-700 font-semibold">
                    {tx('Total {n} network nodes', { n: customer.leftLegMembers + customer.rightLegMembers })}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 border-l-4 border-l-emerald-600">
                  <span className="text-[10px] uppercase text-slate-600 font-bold">{tx('Land Allotment')}</span>
                  <div className="text-sm font-bold text-slate-900 mt-1">{customer.allocatedPlotsCount} {tx('Plot(s) Assigned')}</div>
                  <div className="text-[11px] text-slate-600">{tx('Sri Ram Royal Meadows')}</div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                <strong>{tx('Compliance Governance Note:')}</strong> {tx('Customer is enrolled under the ₹10,000 joining structure. Commission estimates and projections follow manual executive review protocols.')}
              </div>
            </div>
          )}

          {activeTab === 'personal' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="font-bold text-brand-800 uppercase tracking-wider">{tx('Identity & Address')}</h4>
                <div>
                  <span className="text-slate-500 block">{tx('PAN Number:')}</span>
                  <span className="text-slate-950 font-mono font-bold text-sm">{maskPan(customer.panNumber)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">{tx('Aadhaar Card:')}</span>
                  <span className="text-slate-950 font-mono text-sm">{maskAadhaar(customer.aadhaarNumber)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">{tx('Present Address:')}</span>
                  <span className="text-slate-900 font-medium">
                    {customer.address.street}, {customer.address.city}, {customer.address.state} - {customer.address.pincode}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">{tx('Permanent Address:')}</span>
                  <span className="text-slate-900 font-medium">
                    {customer.permanentAddress
                      ? `${customer.permanentAddress.street}, ${customer.permanentAddress.city}, ${customer.permanentAddress.state} - ${customer.permanentAddress.pincode}`
                      : '—'}
                  </span>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="font-bold text-brand-800 uppercase tracking-wider">{tx('Banking & Nominee')}</h4>
                <div>
                  <span className="text-slate-500 block">{tx('Bank Name & Branch:')}</span>
                  <span className="text-slate-950 font-bold">{customer.bankDetails.bankName} ({customer.bankDetails.branch})</span>
                </div>
                <div>
                  <span className="text-slate-500 block">{tx('Account Number & IFSC:')}</span>
                  <span className="text-slate-950 font-mono font-bold">{customer.bankDetails.accountNumber} • {customer.bankDetails.ifscCode}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">{tx('Nominee:')}</span>
                  <span className="text-slate-900 font-medium">{customer.nominee.name} ({customer.nominee.relationship}) • {customer.nominee.phone}{customer.nominee.dateOfBirth ? ` • DOB ${customer.nominee.dateOfBirth} (${customer.nominee.age ?? ''} yrs)` : ''}</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'investment' && (
            <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
              <div className="overflow-x-auto"><table className="min-w-[560px] w-full text-left border-collapse">
                <thead className="bg-gradient-to-r from-brand-50 to-brand-50 border-b-2 border-brand-800/20 text-brand-800 text-[10.5px] uppercase font-extrabold">
                  <tr>
                    <th className="p-3.5 text-brand-800">{tx('Reference')}</th>
                    <th className="p-3.5 text-brand-800">{tx('Type')}</th>
                    <th className="p-3.5 text-brand-800">{tx('Amount')}</th>
                    <th className="p-3.5 text-brand-800">{tx('Status')}</th>
                    <th className="p-3.5 text-brand-800">{tx('Date')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  <tr>
                    <td className="p-3.5 font-mono font-bold text-slate-900">INV-2026-0891</td>
                    <td className="p-3.5">{tx('Company Share (₹50,000)')}</td>
                    <td className="p-3.5 font-bold text-brand-800">₹50,000</td>
                    <td className="p-3.5"><Badge variant="success">{tx('Approved')}</Badge></td>
                    <td className="p-3.5 text-slate-600 font-mono">12 Sep 2026</td>
                  </tr>
                  <tr className="bg-slate-50/70">
                    <td className="p-3.5 font-mono font-bold text-slate-900">INV-2023-0104</td>
                    <td className="p-3.5">{tx('Customer Joining (₹10,000)')}</td>
                    <td className="p-3.5 font-bold text-brand-800">₹10,000</td>
                    <td className="p-3.5"><Badge variant="success">{tx('Completed')}</Badge></td>
                    <td className="p-3.5 text-slate-600 font-mono">14 Feb 2023</td>
                  </tr>
                </tbody>
              </table></div>
            </div>
          )}

          {activeTab === 'team' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                <span className="text-[10px] uppercase text-brand-800 font-bold">{tx('Left Leg Members')}</span>
                <div className="text-3xl font-black text-slate-950 mt-1">{customer.leftLegMembers}</div>
              </div>
              <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                <span className="text-[10px] uppercase text-brand-800 font-bold">{tx('Right Leg Members')}</span>
                <div className="text-3xl font-black text-slate-950 mt-1">{customer.rightLegMembers}</div>
              </div>
            </div>
          )}

          {activeTab === 'level' && (
            <div className="p-5 rounded-xl bg-brand-50 border border-brand-500/40 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-brand-700">{tx('Joining Subscription Plan')}</span>
                <div className="text-2xl font-black text-brand-800 mt-0.5">{tx('₹10,000 Primary Path')}</div>
                <div className="text-xs text-slate-700 mt-1">{tx('1,500 Sq.Ft Land Target • 35% Land / 65% Balance Structure')}</div>
              </div>
              <MembershipBadge level={customer.membershipLevel} size="md" />
            </div>
          )}

          {activeTab === 'commission' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase text-slate-600 font-bold">{tx('Gross Commission')}</span>
                <div className="text-xl font-bold text-slate-950 mt-1">{formatINR(customer.totalCommission)}</div>
              </div>
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                <span className="text-[10px] uppercase text-amber-800 font-bold">{tx('Estimated TDS (5%)')}</span>
                <div className="text-xl font-bold text-amber-900 mt-1">{formatINR(customer.totalCommission * 0.05)}</div>
              </div>
            </div>
          )}

          {activeTab === 'land' && (
            customer.allocatedPlotsCount > 0 ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-slate-950 text-sm">Plot A-01 (4,800 Sq.Ft / 11.02 Cents)</div>
                  <div className="text-slate-700 mt-0.5">{tx('Sri Ram Royal Meadows Phase I • Perundurai')}</div>
                </div>
                <Badge variant="success">{tx('Registered')}</Badge>
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slate-600 bg-slate-50 border border-dashed border-slate-300 rounded-xl">
                {tx('No land plots recorded yet for this member.')}
              </div>
            )
          )}

          {activeTab === 'payments' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-slate-950 block">RTGS Transfer: UTR-SBIN26091382109</span>
                <span className="text-slate-600">12 Sep 2026 • Verified by Pradeep R. V.</span>
              </div>
              <span className="font-bold text-brand-800 text-sm">₹50,000</span>
            </div>
          )}

          {activeTab === 'activity' && (
            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <Clock className="w-4 h-4 text-brand-800 mt-0.5 shrink-0" />
                <div>
                  <div className="font-bold text-slate-900">{tx('Member Plan Recorded')}</div>
                  <div className="text-slate-700">{tx('₹10,000 joining subscription active on member ledger')}</div>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                <div>
                  <div className="font-bold text-slate-900">{tx('KYC Documents Checked')}</div>
                  <div className="text-slate-700">{tx('PAN & Aadhaar identity entries verified')}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </FormScreenShell>
  );
};
