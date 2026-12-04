import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox, CheckCircle2, XCircle, Copy, Pencil, ShieldAlert, ClipboardPaste, Clock } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useCandidates } from '../context/candidatesState';
import { sourceName } from '../native/sourceName';
import { useToast } from '../context/ToastContext';
import type { TransactionCandidate } from '../native/candidates';
import { parseNotificationText } from '../native/upiParser';
import { candidateFingerprint } from '../native/candidates';
import { cn, formatMoney, formatShortDate } from '../utils/format';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import Panel from '../components/ui/Panel';
import { inputClass, labelClass } from '../components/ui/styles';
import type { ReviewEdits } from '../context/CandidatesContext';
import { isNativeApp } from '../native/bridge';

const CONFIDENCE_LABEL = (c: number) => (c >= 0.8 ? 'High' : c >= 0.6 ? 'Medium' : 'Low');

export default function Review() {
  const { settings, accounts, transactions, categories } = useFinance();
  const { pending, candidates, reconciliation, accessGranted } = useCandidates();
  const [editing, setEditing] = useState<{ c: TransactionCandidate; mode: 'approve' | 'edit' } | null>(null);
  const [duplicating, setDuplicating] = useState<TransactionCandidate | null>(null);
  const history = candidates.filter((c) => c.status !== 'pending').length;
  const currency = settings.currency;
  const native = isNativeApp();

  return (
    <div className="space-y-6">
      <Panel
        title="Notification access"
        subtitle={native ? 'MoneyMate reads only the payment apps you choose, and only to find completed payments.' : 'Automatic detection runs in the Android app. You can still review payments you paste below.'}
        action={native && accessGranted === false ? <Link to="/settings#detection" className="text-sm font-medium text-accent hover:underline">Set up</Link> : undefined}
      >
        {native && accessGranted === false ? (
          <p className="flex items-start gap-2 text-sm text-fg-muted"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" /> Notification access is off, so nothing is being detected. Turn it on in Settings → Automatic detection.</p>
        ) : native ? (
          <p className="text-sm text-fg-muted">Access is on for {settings.notificationApps?.length ?? 0} selected app{(settings.notificationApps?.length ?? 0) === 1 ? '' : 's'}.</p>
        ) : (
          <p className="text-sm text-fg-muted">Browsers cannot read other apps' notifications. The Android app can, after you grant access.</p>
        )}
      </Panel>

      <Panel title="How your balance is reconciled" subtitle="Detected payments change your balance only after you approve them.">
        <div className="grid gap-3 sm:grid-cols-3">
          <Figure label="Approved from notifications" value={formatMoney(reconciliation.approvedEffect, currency)} hint={`${reconciliation.approvedCount} transaction${reconciliation.approvedCount === 1 ? '' : 's'} included in your balance`} />
          <Figure label="Waiting for review" value={formatMoney(reconciliation.pendingAmount, currency)} hint={`${reconciliation.pendingCount} not in your balance`} tone="muted" />
          <Figure label="Handled" value={String(history)} hint="Approved, rejected or marked duplicate" tone="muted" />
        </div>
      </Panel>

      <Panel title="Waiting for review" subtitle="Check each payment against your bank or app before approving.">
        {pending.length === 0 ? (
          <EmptyState
            compact
            icon={Inbox}
            title="Nothing to review"
            description={native ? 'When a supported app reports a completed payment, it appears here for you to approve.' : 'Paste a payment notification below to create a review item.'}
          />
        ) : (
          <ul className="space-y-3">
            {pending.map((c) => (
              <CandidateCard
                key={c.id}
                c={c}
                currency={currency}
                onApprove={() => setEditing({ c, mode: 'approve' })}
                onEdit={() => setEditing({ c, mode: 'edit' })}
                onDuplicate={() => setDuplicating(c)}
              />
            ))}
          </ul>
        )}
      </Panel>

      <PasteNotification />

      {editing && (
        <ReviewDialog
          candidate={editing.c}
          mode={editing.mode}
          accounts={accounts}
          categories={categories}
          currency={currency}
          onClose={() => setEditing(null)}
        />
      )}
      {duplicating && (
        <DuplicateDialog candidate={duplicating} transactions={transactions} currency={currency} onClose={() => setDuplicating(null)} />
      )}
    </div>
  );
}

