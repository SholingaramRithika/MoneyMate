import { CalendarDays, Clock, CreditCard, Notebook, Pencil, Trash2 } from 'lucide-react';
import { presentTransaction } from '../utils/ledger';
import { useFinance } from '../context/FinanceContext';
import type { Transaction } from '../types';
import { cn, formatDate, formatMoney, toDisplayTime } from '../utils/format';
import { resolveCategory } from './CategoryTile';
import CategoryTile from './CategoryTile';
import Button from './ui/Button';
import Modal from './ui/Modal';

interface TransactionDetailsProps {
  transaction: Transaction;
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}

/** Read-only view of one transaction, with Edit and Delete actions. */
export default function TransactionDetails({ transaction: tx, onClose, onEdit, onDelete }: TransactionDetailsProps) {
  const { categories, settings } = useFinance();
  const cat = resolveCategory(categories, tx.categoryId);
  const presentation = presentTransaction(tx);
  const isIncome = presentation.tone === 'good';
  const created = new Date(tx.createdAt);
  const updated = new Date(tx.updatedAt);
  const edited = updated.getTime() - created.getTime() > 1000;

  return (
    <Modal
      open
      onClose={onClose}
      title="Transaction details"
      size="sm"
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" className="text-danger hover:bg-danger/10 hover:text-danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => onDelete(tx)}>
            Delete
          </Button>
          <Button icon={<Pencil className="h-4 w-4" />} onClick={() => onEdit(tx)}>
            Edit transaction
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="relative overflow-hidden rounded-2xl border border-line p-5" style={{ background: `linear-gradient(135deg, ${cat.color}22, transparent 70%)` }}>
          <div className="flex items-center gap-4">
            <CategoryTile category={cat} />
            <div className="min-w-0">
              <p className="truncate text-sm text-fg-muted">{cat.name}</p>
              <p className="truncate text-base font-semibold">{tx.description || cat.name}</p>
            </div>
          </div>
          <p className={cn('mt-5 text-3xl font-semibold tracking-tight tabular-nums', isIncome ? 'text-success' : 'text-fg')}>
            {isIncome ? '+' : '−'}
            {formatMoney(tx.amount, settings.currency)}
          </p>
          <span
            className={cn(
              'mt-2 inline-flex rounded-md px-2 py-0.5 text-xs font-medium',
              isIncome ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger',
            )}
          >
            {isIncome ? 'Income' : 'Expense'}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
          <Detail icon={CalendarDays} label="Date" value={formatDate(tx.date)} />
          <Detail icon={Clock} label="Time" value={toDisplayTime(tx.time)} />
          <Detail icon={CreditCard} label="Payment" value={tx.paymentMethod} />
          <Detail icon={Notebook} label="Category" value={cat.name} />
        </dl>

        {tx.notes && (
          <div className="rounded-xl border border-line bg-surface-2 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Notes</p>
            <p className="mt-1.5 whitespace-pre-wrap text-sm">{tx.notes}</p>
          </div>
        )}

        <p className="text-xs text-fg-muted">
          Added {created.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
          {edited && ` · Last edited ${updated.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`}
        </p>
      </div>
    </Modal>
  );
}

function Detail({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
      <div className="min-w-0">
        <dt className="text-xs text-fg-muted">{label}</dt>
        <dd className="truncate font-medium">{value}</dd>
      </div>
    </div>
  );
}
