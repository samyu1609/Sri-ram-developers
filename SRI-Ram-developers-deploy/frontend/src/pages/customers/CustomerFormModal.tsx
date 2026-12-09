import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  FileText,
  MapPin,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import {
  PageShell,
  FormHeader,
  FormActions,
  FormSection,
  Field,
  FieldInput,
  FieldSelect,
  usePt,
} from '@/components/portal';
import { Customer, CustomerStatus, MembershipLevel } from '@/types';
import { MaskedInput } from '@/components/common/MaskedInput';
import { calcAge, maskAadhaar, maskPan } from '@/utils/mask';
import { useToast } from '@/context/ToastContext';

interface CustomerFormModalProps {
  onClose: () => void;
  onSubmit: (customer: Partial<Customer>) => Promise<void>;
  editingCustomer?: Customer | null;
}

export const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  onClose,
  onSubmit,
  editingCustomer,
}) => {
  const { pt, tx } = usePt();
  const toast = useToast();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+91 ');
  const [email, setEmail] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [membershipLevel, setMembershipLevel] = useState<MembershipLevel>('Primary');
  const [status, setStatus] = useState<CustomerStatus>('Pending');
  const [sponsorName, setSponsorName] = useState('P. Ravichandran');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('Perundurai');
  const [pincode, setPincode] = useState('638052');
  const [bankName, setBankName] = useState('State Bank of India');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('SBIN0000837');
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelation, setNomineeRelation] = useState('Spouse');
  const [nomineeDob, setNomineeDob] = useState('');
  const [sameAddress, setSameAddress] = useState(false);
  const [permStreet, setPermStreet] = useState('');
  const [permCity, setPermCity] = useState('');
  const [permPincode, setPermPincode] = useState('');
  const nomineeAge = calcAge(nomineeDob);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const hydrate = () => {
    setErrors({});
    if (editingCustomer) {
      setName(editingCustomer.name);
      setPhone(editingCustomer.phone);
      setEmail(editingCustomer.email);
      setPanNumber(editingCustomer.panNumber);
      setAadhaarNumber(editingCustomer.aadhaarNumber);
      setMembershipLevel(editingCustomer.membershipLevel);
      setStatus(editingCustomer.status);
      setSponsorName(editingCustomer.sponsorName || 'Head Office Apex');
      setStreet(editingCustomer.address.street);
      setCity(editingCustomer.address.city);
      setPincode(editingCustomer.address.pincode);
      setBankName(editingCustomer.bankDetails.bankName);
      setAccountNumber(editingCustomer.bankDetails.accountNumber);
      setIfscCode(editingCustomer.bankDetails.ifscCode);
      setNomineeName(editingCustomer.nominee.name);
      setNomineeRelation(editingCustomer.nominee.relationship);
      setNomineeDob(editingCustomer.nominee.dateOfBirth || '');
      const pa = editingCustomer.permanentAddress;
      setPermStreet(pa?.street || '');
      setPermCity(pa?.city || '');
      setPermPincode(pa?.pincode || '');
      setSameAddress(
        !!pa &&
          pa.street === editingCustomer.address.street &&
          pa.city === editingCustomer.address.city &&
          pa.pincode === editingCustomer.address.pincode
      );
    } else {
      setName('');
      setPhone('+91 ');
      setEmail('');
      setPanNumber('');
      setAadhaarNumber('');
      setMembershipLevel('Primary');
      setStatus('Pending');
      setSponsorName('P. Ravichandran');
      setStreet('');
      setCity('Perundurai');
      setPincode('638052');
      setBankName('State Bank of India');
      setAccountNumber('');
      setIfscCode('SBIN0000837');
      setNomineeName('');
      setNomineeRelation('Spouse');
      setNomineeDob('');
      setSameAddress(false);
      setPermStreet('');
      setPermCity('');
      setPermPincode('');
    }
  };

  useEffect(() => {
    hydrate();
  }, [editingCustomer]);

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = pt('portal.validation.required', 'Member full name is required');
    if (!phone.trim() || phone.trim().length < 10) nextErrors.phone = pt('portal.validation.phone', 'Valid mobile number is required');
    if (!panNumber.trim()) nextErrors.pan = pt('portal.validation.pan', 'PAN card number is required');
    if (!aadhaarNumber.trim()) nextErrors.aadhaar = pt('portal.validation.aadhaar', 'Aadhaar number is required');
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const buildPayload = (overrideStatus?: CustomerStatus): Partial<Customer> => ({
    name: name.trim(),
    phone: phone.trim(),
    email: email.trim(),
    panNumber: panNumber.trim().toUpperCase(),
    aadhaarNumber: aadhaarNumber.trim(),
    membershipLevel,
    status: overrideStatus ?? status,
    sponsorName: sponsorName.trim(),
    address: {
      street: street.trim(),
      city: city.trim(),
      state: 'Tamil Nadu',
      pincode: pincode.trim(),
    },
    permanentAddress: {
      street: (sameAddress ? street : permStreet).trim(),
      city: (sameAddress ? city : permCity).trim(),
      state: 'Tamil Nadu',
      pincode: (sameAddress ? pincode : permPincode).trim(),
    },
    bankDetails: {
      bankName: bankName.trim(),
      accountNumber: accountNumber.trim(),
      ifscCode: ifscCode.trim().toUpperCase(),
      branch: 'Main Branch',
    },
    nominee: {
      name: nomineeName.trim(),
      relationship: nomineeRelation.trim(),
      phone: phone.trim(),
      dateOfBirth: nomineeDob,
      age: nomineeAge,
    },
  });

  const handleSave = async (mode: 'save' | 'draftPrint' | 'savePrint' | 'saveNew') => {
    if (!validate()) {
      toast.error(tx('Please fill all required fields'));
      return;
    }
    setLoading(true);
    try {
      const payload = buildPayload(mode === 'draftPrint' ? 'Pending' : undefined);
      await onSubmit(payload);
      if (mode === 'savePrint' || mode === 'draftPrint') {
        setTimeout(() => window.print(), 150);
      }
      if (mode === 'saveNew') {
        hydrate();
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
        icon={<UserPlus />}
        title={
          editingCustomer
            ? `${pt('portal.customers.editTitle', 'Edit Member Profile')}: ${editingCustomer.name}`
            : pt('portal.customers.newTitle', 'Register New Member')
        }
        subtitle={
          editingCustomer
            ? `Member ID: ${editingCustomer.id} • Update identity, KYC, banking & nominee information`
            : 'Enroll new member under the Sri Ram City ₹10,000 Customer Membership & 1:2 tree structure'
        }
        refNo={editingCustomer?.id || 'AUTO'}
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
          title={pt('portal.customers.sec.personal', '1. Personal & Identity Details')}
          description={tx('Legal identity, communication contact & sponsor mapping')}
          icon={<User />}
          columns={3}
        >
          <Field label={tx('Member Full Name')} required error={errors.name} span={2}>
            <FieldInput
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. S. Murugesan"
            />
          </Field>

          <Field label={tx('Upline Sponsor Name')}>
            <FieldInput
              value={sponsorName}
              onChange={(e) => setSponsorName(e.target.value)}
              placeholder={tx('Sponsor Member Name')}
            />
          </Field>

          <Field label={tx('Mobile Number')} required error={errors.phone}>
            <FieldInput
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98421 00000"
              className="font-mono"
            />
          </Field>

          <Field label={tx('Email Address')}>
            <FieldInput
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="member@email.com"
            />
          </Field>

          <Field label={tx('Member ID')}>
            <FieldInput
              value={editingCustomer?.id || 'Auto-Generated'}
              variant="readonly"
            />
          </Field>
        </FormSection>

        <FormSection
          title={pt('portal.customers.sec.address', '2. Present & Permanent Address')}
          description={tx('Communication and permanent residential details')}
          icon={<MapPin />}
          columns={3}
          actions={
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={sameAddress}
                onChange={(e) => setSameAddress(e.target.checked)}
                className="w-4 h-4 accent-brand-800 rounded"
              />
              {tx('Same as present address')}
            </label>
          }
        >
          <Field label={tx('Present Street / Door No.')} span={2}>
            <FieldInput
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder={tx('Door No, Street, Area')}
            />
          </Field>

          <Field label={tx('Present City / Town')}>
            <FieldInput
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={tx('Perundurai / Erode')}
            />
          </Field>

          <Field label={tx('Present PIN Code')}>
            <FieldInput
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              placeholder="638052"
              className="font-mono"
            />
          </Field>

          <Field label={tx('Permanent Street / Door No.')} span={2}>
            <FieldInput
              value={sameAddress ? street : permStreet}
              variant={sameAddress ? 'readonly' : 'editable'}
              onChange={(e) => setPermStreet(e.target.value)}
              placeholder={tx('Door No, Street, Area')}
            />
          </Field>

          <Field label={tx('Permanent City / Town')}>
            <FieldInput
              value={sameAddress ? city : permCity}
              variant={sameAddress ? 'readonly' : 'editable'}
              onChange={(e) => setPermCity(e.target.value)}
              placeholder={tx('Perundurai / Erode')}
            />
          </Field>

          <Field label={tx('Permanent PIN Code')}>
            <FieldInput
              value={sameAddress ? pincode : permPincode}
              variant={sameAddress ? 'readonly' : 'editable'}
              onChange={(e) => setPermPincode(e.target.value)}
              placeholder="638052"
              className="font-mono"
            />
          </Field>
        </FormSection>

        <FormSection
          title={pt('portal.customers.sec.kyc', '3. Statutory KYC & Enrollment Status')}
          description={tx('PAN, Aadhaar verification & subscription plan mapping')}
          icon={<FileText />}
          columns={4}
        >
          <Field label={tx('PAN Card Number')} required error={errors.pan}>
            <MaskedInput
              required
              mask={maskPan}
              value={panNumber}
              onValueChange={(v) => setPanNumber(v.toUpperCase())}
              placeholder="AAEPB0000K"
              className="portal-field h-9 font-mono uppercase"
            />
          </Field>

          <Field label={tx('Aadhaar Number')} required error={errors.aadhaar}>
            <MaskedInput
              required
              mask={maskAadhaar}
              value={aadhaarNumber}
              onValueChange={setAadhaarNumber}
              placeholder="7654 8815 9127"
              className="portal-field h-9 font-mono"
            />
          </Field>

          <Field label={tx('Membership Tier')}>
            <FieldSelect
              value={membershipLevel}
              onChange={(e) => setMembershipLevel(e.target.value as MembershipLevel)}
            >
              <option value="Primary">{tx('Primary (₹10,000 Plan)')}</option>
              <option value="Silver">{tx('Silver Tier')}</option>
              <option value="Gold">{tx('Gold Tier')}</option>
              <option value="Diamond">{tx('Diamond Tier')}</option>
              <option value="V">{tx('Stage V')}</option>
              <option value="VI">{tx('Stage VI')}</option>
            </FieldSelect>
          </Field>

          <Field label={tx('KYC Status')}>
            <FieldSelect
              value={status}
              onChange={(e) => setStatus(e.target.value as CustomerStatus)}
            >
              <option value="Pending">{tx('Pending Verification')}</option>
              <option value="Verified">{tx('Verified KYC')}</option>
              <option value="Active">{tx('Active Member')}</option>
              <option value="Inactive">{tx('Inactive')}</option>
            </FieldSelect>
          </Field>
        </FormSection>

        <FormSection
          title={pt('portal.customers.sec.bankNominee', '4. Bank Account & Nominee Details')}
          description={tx('Verified bank settlement & nominee details')}
          icon={<CreditCard />}
          columns={3}
        >
          <Field label={tx('Bank Name')}>
            <FieldInput
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="State Bank of India"
            />
          </Field>

          <Field label={tx('Account Number')}>
            <FieldInput
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="30987123456"
              className="font-mono"
            />
          </Field>

          <Field label={tx('IFSC Code')}>
            <FieldInput
              value={ifscCode}
              onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
              placeholder="SBIN0000837"
              className="font-mono uppercase"
            />
          </Field>

          <Field label={tx('Nominee Full Name')}>
            <FieldInput
              value={nomineeName}
              onChange={(e) => setNomineeName(e.target.value)}
              placeholder={tx('Nominee Name')}
            />
          </Field>

          <Field label={tx('Relationship')}>
            <FieldInput
              value={nomineeRelation}
              onChange={(e) => setNomineeRelation(e.target.value)}
              placeholder={tx('Spouse / Son / Daughter')}
            />
          </Field>

          <Field label={tx('Nominee Date of Birth')}>
            <FieldInput
              type="date"
              value={nomineeDob}
              max={new Date().toISOString().split('T')[0]}
              onChange={(e) => setNomineeDob(e.target.value)}
            />
          </Field>

          <Field label={tx('Nominee Age')} hint={tx('Auto-calculated from DOB')}>
            <FieldInput
              value={nomineeAge ? `${nomineeAge} years` : ''}
              variant="auto"
              readOnly
              placeholder={tx('Auto-calculated')}
            />
          </Field>
        </FormSection>

        <div className="p-4 rounded-2xl bg-brand-50 border border-brand-200 flex items-start gap-3 text-xs text-brand-950">
          <ShieldCheck className="w-5 h-5 text-brand-800 shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold">{tx('Standard Entry Joining Fee: ₹10,000')}</strong>
            <p className="text-[11px] text-slate-700 mt-0.5">
              {tx('Includes 1:2 referral placement, 1,500 Sq.Ft land target track & KYC verification workflow. Ensure Aadhaar & PAN details are cross-checked before approving KYC status.')}
            </p>
          </div>
        </div>
      </div>
    </PageShell>
  );
};
