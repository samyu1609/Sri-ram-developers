import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/ui/PageHeader';
import { Table, Column } from '@/components/ui/Table';
import { IndianRupee, ArrowDownLeft, ArrowUpRight, CheckCircle2, Plus, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { financialApi } from '@/services/api';
import { useLanguage } from '@/context/LanguageContext';

export const Financials: React.FC = () => {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [paymentForm, setPaymentForm] = useState({
    amount: 10000,
    payment_method: 'UPI',
    transaction_reference: '',
    notes: '',
  });

  const { data: txResponse, isLoading } = useQuery({
    queryKey: ['myFinancialTransactions'],
    queryFn: () => financialApi.listTransactions(),
  });

  const payMutation = useMutation({
    mutationFn: financialApi.submitPayment,
    onSuccess: () => {
      setSuccessMsg('Payment receipt submitted successfully! Backoffice accounts team will verify and credit your ledger.');
      queryClient.invalidateQueries({ queryKey: ['myFinancialTransactions'] });
      setShowPaymentModal(false);
      setPaymentForm({
        amount: 10000,
        payment_method: 'UPI',
        transaction_reference: '',
        notes: '',
      });
    },
  });

  const transactions = (txResponse as any)?.data || [];

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    payMutation.mutate(paymentForm);
  };

  const columns: Column<any>[] = [
    {
      key: 'reference_number',
      header: 'Reference & Description',
      render: (t) => (
        <div>
          <div className="font-mono text-xs font-bold text-midnight">{t.reference_number}</div>
          <div className="text-[11px] text-navy-500">{t.description || 'System transaction'}</div>
        </div>
      ),
    },
    {
      key: 'transaction_type',
      header: 'Type',
      render: (t) => (
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
            t.transaction_type === 'CREDIT'
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-navy-100 text-navy-800'
          }`}
        >
          {t.transaction_type}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount (₹)',
      render: (t) => (
        <span className="font-serif font-bold text-sm text-midnight">
          ₹{Number(t.amount).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'balance_after',
      header: 'Balance After',
      render: (t) => (
        <span className="font-mono text-xs font-bold text-emerald-700">
          ₹{Number(t.balance_after).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" /> {t.status}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (t) => new Date(t.created_at).toLocaleString(),
    },
  ];

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Financial Passbook & Ledger"
          subtitle="Immutable double-entry accounting records of verified payments, subscription receipts, and land allocations."
          breadcrumbs={[{ label: 'Member', href: '/member' }, { label: 'Financials' }]}
        />
        <Button
          variant="gold"
          size="sm"
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => setShowPaymentModal(true)}
        >
          Submit Payment Receipt
        </Button>
      </div>

      {successMsg && (
        <Alert variant="success" title="Success">
          {successMsg}
        </Alert>
      )}

      <Table
        columns={columns}
        data={transactions}
        keyExtractor={(t) => t.id}
        emptyMessage="No financial ledger transactions recorded yet. Submit a payment receipt to initialize your passbook."
      />

      {/* Submit Payment Modal */}
      {showPaymentModal && (
        <Modal
          isOpen={showPaymentModal}
          onClose={() => setShowPaymentModal(false)}
          title="Submit Payment Reference"
        >
          <form onSubmit={handlePaymentSubmit} className="space-y-4 text-xs sm:text-sm">
            <p className="text-navy-600 text-xs">
              Make transfer to <strong>Sri Ram City Home Developers</strong> bank account and input the UTR or Bank Reference number below for verification.
            </p>

            <Input
              label="Payment Amount (₹)"
              type="number"
              value={paymentForm.amount}
              onChange={(e) => setPaymentForm({ ...paymentForm, amount: Number(e.target.value) })}
              required
            />

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-navy-800">
                Payment Method
              </label>
              <select
                className="w-full px-3.5 py-2.5 rounded-xl border border-navy-200 text-xs font-medium text-midnight bg-white"
                value={paymentForm.payment_method}
                onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })}
              >
                <option value="UPI">UPI / GPay / PhonePe</option>
                <option value="NET_BANKING">NEFT / RTGS Net Banking</option>
                <option value="CARD">Debit / Credit Card</option>
                <option value="CHEQUE">Bank Demand Draft / Cheque</option>
                <option value="CASH">Cash Deposit at Perundurai Office</option>
              </select>
            </div>

            <Input
              label="Transaction / UTR / Cheque Reference Number"
              placeholder="e.g. UPI/1234567890 or SBIN000123"
              value={paymentForm.transaction_reference}
              onChange={(e) => setPaymentForm({ ...paymentForm, transaction_reference: e.target.value })}
              required
            />

            <Input
              label="Notes (Optional)"
              placeholder="e.g. Joining fee for Tier 10K Scheme"
              value={paymentForm.notes}
              onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
            />

            <div className="flex items-center justify-end gap-3 pt-3">
              <Button type="button" variant="outline" onClick={() => setShowPaymentModal(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gold" isLoading={payMutation.isPending} rightIcon={<Send className="w-4 h-4" />}>
                Submit for Verification
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
