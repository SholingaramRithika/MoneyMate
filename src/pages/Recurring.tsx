import { useState } from 'react';
import type { ReactNode } from 'react';
import { CalendarClock, Pause, Pencil, Play, Plus, Trash2, CheckCircle2, Receipt, TrendingUp, TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import type { RecurringFrequency, RecurringRule } from '../types';
import { PAYMENT_METHODS } from '../utils/constants';
import { cn, formatMoney, formatShortDate } from '../utils/format';
import { todayKey } from '../utils/dates';
import { dueOccurrences } from '../utils/ledger';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import Panel from '../components/ui/Panel';
import { inputClass, labelClass } from '../components/ui/styles';

const FREQ_LABEL: Record<RecurringFrequency, string> = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' };

export default function Recurring() {
  const { recurring, categories, accounts, settings, addRecurring, updateRecurring, deleteRecurring, markRecurringPaid } = useFinance();
  const { toast } = useToast();
  const [editing, setEditing] = useState<RecurringRule | 'new' | null>(null);
  const [removing, setRemoving] = useState<RecurringRule | null>(null);
  const today = todayKey();
  const sorted = [...recurring].sort((a, b) => Number(b.active) - Number(a.active) || a.nextDate.localeCompare(b.nextDate));

  const pay = async (rule: RecurringRule) => {
    try {
      await markRecurringPaid(rule.id);
      toast(`${rule.name} recorded`);
    } catch {
      toast('Could not record this payment.', 'error');
    }
  };

  const activeCount = recurring.filter((r) => r.active).length;
  const pausedCount = recurring.length - activeCount;
  const overdueCount = recurring.filter((r) => r.active && r.nextDate < today).length;

  return (
    <div className="space-y-6">
      <section aria-label="Recurring summary" className="grid grid-cols-3 gap-3 sm:gap-4">
        <SummaryTile icon={CalendarClock} label="Active" value={activeCount} tone="accent" />
        <SummaryTile icon={Pause} label="Paused" value={pausedCount} tone="muted" />
        <SummaryTile icon={TriangleAlert} label="Overdue" value={overdueCount} tone={overdueCount ? 'danger' : 'muted'} />
      </section>

      <Panel
        title="Bills and recurring payments"
        subtitle="Rent, subscriptions, EMIs and regular income. Marking one paid records a transaction and moves to the next date."
        action={<Button onClick={() => setEditing('new')} icon={<Plus className="h-4 w-4" />}>Add recurring</Button>}
      >
        {sorted.length === 0 ? (
          <EmptyState
            compact
            icon={CalendarClock}
            title="Nothing recurring yet"
            description="Add a monthly subscription, rent or salary so it shows up here and on your dashboard."
          />
        ) : (
          <ul className="space-y-3">
            {sorted.map((r) => {
              const overdue = r.active && r.nextDate < today;
              const category = categories.find((c) => c.id === r.categoryId);
              const status: RuleStatus = !r.active ? 'paused' : overdue ? 'overdue' : 'active';
              const isIncome = r.type === 'income';
              return (
                <li
                  key={r.id}
                  className={cn(
                    'rounded-2xl border p-4 transition duration-300 sm:p-5',
                    overdue ? 'border-danger/30 bg-danger/[0.04]' : 'border-line bg-surface-solid/60 hover:border-line-strong',
                    !r.active && 'opacity-70',
                  )}
                >
                  <div className="flex items-start gap-3.5 sm:gap-4">
                    <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', isIncome ? 'bg-success/10 text-success' : 'bg-accent/10 text-accent')}>
                      {isIncome ? <TrendingUp className="h-5 w-5" aria-hidden /> : <Receipt className="h-5 w-5" aria-hidden />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 truncate font-semibold text-fg">{r.name}</p>
                        <StatusChip status={status} />
                      </div>
                      <p className="mt-0.5 text-xs text-fg-muted">
                        {FREQ_LABEL[r.frequency]} · {category?.name ?? 'Uncategorised'} · {isIncome ? 'Income' : 'Expense'}
                      </p>
                      <p className={cn('mt-1 text-xs', overdue ? 'font-medium text-danger' : 'text-fg-muted')}>
                        {!r.active ? 'Paused' : overdue ? `Overdue since ${formatShortDate(r.nextDate)}` : `Next ${formatShortDate(r.nextDate)}`}
                        {r.endDate ? ` · ends ${formatShortDate(r.endDate)}` : ''}
                      </p>
                    </div>
                    <p className={cn('shrink-0 text-base font-semibold tabular-nums sm:text-lg', isIncome ? 'text-success' : 'text-fg')}>
                      {formatMoney(r.amount, settings.currency)}
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                    {r.active && (
                      <Button variant={overdue ? 'primary' : 'secondary'} onClick={() => pay(r)} icon={<CheckCircle2 className="h-4 w-4" />}>
                        Mark paid
                      </Button>
                    )}
                    <div className="ml-auto flex items-center gap-1">
                      <IconAction
                        label={r.active ? `Pause ${r.name}` : `Resume ${r.name}`}
                        onClick={async () => { await updateRecurring(r.id, { active: !r.active }); toast(r.active ? 'Paused' : 'Resumed'); }}
                      >
                        {r.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </IconAction>
                      <IconAction label={`Edit ${r.name}`} onClick={() => setEditing(r)}>
                        <Pencil className="h-4 w-4" />
                      </IconAction>
                      <IconAction label={`Delete ${r.name}`} danger onClick={() => setRemoving(r)}>
                        <Trash2 className="h-4 w-4" />
                      </IconAction>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {editing && (
        <RecurringForm
          rule={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={async (values) => {
            if (editing === 'new') await addRecurring(values);
            else await updateRecurring(editing.id, values);
            toast(editing === 'new' ? 'Recurring payment added' : 'Recurring payment updated');
            setEditing(null);
          }}
          categories={categories}
          accounts={accounts}
          currency={settings.currency}
        />
      )}

      <ConfirmDialog
        open={!!removing}
        title="Delete recurring payment?"
        message={`"${removing?.name}" will stop being scheduled. Transactions already recorded from it are kept.`}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          await deleteRecurring(removing.id);
          toast('Recurring payment deleted');
          setRemoving(null);
        }}
      />
    </div>
  );
}

function RecurringForm({ rule, onClose, onSave, categories, accounts, currency }: {
  rule: RecurringRule | null;
  onClose: () => void;
  onSave: (values: Omit<RecurringRule, 'id' | 'createdAt'>) => Promise<void>;
  categories: { id: string; name: string; kind?: string }[];
  accounts: { id: string; name: string }[];
  currency: string;
}) {
  const [name, setName] = useState(rule?.name ?? '');
  const [amount, setAmount] = useState(rule ? String(rule.amount) : '');
  const [type, setType] = useState<'income' | 'expense'>(rule?.type ?? 'expense');
  const [categoryId, setCategoryId] = useState(rule?.categoryId ?? '');
  const [accountId, setAccountId] = useState(rule?.accountId ?? '');
  const [frequency, setFrequency] = useState<RecurringFrequency>(rule?.frequency ?? 'monthly');
  const [nextDate, setNextDate] = useState(rule?.nextDate ?? todayKey());
  const [endDate, setEndDate] = useState(rule?.endDate ?? '');
  const [paymentMethod, setPaymentMethod] = useState<RecurringRule['paymentMethod']>(rule?.paymentMethod ?? 'UPI');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const cats = categories.filter((c) => !c.kind || c.kind === type);

  const submit = async () => {
    const value = Number(amount);
    if (!name.trim()) return setError('Give it a name, such as "Netflix" or "Rent".');
    if (!amount || !Number.isFinite(value) || value <= 0) return setError('Enter an amount greater than zero.');
    if (!categoryId) return setError('Choose a category.');
    if (!nextDate) return setError('Choose the next payment date.');
    if (endDate && endDate < nextDate) return setError('The end date must be after the next payment date.');
    setError('');
    setSaving(true);
    try {
      await onSave({
        name: name.trim(), amount: Math.round(value * 100) / 100, type, categoryId,
        accountId: accountId || undefined, paymentMethod, frequency, nextDate,
        endDate: endDate || undefined, active: rule?.active ?? true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={rule ? 'Edit recurring payment' : 'Add recurring payment'}
      size="md"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="rec-name" className={labelClass}>Name</label>
            <input id="rec-name" className={inputClass} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Home internet" />
          </div>
          <div>
            <label htmlFor="rec-amount" className={labelClass}>Amount ({currency})</label>
            <input id="rec-amount" inputMode="decimal" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div>
            <span className={labelClass}>Type</span>
            <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
              {(['expense', 'income'] as const).map((t) => (
                <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => { setType(t); setCategoryId(''); }}
                  className={cn('rounded-lg py-2 text-sm font-medium capitalize transition', type === t ? 'bg-surface-solid text-fg shadow-sm' : 'text-fg-muted')}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="rec-cat" className={labelClass}>Category</label>
            <select id="rec-cat" className={inputClass} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Choose…</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="rec-freq" className={labelClass}>Repeats</label>
            <select id="rec-freq" className={inputClass} value={frequency} onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
          <div>
            <label htmlFor="rec-next" className={labelClass}>Next payment date</label>
            <input id="rec-next" type="date" className={inputClass} value={nextDate} onChange={(e) => setNextDate(e.target.value)} />
          </div>
          <div>
            <label htmlFor="rec-end" className={labelClass}>Ends on (optional)</label>
            <input id="rec-end" type="date" className={inputClass} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <div>
            <label htmlFor="rec-acc" className={labelClass}>Account (optional)</label>
            <select id="rec-acc" className={inputClass} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">Not linked</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="rec-pm" className={labelClass}>Payment method</label>
            <select id="rec-pm" className={inputClass} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as RecurringRule['paymentMethod'])}>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <p className="text-xs text-fg-muted">
          Reminders are shown in the app. Browser push notifications are not part of the web version.
          {rule ? '' : ` Occurrences due today or earlier will appear as overdue until marked paid.`}
        </p>
        {rule && dueOccurrences(rule, todayKey()).length > 0 && (
          <p className="text-xs text-fg-muted">{dueOccurrences(rule, todayKey()).length} occurrence(s) are currently due. Mark each one paid to record it.</p>
        )}
      </div>
    </Modal>
  );
}

type RuleStatus = 'active' | 'paused' | 'overdue';

const STATUS_CHIP: Record<RuleStatus, { label: string; className: string }> = {
  active: { label: 'Active', className: 'bg-accent/10 text-accent ring-accent/20' },
  paused: { label: 'Paused', className: 'bg-line/70 text-fg-muted ring-line-strong' },
  overdue: { label: 'Overdue', className: 'bg-danger/10 text-danger ring-danger/25' },
};

function StatusChip({ status }: { status: RuleStatus }) {
  const s = STATUS_CHIP[status];
  return <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1', s.className)}>{s.label}</span>;
}

function SummaryTile({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: number; tone: 'accent' | 'danger' | 'muted' }) {
  return (
    <div className="glass rounded-2xl border border-line p-3.5 shadow-card sm:p-5">
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="whitespace-nowrap text-xs font-medium text-fg-muted sm:text-sm">{label}</p>
        <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg sm:h-9 sm:w-9',
          tone === 'danger' ? 'bg-danger/10 text-danger' : tone === 'accent' ? 'bg-accent/10 text-accent' : 'bg-line/60 text-fg-muted')}>
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <p className={cn('mt-2 text-2xl font-semibold tabular-nums sm:text-3xl', tone === 'danger' ? 'text-danger' : 'text-fg')}>{value}</p>
    </div>
  );
}

/** Icon action with a 40px touch target. The aria-label is always the full action name. */
function IconAction({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn('inline-flex h-10 w-10 items-center justify-center rounded-xl text-fg-muted transition focus-visible:outline-accent',
        danger ? 'hover:bg-danger/10 hover:text-danger' : 'hover:bg-line/60 hover:text-fg')}
    >
      {children}
    </button>
  );
}