function Figure({ label, value, hint, tone }: { label: string; value: string; hint: string; tone?: 'muted' }) {
  const muted = tone === 'muted';
  return (
    <div className={cn('rounded-xl border p-4', muted ? 'border-line bg-surface-2/70' : 'emerald-soft border-accent/20')}>
      <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">{label}</p>
      <p className={cn('mt-1.5 text-xl font-semibold tabular-nums', muted ? 'text-fg-muted' : 'text-fg')}>{value}</p>
      <p className="mt-0.5 text-xs text-fg-muted">{hint}</p>
    </div>
  );
}

function CandidateCard({ c, currency, onApprove, onEdit, onDuplicate }: {
  c: TransactionCandidate; currency: string; onApprove: () => void; onEdit: () => void; onDuplicate: () => void;
}) {
  const { reject } = useCandidates();
  const sign = c.type === 'income' ? '+' : c.type === 'refund' ? '+' : '−';
  const label = c.type === 'income' ? 'Income' : c.type === 'refund' ? 'Refund' : 'Expense';
  const amountTone = sign === '+' ? 'text-success' : 'text-fg';
  const pct = Math.round(c.confidence * 100);
  const meterTone = c.confidence >= 0.8 ? 'bg-success' : c.confidence >= 0.6 ? 'bg-gold' : 'bg-danger';
  return (
    <li className="relative overflow-hidden rounded-2xl border border-line bg-surface-solid p-4 pl-5 shadow-card sm:p-5 sm:pl-6">
      <span aria-hidden className={cn('absolute inset-y-0 left-0 w-1', sign === '+' ? 'bg-success' : 'bg-accent')} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 font-semibold text-gold-text ring-1 ring-gold/30">
              <Clock className="h-3 w-3" aria-hidden /> Waiting for review
            </span>
            <span className="rounded-full bg-accent/10 px-2 py-0.5 font-medium text-accent">{sourceName(c)}</span>
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-fg-muted">{label}</span>
            {!c.verified && <span className="rounded-full bg-warning/10 px-2 py-0.5 font-medium text-warning">Format not verified</span>}
          </div>
          <p className="mt-2.5 truncate text-base font-semibold text-fg">{c.merchant}</p>
          <p className="mt-0.5 text-xs text-fg-muted">
            {formatShortDate(c.date)} · {c.time}
            {c.accountHint ? ` · account ending ${c.accountHint}` : ' · account not identified'}
            {c.reference ? ` · ref ${c.reference}` : ''}
          </p>
        </div>
        <p className={cn('shrink-0 text-lg font-semibold tabular-nums', amountTone)}>{sign}{formatMoney(c.amount, currency)}</p>
      </div>
      <div className="mt-4 rounded-xl bg-surface-2/70 p-3">
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-fg-muted">Confidence: {CONFIDENCE_LABEL(c.confidence)}</span>
          <span className="font-medium tabular-nums text-fg">{pct}%</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
          <div className={cn('h-full rounded-full transition-[width] duration-700', meterTone)} style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={onApprove} icon={<CheckCircle2 className="h-4 w-4" />}>Approve</Button>
        <Button variant="secondary" onClick={onEdit} icon={<Pencil className="h-4 w-4" />}>Edit</Button>
        <Button variant="secondary" onClick={onDuplicate} icon={<Copy className="h-4 w-4" />}>Mark duplicate</Button>
        <Button variant="ghost" onClick={async () => { await reject(c.id); }} icon={<XCircle className="h-4 w-4" />}>Reject</Button>
      </div>
    </li>
  );
}

