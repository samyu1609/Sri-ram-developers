import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Pencil, Plus, Star } from 'lucide-react';
import {
  Button, Field, FieldInput, FieldSelect, FieldTextarea, Modal, ModalFooter, StatusBadge,
} from '@/components/portal';
import { companyBankApi, type CompanyBankPayload } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import type { CompanyBankAccount } from '@/types/accounts';
import { errMsg, fmtWhen } from './accountsUtils';

const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const ACCOUNT = /^[0-9]{9,18}$/;
const UPI = /^[A-Za-z0-9.\-_]{2,64}@[A-Za-z][A-Za-z0-9.\-]{1,30}$/;

interface FormState {
  label: string; account_name: string; bank_name: string; branch_name: string;
  account_number: string; ifsc: string; account_type: 'CURRENT' | 'SAVINGS' | 'ESCROW';
  upi_id: string; purpose: string; make_primary: boolean; change_reason: string;
}
const EMPTY: FormState = {
  label: '', account_name: '', bank_name: '', branch_name: '', account_number: '', ifsc: '',
  account_type: 'CURRENT', upi_id: '', purpose: '', make_primary: false, change_reason: '',
};

interface Props {
  /** Only Admin may add / change. Accounts can read everything, including inactive accounts. */
  canEdit: boolean;
}

