import React, { useState, useEffect } from 'react';
import { Search, X, Users, User, DollarSign, MapPin, CreditCard, ArrowRight } from 'lucide-react';
import { customerService } from '../../services/customerService';
import { userService } from '../../services/userService';
import { investmentService } from '../../services/investmentService';
import { landService } from '../../services/landService';
import { paymentService } from '../../services/paymentService';
import { Customer, Investment, LandRecord, PaymentRecord, User as UserType } from '../../types';
import { Badge, getStatusBadgeVariant } from '../common/Badge';
import { formatINR } from '../../utils/formatters';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (module: string, itemId?: string) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [users, setUsers] = useState<UserType[]>([]);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [landRecords, setLandRecords] = useState<LandRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    Promise.all([
      customerService.getAllCustomers(),
      userService.getAllUsers(),
      investmentService.getAllInvestments(),
      landService.getAllPlots(),
      paymentService.getAllPayments(),
    ]).then(([custList, userList, invList, landList, payList]) => {
      if (!active) return;
      setCustomers(custList);
      setUsers(userList);
      setInvestments(invList);
      setLandRecords(landList);
      setPayments(payList);
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = query.toLowerCase().trim();

  const matchedCustomers = q
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          c.phone.includes(q)
      )
    : [];

  const matchedUsers = q
    ? users.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
      )
    : [];

  const matchedInvestments = q
    ? investments.filter(
        (i) =>
          i.id.toLowerCase().includes(q) ||
          i.customerName.toLowerCase().includes(q) ||
          i.referenceNo.toLowerCase().includes(q)
      )
    : [];

  const matchedLand = q
    ? landRecords.filter(
        (l) =>
          l.id.toLowerCase().includes(q) ||
          l.plotNo.toLowerCase().includes(q) ||
          l.layoutName.toLowerCase().includes(q)
      )
    : [];

  const matchedPayments = q
    ? payments.filter(
        (p) =>
          p.id.toLowerCase().includes(q) ||
          p.customerName.toLowerCase().includes(q) ||
          p.referenceNo.toLowerCase().includes(q)
      )
    : [];

  const totalResults =
    matchedCustomers.length +
    matchedUsers.length +
    matchedInvestments.length +
    matchedLand.length +
    matchedPayments.length;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto p-4 flex items-start justify-center pt-20">
      <div
        className="fixed inset-0 bg-emerald-950/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="relative w-full max-w-2xl bg-white border border-emerald-200 rounded-2xl shadow-2xl overflow-hidden z-10 animate-slide-down">
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-emerald-100 bg-emerald-50/70">
          <Search className="w-5 h-5 text-emerald-700 font-semibold mr-3 shrink-0" />
          <input
            type="text"
            placeholder="Search customers, users, investments, land plots, payments..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="w-full bg-transparent text-slate-900 placeholder:text-slate-600 text-sm focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 rounded-md text-slate-600 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <span className="ml-3 text-[10px] bg-slate-200/80 text-slate-700 px-2 py-0.5 rounded font-mono border border-slate-300">
            ESC
          </span>
        </div>

        {/* Search Results / Groups */}
        <div className="max-h-[60vh] overflow-y-auto p-4 space-y-5 custom-scrollbar">
          {!query && (
            <div className="text-center py-8 text-slate-600 text-xs">
              <Search className="w-8 h-8 mx-auto mb-2 text-slate-600 opacity-50" />
              Type a member name, plot number, reference ID, or transaction ID to search records
            </div>
          )}

          {query && totalResults === 0 && (
            <div className="text-center py-8 text-slate-600 text-xs">
              No matching records found for &quot;<span className="text-slate-900">{query}</span>&quot;.
            </div>
          )}

          {/* Group: Customers */}
          {matchedCustomers.length > 0 && (
            <div>
              <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5 mb-2 px-2">
                <Users className="w-3.5 h-3.5 text-emerald-700 font-semibold" />
                Customers / Members ({matchedCustomers.length})
              </div>
              <div className="space-y-1.5">
                {matchedCustomers.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => {
                      onNavigate('customers', c.id);
                      onClose();
                    }}
                    className="p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50/50 border border-emerald-100 hover:border-emerald-500/30 flex items-center justify-between cursor-pointer transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 font-semibold flex items-center justify-center text-xs font-bold font-mono">
                        {c.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                          <span>{c.name}</span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-[9px] font-semibold text-emerald-700 font-semibold">₹10,000</span>
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {c.id} • {c.phone}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-500" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Group: Users */}
          {matchedUsers.length > 0 && (
            <div>
              <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5 mb-2 px-2">
                <User className="w-3.5 h-3.5 text-emerald-400" />
                System Users & Roles ({matchedUsers.length})
              </div>
              <div className="space-y-1.5">
                {matchedUsers.map((u) => (
                  <div
                    key={u.id}
                    onClick={() => {
                      onNavigate('users', u.id);
                      onClose();
                    }}
                    className="p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50/50 border border-emerald-100 hover:border-emerald-500/30 flex items-center justify-between cursor-pointer transition-all"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                        <span>{u.name}</span>
                        <Badge variant="info" size="sm">
                          {u.role}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-slate-600">{u.email}</div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-500" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Group: Investments */}
          {matchedInvestments.length > 0 && (
            <div>
              <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5 mb-2 px-2">
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                Investments ({matchedInvestments.length})
              </div>
              <div className="space-y-1.5">
                {matchedInvestments.map((inv) => (
                  <div
                    key={inv.id}
                    onClick={() => {
                      onNavigate('investments', inv.id);
                      onClose();
                    }}
                    className="p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50/50 border border-emerald-100 hover:border-emerald-500/30 flex items-center justify-between cursor-pointer transition-all"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                        <span>{inv.id}</span>
                        <span className="text-emerald-700 font-semibold font-semibold">{formatINR(inv.amount)}</span>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {inv.customerName} • {inv.investmentType}
                      </div>
                    </div>
                    <Badge variant={getStatusBadgeVariant(inv.paymentStatus)} size="sm">
                      {inv.paymentStatus}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Group: Land Plots */}
          {matchedLand.length > 0 && (
            <div>
              <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5 mb-2 px-2">
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                Land Plots ({matchedLand.length})
              </div>
              <div className="space-y-1.5">
                {matchedLand.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      onNavigate('land', p.id);
                      onClose();
                    }}
                    className="p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50/50 border border-emerald-100 hover:border-amber-500/30 flex items-center justify-between cursor-pointer transition-all"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                        <span>{p.plotNo}</span>
                        <span className="text-slate-600 font-normal">({p.landAreaSqFt} sq.ft)</span>
                      </div>
                      <div className="text-[11px] text-slate-600">{p.layoutName}</div>
                    </div>
                    <Badge variant={getStatusBadgeVariant(p.allocationStatus)} size="sm">
                      {p.allocationStatus}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Group: Payments */}
          {matchedPayments.length > 0 && (
            <div>
              <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5 mb-2 px-2">
                <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
                Payments ({matchedPayments.length})
              </div>
              <div className="space-y-1.5">
                {matchedPayments.map((pay) => (
                  <div
                    key={pay.id}
                    onClick={() => {
                      onNavigate('payments', pay.id);
                      onClose();
                    }}
                    className="p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50/50 border border-emerald-100 hover:border-emerald-500/30 flex items-center justify-between cursor-pointer transition-all"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                        <span>{pay.id}</span>
                        <span className="text-emerald-400 font-semibold">{formatINR(pay.amount)}</span>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {pay.customerName} • {pay.mode} ({pay.referenceNo})
                      </div>
                    </div>
                    <Badge variant={getStatusBadgeVariant(pay.status)} size="sm">
                      {pay.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-emerald-100 text-[11px] text-slate-500 flex items-center justify-between">
          <span>
            Use <kbd className="px-1.5 py-0.5 bg-white/5 border border-emerald-100 rounded font-mono">↑</kbd> <kbd className="px-1.5 py-0.5 bg-white/5 border border-emerald-100 rounded font-mono">↓</kbd> to navigate
          </span>
          <span className="text-emerald-700 font-semibold/80">Sri Ram City Global Index</span>
        </div>
      </div>
    </div>
  );
};
