import React, { useState } from 'react';
import { FileText, TrendingUp, User } from 'lucide-react';
import {
  PageShell,
  FormHeader,
  FormActions,
  FormSection,
  Field,
  FieldInput,
  FieldSelect,
  FieldTextarea,
  usePt,
} from '@/components/portal';
import { Investment } from '@/types';
import { useToast } from '@/context/ToastContext';

interface InvestmentFormModalProps {
  onClose: () => void;
  onSubmit: (inv: Omit<Investment, 'id' | 'date'>) => Promise<void>;
}

export const InvestmentFormModal: React.FC<InvestmentFormModalProps> = ({
  onClose,
  onSubmit,
}) => {
  const { pt } = usePt();
  const toast = useToast();

  const [customerId, setCustomerId] = useState('SRC-MEM-1006');
  const [customerName, setCustomerName] = useState('G. Karthikeyan');
  const [customerPhone, setCustomerPhone] = useState('+91 94435 67890');
  const [amount, setAmount] = useState('50000');
  const [investmentType, setInvestmentType] = useState<any>('Company Share (₹50,000)');
  const [paymentMode, setPaymentMode] = useState<any>('UPI');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const resetForm = () => {
    setErrors({});
    setCustomerId('SRC-MEM-1006');
    setCustomerName('');
    setCustomerPhone('+91 ');
    setAmount('50000');
    setInvestmentType('Company Share (₹50,000)');
    setPaymentMode('UPI');
    setReferenceNo('');
    setNotes('');
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!customerName.trim()) next.customerName = 'Investor name is required';
    if (!customerId.trim()) next.customerId = 'Member ID is required';
    if (!amount || Number(amount) <= 0) next.amount = 'Valid amount is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async (mode: 'save' | 'draftPrint' | 'savePrint' | 'saveNew') => {
    if (!validate()) {
      toast.error('Please fill all required investment fields');
      return;
    }
    setLoading(true);
    try {
      await onSubmit({
        customerId: customerId.trim(),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        amount: parseFloat(amount) || 50000,
        investmentType,
        paymentStatus: 'Pending',
        paymentMode,
        referenceNo: referenceNo.trim() || `TXN-${Date.now().toString().slice(-8)}`,
        notes: notes.trim(),
      });
      if (mode === 'savePrint' || mode === 'draftPrint') {
        setTimeout(() => window.print(), 150);
      }
      if (mode === 'saveNew') {
        resetForm();
      } else {
        onClose();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageShell>
      <FormHeader
        icon={<TrendingUp />}
        title={pt('portal.investments.newTitle', 'Create Investment Record')}
        subtitle="Register ₹50,000 Company Share, ₹10,000 Customer Joining Fee, or Land Capital Investment"
        refNo="AUTO"
        onBack={onClose}
        actions={
          <FormActions
            busy={loading}
            onSave={() => handleSave('save')}
            onDraftPrint={() => handleSave('draftPrint')}
            onSavePrint={() => handleSave('savePrint')}
            onSaveNew={() => handleSave('saveNew')}
          />
        }
      />

      <div className="space-y-6">
        <FormSection
          title="1. Investor & Capital Classification"
          description="Identify member and choose capital allotment scheme"
          icon={<User />}
          columns={2}
        >
          <Field label="Investor / Member Name" required error={errors.customerName}>
            <FieldInput
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Investor Name"
            />
          </Field>

          <Field label="Member ID" required error={errors.customerId}>
            <FieldInput
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              placeholder="SRC-MEM-1006"
              className="font-mono"
            />
          </Field>

          <Field label="Investment Category">
            <FieldSelect
              value={investmentType}
              onChange={(e) => {
                const val = e.target.value;
                setInvestmentType(val);
                if (val === 'Company Share (₹50,000)') setAmount('50000');
                if (val === 'Customer Joining (₹10,000)') setAmount('10000');
                if (val === 'Plot Booking') setAmount('100000');
              }}
            >
              <option value="Company Share (₹50,000)">Company Share (₹50,000)</option>
              <option value="Customer Joining (₹10,000)">Customer Joining (₹10,000)</option>
              <option value="Plot Booking">Plot Booking Advance</option>
              <option value="Land Investment">Land Capital Investment</option>
            </FieldSelect>
          </Field>

          <Field label="Investment Amount (₹ INR)" required error={errors.amount}>
            <FieldInput
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="font-mono font-bold"
            />
          </Field>
        </FormSection>

        <FormSection
          title="2. Settlement Channel & Audit Note"
          description="Bank transfer mode & UTR reconciliation tracking"
          icon={<FileText />}
          columns={2}
        >
          <Field label="Payment Mode">
            <FieldSelect
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
            >
              <option value="UPI">UPI / QR Payment</option>
              <option value="RTGS/NEFT">RTGS / NEFT Transfer</option>
              <option value="Net Banking">Net Banking</option>
              <option value="Cheque">Cheque Deposit</option>
              <option value="Cash">Cash Receipt</option>
            </FieldSelect>
          </Field>

          <Field label="Transaction Reference / UTR">
            <FieldInput
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="e.g. UTR-SBIN26091382"
              className="font-mono"
            />
          </Field>

          <Field label="Remarks / Notes" span={2}>
            <FieldTextarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional approval instructions or plot tier context..."
            />
          </Field>
        </FormSection>
      </div>
    </PageShell>
  );
};