function ReviewDialog({ candidate, mode, accounts, categories, currency, onClose }: {
  candidate: TransactionCandidate;
  mode: 'approve' | 'edit';
  accounts: { id: string; name: string }[];
  categories: { id: string; name: string; kind?: string }[];
  currency: string;
  onClose: () => void;
}) {
  const { approve, saveEdits } = useCandidates();
  const [type, setType] = useState<ReviewEdits['type']>(candidate.type);
  const [amount, setAmount] = useState(String(candidate.amount));
  const [merchant, setMerchant] = useState(candidate.merchant);
  const [date, setDate] = useState(candidate.date);
  const [time, setTime] = useState(candidate.time);
  const kind = type === 'income' ? 'income' : 'expense';
  const cats = categories.filter((c) => !c.kind || c.kind === kind);
  const [categoryId, setCategoryId] = useState(cats[0]?.id ?? '');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const edits = (): ReviewEdits | string => {
    const value = Number(amount);
    if (!amount || !Number.isFinite(value) || value <= 0) return 'Enter an amount greater than zero.';
    if (mode === 'approve' && !categoryId) return 'Choose a category.';
    if (!date || date > new Date().toISOString().slice(0, 10)) return 'Choose a date that is not in the future.';
    return { type, amount: value, merchant, date, time, categoryId, accountId: accountId || undefined };
  };

  const run = async () => {
    const result = edits();
    if (typeof result === 'string') return setError(result);
    setError('');
    setBusy(true);
    try {
      if (mode === 'approve') await approve(candidate.id, result);
      else await saveEdits(candidate.id, result);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={mode === 'approve' ? 'Approve payment' : 'Edit payment'}
      description={mode === 'approve'
        ? 'Approving adds this payment to your transactions and updates your balance once.'
        : 'Changes are saved, but the payment stays in review and your balance does not change.'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={run} disabled={busy}>{busy ? 'Saving…' : mode === 'approve' ? 'Approve and add' : 'Save changes'}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1" role="radiogroup" aria-label="Transaction type">
          {(['expense', 'income', 'refund'] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => setType(t)}
              className={cn('rounded-lg py-2 text-sm font-medium capitalize', type === t ? 'bg-surface-solid shadow-sm' : 'text-fg-muted')}>{t}</button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="rv-amount" className={labelClass}>Amount ({currency})</label><input id="rv-amount" inputMode="decimal" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          <div><label htmlFor="rv-merchant" className={labelClass}>Merchant or payee</label><input id="rv-merchant" className={inputClass} value={merchant} maxLength={80} onChange={(e) => setMerchant(e.target.value)} /></div>
          <div><label htmlFor="rv-date" className={labelClass}>Date</label><input id="rv-date" type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div><label htmlFor="rv-time" className={labelClass}>Time</label><input id="rv-time" type="time" className={inputClass} value={time} onChange={(e) => setTime(e.target.value)} /></div>
          {mode === 'approve' && (
            <div><label htmlFor="rv-cat" className={labelClass}>Category</label>
              <select id="rv-cat" className={inputClass} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}
          <div><label htmlFor="rv-acc" className={labelClass}>Account</label>
            <select id="rv-acc" className={inputClass} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">Not linked</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            {candidate.accountHint && <p className="mt-1 text-xs text-fg-muted">The notification mentioned an account ending {candidate.accountHint}. Choose the matching account.</p>}
          </div>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    </Modal>
  );
}

function DuplicateDialog({ candidate, transactions, currency, onClose }: {
  candidate: TransactionCandidate; transactions: { id: string; amount: number; description?: string; date: string; type: string }[]; currency: string; onClose: () => void;
}) {
  const { markDuplicate } = useCandidates();
  const matches = useMemo(
    () => transactions.filter((t) => t.type !== 'transfer' && Math.abs(t.amount - candidate.amount) < 0.005).slice(-25).reverse(),
    [transactions, candidate.amount],
  );
  const [choice, setChoice] = useState<string>(matches[0]?.id ?? '');
  return (
    <Modal
      open
      onClose={onClose}
      title="Mark as duplicate"
      description="A duplicate is closed without changing your balance. Choose the transaction it repeats, or leave it unlinked if the original is not in MoneyMate."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={async () => { await markDuplicate(candidate.id, choice || undefined); onClose(); }}>Mark as duplicate</Button>
        </div>
      }
    >
      <div className="space-y-2" role="radiogroup" aria-label="Matching transaction">
        {matches.map((t) => (
          <label key={t.id} className={cn('flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 text-sm', choice === t.id ? 'border-accent bg-accent/5' : 'border-line')}>
            <span className="flex items-center gap-2"><input type="radio" name="dup" checked={choice === t.id} onChange={() => setChoice(t.id)} /> {t.description || 'Untitled'} · {formatShortDate(t.date)}</span>
            <span className="tabular-nums">{formatMoney(t.amount, currency)}</span>
          </label>
        ))}
        <label className={cn('flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm', choice === '' ? 'border-accent bg-accent/5' : 'border-line')}>
          <input type="radio" name="dup" checked={choice === ''} onChange={() => setChoice('')} /> The original is not in MoneyMate
        </label>
      </div>
    </Modal>
  );
}

/** Lets the user paste a notification's text. It is parsed with the same rules as the native listener. */
function PasteNotification() {
  const { addPasted } = useCandidates();
  const { toast } = useToast();
  const [text, setText] = useState('');
  const [result, setResult] = useState<string>('');

  const check = async () => {
    const now = Date.now();
    const parsed = parseNotificationText('', text, now);
    if (parsed.verdict === 'rejected') {
      setResult(`Not added. ${REJECT_TEXT[parsed.reason]}`);
      return;
    }
    const p = parsed.parsed;
    const candidate: TransactionCandidate = {
      id: '',
      fingerprint: candidateFingerprint({ type: p.type, amount: p.amount, date: p.date, merchant: p.merchant, reference: p.reference }),
      status: 'pending',
      type: p.type,
      amount: p.amount,
      merchant: p.merchant || 'Unknown payee',
      date: p.date,
      time: p.time,
      reference: p.reference,
      accountHint: p.accountHint,
      sourcePackage: 'manual',
      sourceLabel: 'Pasted text',
      verified: false,
      confidence: Math.min(p.confidence, 0.6),
      detectedAt: new Date(now).toISOString(),
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    };
    const outcome = await addPasted(candidate);
    if (outcome === 'duplicate') setResult('Already known. This payment matches one you have or one already in review.');
    else {
      setResult('Added to Waiting for review.');
      setText('');
      toast('Payment added to review');
    }
  };

  return (
    <Panel title="Paste a payment notification" subtitle="Test a notification or add one yourself. The text is checked by the same rules as automatic detection, and you approve it before it counts.">
      <div className="space-y-3">
        <label htmlFor="paste-text" className={labelClass}>Notification text</label>
        <textarea id="paste-text" rows={3} className={cn(inputClass, 'resize-none')} value={text} onChange={(e) => { setText(e.target.value); setResult(''); }} placeholder="e.g. You paid ₹450.00 to Swiggy on 05 Dec 2026 via UPI. Ref 412345678901" maxLength={1000} />
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="secondary" onClick={check} disabled={!text.trim()} icon={<ClipboardPaste className="h-4 w-4" />}>Check and add to review</Button>
          {result && <p className="text-sm text-fg-muted" role="status">{result}</p>}
        </div>
      </div>
    </Panel>
  );
}

const REJECT_TEXT: Record<string, string> = {
  no_amount: 'No amount was found.',
  not_completed: 'It does not describe a completed payment.',
  failed_or_declined: 'It describes a failed or declined payment.',
  pending: 'It describes a payment that is still pending.',
  sensitive_or_otp: 'It looks like a one-time password or a sensitive message, so it was not stored.',
  promotional: 'It looks like an offer or promotion.',
  payment_request: 'It is a request for payment, not a completed payment.',
  no_direction: 'It is unclear whether money went out or came in.',
};