export const BankDetailsTab: React.FC<Props> = ({ canEdit }) => {
  const toast = useToast();
  const [rows, setRows] = useState<CompanyBankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [touched, setTouched] = useState(false);

  const [editing, setEditing] = useState<CompanyBankAccount | null>(null);
  const [edit, setEdit] = useState({ label: '', account_name: '', bank_name: '', branch_name: '', upi_id: '', purpose: '', is_active: true, is_primary: false, change_reason: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await companyBankApi.list();
      setRows(res.data ?? []);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const accountNo = form.account_number.replace(/\s+/g, '');
  const errors: Partial<Record<keyof FormState, string>> = {};
  if (form.label.trim().length < 2) errors.label = 'Required';
  if (form.account_name.trim().length < 2) errors.account_name = 'Required';
  if (form.bank_name.trim().length < 2) errors.bank_name = 'Required';
  if (!ACCOUNT.test(accountNo)) errors.account_number = '9 to 18 digits';
  if (!IFSC.test(form.ifsc.trim().toUpperCase())) errors.ifsc = 'Looks like SBIN0001234';
  if (form.upi_id.trim() && !UPI.test(form.upi_id.trim())) errors.upi_id = 'Looks like name@bank';
  if (form.change_reason.trim().length < 10) errors.change_reason = 'At least 10 characters';
  const valid = Object.keys(errors).length === 0;
  const show = (k: keyof FormState) => (touched ? errors[k] : undefined);

  const submitAdd = async () => {
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    try {
      const payload: CompanyBankPayload = {
        label: form.label.trim(), account_name: form.account_name.trim(), bank_name: form.bank_name.trim(),
        branch_name: form.branch_name.trim() || undefined, account_number: accountNo,
        ifsc: form.ifsc.trim().toUpperCase(), account_type: form.account_type,
        upi_id: form.upi_id.trim() || undefined, purpose: form.purpose.trim() || undefined,
        make_primary: form.make_primary, change_reason: form.change_reason.trim(),
      };
      await companyBankApi.add(payload);
      toast.success('Bank account added', 'The other Admins have been notified.');
      setAddOpen(false);
      await load();
    } catch (e) {
      toast.error('Could not add account', errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const openEdit = (a: CompanyBankAccount) => {
    setEditing(a);
    setEdit({
      label: a.label, account_name: a.account_name, bank_name: a.bank_name, branch_name: a.branch_name ?? '',
      upi_id: a.upi_id ?? '', purpose: a.purpose ?? '', is_active: a.is_active, is_primary: a.is_primary, change_reason: '',
    });
  };
  const editUpiBad = edit.upi_id.trim() !== '' && !UPI.test(edit.upi_id.trim());
  const editOk = edit.label.trim().length >= 2 && edit.account_name.trim().length >= 2 && edit.bank_name.trim().length >= 2 &&
    !editUpiBad && edit.change_reason.trim().length >= 10;

  const submitEdit = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      await companyBankApi.update(editing.id, {
        label: edit.label.trim(), account_name: edit.account_name.trim(), bank_name: edit.bank_name.trim(),
        branch_name: edit.branch_name.trim(), upi_id: edit.upi_id.trim(), purpose: edit.purpose.trim(),
        // only send a flag when it actually changes, so the server's "primary is required" rules are not tripped needlessly
        ...(edit.is_active !== editing.is_active ? { is_active: edit.is_active } : {}),
        ...(edit.is_primary !== editing.is_primary ? { is_primary: edit.is_primary } : {}),
        change_reason: edit.change_reason.trim(),
      });
      toast.success('Bank account updated', 'The change is audited and the other Admins have been notified.');
      setEditing(null);
      await load();
    } catch (e) {
      toast.error('Could not update account', errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-3">
        <p className="max-w-3xl text-[12.5px] text-slate-600">
          Buyers see the <b>active</b> accounts as payment instructions. Every change needs a reason, is audited and notifies
          the other Admins. An account number or IFSC can never be edited and nothing is deleted: add a new account and
          deactivate the old one.
        </p>
        {canEdit && (
          <Button onClick={() => { setForm(EMPTY); setTouched(false); setAddOpen(true); }} leftIcon={<Plus className="h-4 w-4" />}>
            Add account
          </Button>
        )}
      </div>

      {loading ? <p className="p-4 text-sm text-slate-500">Loading…</p>
        : error ? <p className="p-4 text-sm font-semibold text-rose-600">{error} <button className="underline" onClick={load}>Retry</button></p>
        : rows.length === 0 ? <p className="rounded-xl border border-line bg-white p-6 text-center text-sm text-slate-600">No bank accounts yet.</p>
        : (
          <div className="grid gap-3 md:grid-cols-2">
            {rows.map((a) => (
              <article key={a.id} className={`rounded-2xl border bg-white p-4 ${a.is_active ? 'border-line' : 'border-slate-200 opacity-75'}`}>
                <header className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-brand-700" />
                    <h3 className="text-sm font-extrabold text-slate-900">{a.label}</h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {a.is_primary && <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700"><Star className="h-3 w-3" />Primary</span>}
                    <StatusBadge status={a.is_active ? 'Active' : 'Inactive'} />
                  </div>
                </header>
                <dl className="mt-3 grid grid-cols-[110px_1fr] gap-y-1 text-[12.5px]">
                  <dt className="text-slate-500">Account name</dt><dd className="font-semibold text-slate-900">{a.account_name}</dd>
                  <dt className="text-slate-500">Bank</dt><dd>{a.bank_name}{a.branch_name ? `, ${a.branch_name}` : ''}</dd>
                  <dt className="text-slate-500">Account no.</dt><dd className="font-mono font-semibold">{a.account_number}</dd>
                  <dt className="text-slate-500">IFSC</dt><dd className="font-mono">{a.ifsc}</dd>
                  <dt className="text-slate-500">Type</dt><dd>{a.account_type}</dd>
                  {a.upi_id && (<><dt className="text-slate-500">UPI</dt><dd className="font-mono">{a.upi_id}</dd></>)}
                  {a.purpose && (<><dt className="text-slate-500">Use for</dt><dd>{a.purpose}</dd></>)}
                  <dt className="text-slate-500">Updated</dt><dd>{fmtWhen(a.updated_at)}</dd>
                </dl>
                {canEdit && (
                  <div className="mt-3 flex justify-end">
                    <Button size="sm" variant="secondary" onClick={() => openEdit(a)} leftIcon={<Pencil className="h-3.5 w-3.5" />}>Edit</Button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} busy={busy} size="lg" title="Add company bank account"
        subtitle="The account number and IFSC cannot be changed later."
        footer={<ModalFooter onCancel={() => setAddOpen(false)} onConfirm={submitAdd} busy={busy} confirmLabel="Add account" />}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Label" required error={show('label')} hint="e.g. Main collection account"><FieldInput maxLength={80} value={form.label} onChange={(e) => set('label', e.target.value)} /></Field>
          <Field label="Account holder name" required error={show('account_name')}><FieldInput maxLength={150} value={form.account_name} onChange={(e) => set('account_name', e.target.value)} /></Field>
          <Field label="Bank" required error={show('bank_name')}><FieldInput maxLength={100} value={form.bank_name} onChange={(e) => set('bank_name', e.target.value)} /></Field>
          <Field label="Branch"><FieldInput maxLength={100} value={form.branch_name} onChange={(e) => set('branch_name', e.target.value)} /></Field>
          <Field label="Account number" required error={show('account_number')}><FieldInput inputMode="numeric" autoComplete="off" value={form.account_number} onChange={(e) => set('account_number', e.target.value)} /></Field>
          <Field label="IFSC" required error={show('ifsc')}><FieldInput autoComplete="off" value={form.ifsc} onChange={(e) => set('ifsc', e.target.value.toUpperCase())} /></Field>
          <Field label="Account type">
            <FieldSelect value={form.account_type} onChange={(e) => set('account_type', e.target.value as FormState['account_type'])}>
              <option value="CURRENT">Current</option><option value="SAVINGS">Savings</option><option value="ESCROW">Escrow</option>
            </FieldSelect>
          </Field>
          <Field label="UPI ID" error={show('upi_id')}><FieldInput value={form.upi_id} onChange={(e) => set('upi_id', e.target.value)} /></Field>
          <Field label="Purpose" span="full"><FieldInput maxLength={200} value={form.purpose} onChange={(e) => set('purpose', e.target.value)} /></Field>
          <label className="col-span-full flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.make_primary} onChange={(e) => set('make_primary', e.target.checked)} />
            Make this the primary account (the first account is primary automatically)
          </label>
          <Field label="Reason for this change" required span="full" error={show('change_reason')} hint="Audited and sent to the other Admins.">
            <FieldTextarea rows={2} maxLength={500} value={form.change_reason} onChange={(e) => set('change_reason', e.target.value)} />
          </Field>
        </div>
      </Modal>

      <Modal isOpen={editing !== null} onClose={() => setEditing(null)} busy={busy} size="lg" title="Edit bank account"
        subtitle={editing ? `${editing.bank_name} • ${editing.account_number}` : undefined}
        footer={<ModalFooter onCancel={() => setEditing(null)} onConfirm={submitEdit} busy={busy} confirmDisabled={!editOk} confirmLabel="Save change" />}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Label" required><FieldInput maxLength={80} value={edit.label} onChange={(e) => setEdit({ ...edit, label: e.target.value })} /></Field>
          <Field label="Account holder name" required><FieldInput maxLength={150} value={edit.account_name} onChange={(e) => setEdit({ ...edit, account_name: e.target.value })} /></Field>
          <Field label="Bank" required><FieldInput maxLength={100} value={edit.bank_name} onChange={(e) => setEdit({ ...edit, bank_name: e.target.value })} /></Field>
          <Field label="Branch"><FieldInput maxLength={100} value={edit.branch_name} onChange={(e) => setEdit({ ...edit, branch_name: e.target.value })} /></Field>
          <Field label="UPI ID" error={editUpiBad ? 'Looks like name@bank' : undefined}><FieldInput value={edit.upi_id} onChange={(e) => setEdit({ ...edit, upi_id: e.target.value })} /></Field>
          <Field label="Purpose"><FieldInput maxLength={200} value={edit.purpose} onChange={(e) => setEdit({ ...edit, purpose: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={edit.is_active} onChange={(e) => setEdit({ ...edit, is_active: e.target.checked })} />
            Active (shown to buyers)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={edit.is_primary} disabled={editing?.is_primary} onChange={(e) => setEdit({ ...edit, is_primary: e.target.checked })} />
            Primary {editing?.is_primary ? '(choose another account to move this)' : ''}
          </label>
          <Field label="Reason for this change" required span="full" hint="At least 10 characters. Audited and sent to the other Admins.">
            <FieldTextarea rows={2} maxLength={500} value={edit.change_reason} onChange={(e) => setEdit({ ...edit, change_reason: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </div>
  );
};
