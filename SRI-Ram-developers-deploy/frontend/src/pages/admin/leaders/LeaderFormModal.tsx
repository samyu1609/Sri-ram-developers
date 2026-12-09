import React, { useEffect, useState } from 'react';
import { UserPlus, Pencil } from 'lucide-react';
import { Modal, Button, Field, FieldInput, FieldSelect, usePt } from '@/components/portal';
import {
  BUSINESS_TYPES, leaderService, type BusinessType, type Leader, type LeaderInput,
} from '@/services/leaderService';
import { BUSINESS_LABEL } from './leaderLabels';

interface Props {
  isOpen: boolean;
  leader: Leader | null; // null = create
  onClose: () => void;
  onSaved: (leader: Leader) => void;
}

const EMPTY: LeaderInput & { gst_number: string; address_line2: string } = {
  full_name: '', email: '', mobile: '', address_line1: '', address_line2: '', city: '', state: '',
  postal_code: '', business_name: '', business_type: 'INDIVIDUAL', pan_number: '', gst_number: '',
};

const LOCKED_STATES = ['ACTIVE', 'SUSPENDED']; // server: contact + business identity are frozen after activation

export const LeaderFormModal: React.FC<Props> = ({ isOpen, leader, onClose, onSaved }) => {
  const { tx } = usePt();
  const [form, setForm] = useState({ ...EMPTY });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const editing = Boolean(leader);
  const locked = Boolean(leader && LOCKED_STATES.includes(leader.status));

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setForm(
      leader
        ? {
            full_name: leader.full_name, email: leader.email, mobile: leader.mobile ?? '',
            address_line1: leader.address_line1 ?? '', address_line2: leader.address_line2 ?? '',
            city: leader.city ?? '', state: leader.state ?? '', postal_code: leader.postal_code ?? '',
            business_name: leader.business_name ?? '', business_type: (leader.business_type ?? 'INDIVIDUAL') as BusinessType,
            pan_number: '', gst_number: leader.gst_number ?? '',
          }
        : { ...EMPTY },
    );
  }, [isOpen, leader]);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      let saved: Leader;
      if (!leader) {
        const body: LeaderInput = {
          ...form,
          pan_number: form.pan_number.toUpperCase(),
          gst_number: form.gst_number ? form.gst_number.toUpperCase() : undefined,
          address_line2: form.address_line2 || undefined,
        };
        saved = await leaderService.create(body);
      } else {
        // Send only what changed. PAN is write-only (the server returns it masked): blank = keep.
        const body: Record<string, unknown> = { expected_version: leader.version };
        const original: Record<string, unknown> = {
          full_name: leader.full_name, email: leader.email, mobile: leader.mobile ?? '',
          address_line1: leader.address_line1 ?? '', address_line2: leader.address_line2 ?? '',
          city: leader.city ?? '', state: leader.state ?? '', postal_code: leader.postal_code ?? '',
          business_name: leader.business_name ?? '', business_type: leader.business_type ?? '',
          gst_number: leader.gst_number ?? '',
        };
        (Object.keys(original) as (keyof typeof EMPTY)[]).forEach((k) => {
          if (form[k] !== original[k]) body[k] = form[k] === '' ? null : form[k];
        });
        if (form.pan_number) body.pan_number = form.pan_number.toUpperCase();
        if (Object.keys(body).length === 1) { onClose(); return; }
        saved = await leaderService.update(leader.id, body as never);
      }
      onSaved(saved);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      busy={busy}
      size="xl"
      icon={editing ? <Pencil className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
      title={editing ? tx('Edit Leader') : tx('Create Leader')}
      subtitle={
        editing
          ? `${leader!.login_id} · ${leader!.reference_id}`
          : tx('Login ID and Reference ID are generated automatically when you save.')
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy} type="button">{tx('Cancel')}</Button>
          <Button type="submit" form="leader-form" isLoading={busy}>{editing ? tx('Save changes') : tx('Create as Draft')}</Button>
        </>
      }
    >
      <form id="leader-form" onSubmit={submit} className="space-y-5">
        {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</div>}
        {locked && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {tx('Contact and business identity fields are locked while the account is Active or Suspended.')}
          </div>
        )}

        <fieldset className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <legend className="mb-2 text-sm font-bold text-slate-800">{tx('Contact')}</legend>
          <Field label={tx('Full name')} required><FieldInput value={form.full_name} onChange={set('full_name')} required minLength={2} maxLength={150} /></Field>
          <Field label={tx('Email')} required hint={tx('The activation link is sent only to this address.')}>
            <FieldInput type="email" value={form.email} onChange={set('email')} required disabled={locked} />
          </Field>
          <Field label={tx('Mobile number')} required hint={tx('Mobile is recorded but not yet verified (no SMS OTP).')}>
            <FieldInput inputMode="tel" value={form.mobile} onChange={set('mobile')} required disabled={locked} />
          </Field>
        </fieldset>

        <fieldset className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <legend className="mb-2 text-sm font-bold text-slate-800">{tx('Address')}</legend>
          <Field label={tx('Address line 1')} required span={2}><FieldInput value={form.address_line1} onChange={set('address_line1')} required minLength={3} /></Field>
          <Field label={tx('Address line 2')} span={2}><FieldInput value={form.address_line2} onChange={set('address_line2')} /></Field>
          <Field label={tx('City')} required><FieldInput value={form.city} onChange={set('city')} required /></Field>
          <Field label={tx('State')} required><FieldInput value={form.state} onChange={set('state')} required /></Field>
          <Field label={tx('PIN code')} required><FieldInput inputMode="numeric" pattern="\d{6}" maxLength={6} value={form.postal_code} onChange={set('postal_code')} required /></Field>
        </fieldset>

        <fieldset className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <legend className="mb-2 text-sm font-bold text-slate-800">{tx('Business / KYC details')}</legend>
          <Field label={tx('Business name')} required><FieldInput value={form.business_name} onChange={set('business_name')} required disabled={locked} /></Field>
          <Field label={tx('Business type')} required>
            <FieldSelect value={form.business_type} onChange={set('business_type')} disabled={locked}>
              {BUSINESS_TYPES.map((b) => <option key={b} value={b}>{tx(BUSINESS_LABEL[b])}</option>)}
            </FieldSelect>
          </Field>
          <Field
            label={tx('PAN')}
            required={!editing}
            hint={editing ? `${tx('Current')}: ${leader?.pan_masked ?? '—'} · ${tx('leave blank to keep')}` : tx('Format ABCDE1234F')}
          >
            <FieldInput value={form.pan_number} onChange={set('pan_number')} required={!editing} maxLength={10} style={{ textTransform: 'uppercase' }} disabled={locked} autoComplete="off" />
          </Field>
          <Field label={tx('GSTIN (optional)')} hint={tx('15 characters')}>
            <FieldInput value={form.gst_number} onChange={set('gst_number')} maxLength={15} style={{ textTransform: 'uppercase' }} disabled={locked} />
          </Field>
        </fieldset>

        <p className="text-xs text-slate-500">
          {tx('KYC documents are verified separately after saving. Generated IDs and the account status cannot be edited here.')}
        </p>
      </form>
    </Modal>
  );
};
