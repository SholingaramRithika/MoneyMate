import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Banknote, CreditCard, Ellipsis, Landmark, Smartphone, Trash2, Plus, Check, Wallet as WalletIcon, ArrowRightLeft, Undo2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import type { PaymentMethod, Transaction, TransactionType } from '../types';
import { PAYMENT_METHODS } from '../utils/constants';
import { cn, currencySymbol } from '../utils/format';
import { toDateKey } from '../utils/calculations';
import { getCategoryIcon } from '../utils/categoryMeta';
import { TRANSFER_CATEGORY_ID, isDuplicate } from '../utils/ledger';
import Modal from './ui/Modal';
import Button from './ui/Button';
import ConfirmDialog from './ui/ConfirmDialog';
import SegmentedControl from './ui/SegmentedControl';
import { inputClass, labelClass } from './ui/styles';

interface TransactionFormProps {
  onClose: () => void;
  initial?: Partial<Transaction>;
}

const PAYMENT_ICONS: Record<PaymentMethod, LucideIcon> = {
  Cash: Banknote,
  UPI: Smartphone,
  'Debit Card': CreditCard,
  'Credit Card': CreditCard,
  'Bank Transfer': Landmark,
  Wallet: WalletIcon,
  Other: Ellipsis,
};

interface FormErrors {
  amount?: string;
  categoryId?: string;
  date?: string;
  time?: string;
  accountId?: string;
  toAccountId?: string;
}

const todayKey = () => toDateKey(new Date());

