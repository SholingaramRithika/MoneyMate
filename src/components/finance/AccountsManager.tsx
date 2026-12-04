import { useState } from 'react';
import { Landmark, Pencil, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useToast } from '../../context/ToastContext';
import type { Account, AccountType } from '../../types';
import { ACCOUNT_COLORS, ACCOUNT_TYPES } from '../../utils/constants';
import { cn, formatMoney } from '../../utils/format';
import { round2 } from '../../utils/ledger';
import Button from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import EmptyState from '../ui/EmptyState';
import Modal from '../ui/Modal';
import { inputClass, labelClass } from '../ui/styles';

/** Accounts list with balances, plus add / edit / delete. Used in Settings. */
export default function AccountsManager() {
  const { accounts, balance, settings, addAccount, updateAccount, deleteAccount } = useFinance();
  const { toast } = useToast();
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  const [removing, setRemoving] = useState<Account | null>(null);

  const currency = settings.currency;

  return (
    <div className="space-y-4">
      {accounts.length === 0 ? (
        <EmptyState
          compact
          icon={Landmark}
          title="No accounts yet"
          description="Add the accounts you use, such as a bank account, UPI wallet or cash. Balances are calculated from your starting amount and recorded transactions."
          action={<Button onClick={() => setEditing('new')} icon={<Plus className="h-4 w-4" />}>Add account</Button>}
        />
      ) : (
        <>
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {accounts.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: a.color }} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg">{a.name}</p>
                  <p className="text-xs text-fg-muted">
                    {ACCOUNT_TYPES.find((t) => t.value === a.type)?.label ?? 'Account'} · starts at {formatMoney(a.startingBalance, currency)}
                  </p>
                </div>
                <p className={cn('shrink-0 text-sm font-semibold tabular-nums', (balance.byAccount[a.id] ?? 0) < 0 ? 'text-danger' : 'text-fg')}>
                  {formatMoney(balance.byAccount[a.id] ?? 0, currency)}
                </p>
                <button type="button" aria-label={`Edit ${a.name}`} onClick={() => setEditing(a)} className="rounded-lg p-2 text-fg-muted hover:bg-line/60 hover:text-fg">
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" aria-label={`Delete ${a.name}`} onClick={() => setRemoving(a)} className="rounded-lg p-2 text-fg-muted hover:bg-danger/10 hover:text-danger">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          {balance.unassigned !== 0 && (
            <p className="text-xs text-fg-muted">
              {formatMoney(balance.unassigned, currency)} comes from transactions not linked to an account. It is included in your total balance.
            </p>
          )}
          <Button variant="secondary" onClick={() => setEditing('new')} icon={<Plus className="h-4 w-4" />}>Add account</Button>
        </>
      )}

      {editing && (
        <AccountForm
          account={editing === 'new' ? null : editing}
          currency={currency}
          onClose={() => setEditing(null)}
          onSave={async (values) => {
            if (editing === 'new') await addAccount(values);
            else await updateAccount(editing.id, values);
            toast(editing === 'new' ? 'Account added' : 'Account updated');
            setEditing(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!removing}
        title="Delete account?"
        message={`"${removing?.name}" will be removed. Its transactions stay in your history but are no longer linked to an account, and the total balance is unchanged.`}
        confirmLabel="Delete account"
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          await deleteAccount(removing.id);
          toast('Account deleted');
          setRemoving(null);
        }}
      />
    </div>
  );
}

function AccountForm({ account, currency, onClose, onSave }: {
  account: Account | null;
  currency: string;
  onClose: () => void;
  onSave: (values: Omit<Account, 'id' | 'createdAt'>) => Promise<void>;
}) {
  const [name, setName] = useState(account?.name ?? '');
  const [type, setType] = useState<AccountType>(account?.type ?? 'bank');
  const [starting, setStarting] = useState(account ? String(account.startingBalance) : '0');
  const [color, setColor] = useState(account?.color ?? ACCOUNT_COLORS[0]);
  const [errors, setErrors] = useState<{ name?: string; starting?: string }>({});
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Give the account a name.';
    if (name.trim().length > 40) next.name = 'Keep the name under 40 characters.';
    const amount = Number(starting);
    if (starting.trim() === '' || !Number.isFinite(amount)) next.starting = 'Enter an amount, for example 25000 or 0.';
    else if (Math.abs(amount) > 10_000_000) next.starting = 'That amount is too large.';
    setErrors(next);
    if (next.name || next.starting) return;
    setSaving(true);
    try {
      await onSave({ name: name.trim(), type, startingBalance: round2(amount), color });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={account ? 'Edit account' : 'Add account'}
      description="The starting balance is what this account held when you began tracking it."
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Save account'}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="acc-name" className={labelClass}>Name</label>
          <input id="acc-name" className={inputClass} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="e.g. HDFC savings" />
          {errors.name && <p className="mt-1 text-xs text-danger">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="acc-type" className={labelClass}>Type</label>
          <select id="acc-type" className={inputClass} value={type} onChange={(e) => setType(e.target.value as AccountType)}>
            {ACCOUNT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="acc-start" className={labelClass}>Starting balance ({currency})</label>
          <input id="acc-start" inputMode="decimal" className={inputClass} value={starting} onChange={(e) => setStarting(e.target.value)} />
          {errors.starting && <p className="mt-1 text-xs text-danger">{errors.starting}</p>}
        </div>
        <div>
          <span className={labelClass}>Colour</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Account colour">
            {ACCOUNT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className={cn('h-8 w-8 rounded-full transition', color === c && 'ring-2 ring-fg ring-offset-2 ring-offset-surface-solid')}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