/** Add, edit or delete one transaction: standard income/expense, refunds, or transfers between accounts. */
export default function TransactionForm({ onClose, initial }: TransactionFormProps) {
  const { addTransaction, updateTransaction, deleteTransaction, categories, settings, accounts, transactions } = useFinance();
  const { toast } = useToast();
  const isEdit = !!initial?.id;
  const symbol = currencySymbol(settings.currency);

  const initialMode: TransactionType | 'refund' =
    initial?.type === 'expense' && initial?.kind === 'refund' ? 'refund' : (initial?.type || 'expense');
  const [mode, setMode] = useState<TransactionType | 'refund'>(initialMode);
  const [amount, setAmount] = useState(initial?.amount?.toString() || '');
  const [categoryId, setCategoryId] = useState(initial?.categoryId || '');
  // New entries default to the first account so balances reflect where the money actually went.
  const [accountId, setAccountId] = useState(initial?.accountId || (isEdit ? '' : accounts[0]?.id ?? ''));
  const [toAccountId, setToAccountId] = useState(initial?.toAccountId || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [date, setDate] = useState(initial?.date || todayKey());
  const [time, setTime] = useState(initial?.time || new Date().toTimeString().slice(0, 5));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(initial?.paymentMethod || 'UPI');
  const [reference, setReference] = useState(initial?.reference || '');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  // Refunds and standard expenses share the expense categories, so the form maps modes onto stored fields.
  const storedType: TransactionType = mode === 'refund' ? 'expense' : mode;
  const isTransferMode = storedType === 'transfer';

  const availableCategories = useMemo(
    () => categories.filter((c) => !c.kind || c.kind === storedType),
    [categories, storedType],
  );
  const quickIds = settings.quickCategoryIds;

  const onModeChange = (next: TransactionType | 'refund') => {
    setMode(next);
    setErrors({});
    setDuplicateWarning(null);
    if (next === 'transfer') {
      setCategoryId(TRANSFER_CATEGORY_ID);
      setPaymentMethod('Bank Transfer');
      return;
    }
    const nextType: TransactionType = next === 'refund' ? 'expense' : next;
    if (categoryId === TRANSFER_CATEGORY_ID) setCategoryId('');
    // Drop a category that does not belong to the new type.
    const stillValid = categories.some((c) => c.id === categoryId && (!c.kind || c.kind === nextType));
    if (!stillValid) setCategoryId('');
    if (paymentMethod === 'Bank Transfer' && initial?.paymentMethod !== 'Bank Transfer') setPaymentMethod('UPI');
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const parsed = parseFloat(amount);
    if (!amount || Number.isNaN(parsed)) next.amount = 'Enter an amount.';
    else if (parsed <= 0) next.amount = 'Amount must be greater than zero.';
    else if (!/^\d+(\.\d{1,2})?$/.test(amount)) next.amount = 'Use up to two decimal places.';
    if (!isTransferMode && !categoryId) next.categoryId = 'Choose a category.';
    if (!date) next.date = 'Pick a date.';
    else if (date > todayKey()) next.date = "Future dates can't be recorded yet.";
    if (!time) next.time = 'Pick a time.';
    if (isTransferMode) {
      if (!accountId) next.accountId = 'Choose the account the money leaves.';
      if (!toAccountId) next.toAccountId = 'Choose the account it goes to.';
      if (accountId && accountId === toAccountId) next.toAccountId = 'Choose two different accounts.';
    }
    return next;
  };

  /** Looks for an existing record that matches this one, excluding the record being edited. */
  const findDuplicate = (): Transaction | undefined => {
    const candidate = { amount: parseFloat(amount), type: storedType, date, time, description: description.trim(), reference: reference.trim() || undefined };
    return transactions.find((t) => t.id !== initial?.id && isDuplicate(candidate, t));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    if (!isEdit && !duplicateWarning) {
      const dup = findDuplicate();
      if (dup) {
        setDuplicateWarning(`A similar transaction already exists: "${dup.description || 'Untitled'}" on ${dup.date}. Press save again to record it anyway.`);
        return;
      }
    }

    const payload: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> = {
      amount: parseFloat(amount),
      type: storedType,
      kind: mode === 'refund' ? 'refund' : undefined,
      categoryId: isTransferMode ? TRANSFER_CATEGORY_ID : categoryId,
      accountId: accountId || undefined,
      toAccountId: isTransferMode ? toAccountId : undefined,
      description: description.trim(),
      date,
      time,
      paymentMethod,
      reference: reference.trim() || undefined,
      notes: notes.trim(),
      tags: initial?.tags ?? [],
      source: initial?.source ?? 'manual',
    };

    setSaving(true);
    try {
      if (isEdit && initial?.id) {
        await updateTransaction(initial.id, payload);
        toast('Transaction updated');
      } else {
        await addTransaction(payload);
        toast(mode === 'transfer' ? 'Transfer recorded' : mode === 'refund' ? 'Refund recorded' : mode === 'income' ? 'Income added' : 'Expense added');
      }
      onClose();
    } catch {
      toast('Could not save the transaction. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initial?.id) return;
    try {
      await deleteTransaction(initial.id);
      toast('Transaction deleted');
      onClose();
    } catch {
      toast('Could not delete the transaction.', 'error');
    }
  };

  const fieldError = (msg?: string) => (msg ? <p className="mt-1.5 text-xs text-danger">{msg}</p> : null);

  const submitLabel = saving
    ? 'Saving…'
    : isEdit ? 'Save changes'
    : mode === 'transfer' ? 'Record transfer'
    : mode === 'refund' ? 'Record refund'
    : mode === 'income' ? 'Add income' : 'Add expense';

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={isEdit ? 'Edit transaction' : 'Add transaction'}
        description={isEdit ? 'Update the details below.' : 'Record income, an expense, a refund or a transfer between your accounts.'}
        size="md"
        footer={
          <div className="flex items-center justify-between gap-3">
            {isEdit ? (
              <Button variant="ghost" className="text-danger hover:bg-danger/10 hover:text-danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmDelete(true)}>
                <span className="hidden sm:inline">Delete</span>
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={onClose}>Cancel</Button>
              <Button type="submit" form="transaction-form" disabled={saving} icon={isEdit ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />} className="min-w-36">
                {submitLabel}
              </Button>
            </div>
          </div>
        }
      >
        <form id="transaction-form" onSubmit={handleSubmit} noValidate className="space-y-6">
          <SegmentedControl
            label="Transaction type"
            fullWidth
            value={mode}
            onChange={onModeChange}
            options={[
              { value: 'expense', label: 'Expense' },
              { value: 'income', label: 'Income' },
              { value: 'refund', label: 'Refund' },
              { value: 'transfer', label: 'Transfer' },
            ]}
          />
          {mode === 'refund' && (
            <p className="-mt-3 flex items-start gap-2 text-xs text-fg-muted">
              <Undo2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              A refund adds money back to the account and reduces spending in the chosen category.
            </p>
          )}
          {isTransferMode && (
            <p className="-mt-3 flex items-start gap-2 text-xs text-fg-muted">
              <ArrowRightLeft className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              A transfer moves money between your own accounts. It is not counted as income or spending.
            </p>
          )}

          <div>
            <label htmlFor="tx-amount" className={labelClass}>Amount</label>
            <div className={cn('flex items-center gap-2 rounded-2xl border bg-surface-2 px-4 py-3 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15', errors.amount ? 'border-danger' : 'border-line')}>
              <span className="text-2xl font-semibold text-fg-muted">{symbol}</span>
              <input
                id="tx-amount"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                aria-invalid={!!errors.amount}
                className="min-w-0 flex-1 bg-transparent text-3xl font-semibold tracking-tight text-fg tabular-nums outline-none placeholder:text-fg-muted/50"
              />
            </div>
            {fieldError(errors.amount)}
          </div>

          {isTransferMode ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="tx-from" className={labelClass}>From account</label>
                <select id="tx-from" value={accountId} onChange={(e) => { setAccountId(e.target.value); setErrors((p) => ({ ...p, accountId: undefined })); }} className={inputClass}>
                  <option value="">Choose…</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                {fieldError(errors.accountId)}
              </div>
              <div>
                <label htmlFor="tx-to" className={labelClass}>To account</label>
                <select id="tx-to" value={toAccountId} onChange={(e) => { setToAccountId(e.target.value); setErrors((p) => ({ ...p, toAccountId: undefined })); }} className={inputClass}>
                  <option value="">Choose…</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                {fieldError(errors.toAccountId)}
              </div>
              {accounts.length < 2 && <p className="text-xs text-fg-muted sm:col-span-2">Add a second account in Settings → Accounts to record transfers.</p>}
            </div>
          ) : (
            <>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className={labelClass + ' mb-0'}>Category</span>
                  {availableCategories.length === 0 && <span className="text-xs text-fg-muted">No categories for this type</span>}
                </div>
                <div role="radiogroup" aria-label="Category" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[...availableCategories]
                    // Categories chosen during onboarding are listed first; the rest stay available.
                    .sort((a, b) => Number(!quickIds?.includes(b.id)) - Number(!quickIds?.includes(a.id)))
                    .map((c) => {
                      const Icon = getCategoryIcon(c.icon);
                      const selected = c.id === categoryId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setCategoryId(c.id)}
                          className={cn(
                            'flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition duration-200 focus-visible:outline-accent',
                            selected ? 'border-accent bg-accent/10 text-fg ring-2 ring-accent/20' : 'border-line bg-surface-2 text-fg-muted hover:border-line-strong hover:text-fg',
                          )}
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${c.color}1f`, color: c.color }}>
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 truncate font-medium">{c.name}</span>
                        </button>
                      );
                    })}
                </div>
                {fieldError(errors.categoryId)}
              </div>
              <div>
                <label htmlFor="tx-account" className={labelClass}>{storedType === 'income' ? 'Received in' : 'Paid from'} <span className="normal-case tracking-normal text-fg-muted/70">(optional)</span></label>
                <select id="tx-account" value={accountId} onChange={(e) => setAccountId(e.target.value)} className={inputClass}>
                  <option value="">Not linked to an account</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            </>
          )}

          <div>
            <label htmlFor="tx-description" className={labelClass}>Description</label>
            <input
              id="tx-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={storedType === 'income' ? 'e.g. March salary' : isTransferMode ? 'e.g. Savings top-up' : 'e.g. Lunch with team'}
              maxLength={120}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-date" className={labelClass}>Date</label>
              <input id="tx-date" type="date" max={todayKey()} value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={!!errors.date} className={cn(inputClass, errors.date && 'border-danger')} />
              {fieldError(errors.date)}
            </div>
            <div>
              <label htmlFor="tx-time" className={labelClass}>Time</label>
              <input id="tx-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-invalid={!!errors.time} className={cn(inputClass, errors.time && 'border-danger')} />
              {fieldError(errors.time)}
            </div>
          </div>

          {!isTransferMode && (
            <div>
              <span className={labelClass}>Payment method</span>
              <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PAYMENT_METHODS.filter((m) => m !== 'Bank Transfer' || paymentMethod === 'Bank Transfer').map((method) => {
                  const Icon = PAYMENT_ICONS[method];
                  const selected = paymentMethod === method;
                  return (
                    <button
                      key={method}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setPaymentMethod(method)}
                      className={cn(
                        'flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition duration-200 focus-visible:outline-accent',
                        selected ? 'border-accent bg-accent/10 font-medium text-fg' : 'border-line bg-surface-2 text-fg-muted hover:border-line-strong hover:text-fg',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{method}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="tx-reference" className={labelClass}>Reference <span className="normal-case tracking-normal text-fg-muted/70">(optional, e.g. UPI or bank reference)</span></label>
            <input id="tx-reference" type="text" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={60} className={inputClass} />
          </div>

          <div>
            <label htmlFor="tx-notes" className={labelClass}>Notes <span className="normal-case tracking-normal text-fg-muted/70">(optional)</span></label>
            <textarea id="tx-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything worth remembering" maxLength={500} className={cn(inputClass, 'resize-none')} />
          </div>

          {duplicateWarning && (
            <div role="alert" className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm text-fg">
              {duplicateWarning}
            </div>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete transaction?"
        message="This permanently removes the transaction and updates your totals. This cannot be undone."
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
      />
    </>
  );
}
