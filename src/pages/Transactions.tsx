import { useEffect, useMemo, useState } from 'react';
import { presentTransaction } from '../utils/ledger';
import { incomeEffect, spendingEffect } from '../utils/ledger';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Pencil, Plus, Receipt, Search, Trash2, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import type { Transaction, TransactionType } from '../types';
import { monthRange, sortTransactions, toDateKey } from '../utils/calculations';
import { cn, formatDate, formatMoney, formatShortDate, toDisplayTime } from '../utils/format';
import { subDays } from 'date-fns';
import CategoryTile, { resolveCategory } from '../components/CategoryTile';
import TransactionForm from '../components/TransactionForm';
import TransactionDetails from '../components/TransactionDetails';
import EmptyState from '../components/ui/EmptyState';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Panel from '../components/ui/Panel';
import SegmentedControl from '../components/ui/SegmentedControl';
import Skeleton from '../components/ui/Skeleton';
import { iconButtonClass, inputClass, selectClass } from '../components/ui/styles';

type DateRangeKey = 'all' | '7d' | '30d' | 'this-month' | 'last-month' | 'custom';
type SortKey = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

const PAGE_SIZE = 12;

const DATE_OPTIONS: { value: DateRangeKey; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'custom', label: 'Custom range' },
];

function boundsFor(key: DateRangeKey, customStart: string, customEnd: string): { start?: string; end?: string } {
  const now = new Date();
  switch (key) {
    case '7d':
      return { start: toDateKey(subDays(now, 6)), end: toDateKey(now) };
    case '30d':
      return { start: toDateKey(subDays(now, 29)), end: toDateKey(now) };
    case 'this-month': {
      const m = monthRange(0);
      return { start: m.start, end: m.end };
    }
    case 'last-month': {
      const m = monthRange(1);
      return { start: m.start, end: m.end };
    }
    case 'custom':
      return { start: customStart || undefined, end: customEnd || undefined };
    default:
      return {};
  }
}

export default function Transactions() {
  const { transactions, categories, settings, deleteTransaction, loading } = useFinance();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();

  const [formOpen, setFormOpen] = useState(false);
  const [editTx, setEditTx] = useState<Transaction | null>(null);
  const [newType, setNewType] = useState<TransactionType | undefined>(undefined);
  const [detailTx, setDetailTx] = useState<Transaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  const [query, setQuery] = useState(params.get('q') ?? '');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dateRange, setDateRange] = useState<DateRangeKey>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [sort, setSort] = useState<SortKey>('date-desc');
  const [page, setPage] = useState(1);

  // Header search links here with ?q=, and the mobile add button links with ?new=1.
  useEffect(() => {
    const q = params.get('q');
    if (q !== null) setQuery(q);
    if (params.get('new')) {
      const t = params.get('type');
      setEditTx(null);
      setNewType(t === 'income' || t === 'expense' ? t : undefined);
      setFormOpen(true);
      const next = new URLSearchParams(params);
      next.delete('new');
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const currency = settings.currency;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const { start, end } = boundsFor(dateRange, customStart, customEnd);
    const list = transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && t.categoryId !== categoryFilter) return false;
      if (start && t.date < start) return false;
      if (end && t.date > end) return false;
      if (q) {
        const haystack = [t.description, t.notes, resolveCategory(categories, t.categoryId).name, t.paymentMethod, String(t.amount)]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    switch (sort) {
      case 'date-asc':
        return sortTransactions(list).reverse();
      case 'amount-desc':
        return list.slice().sort((a, b) => b.amount - a.amount);
      case 'amount-asc':
        return list.slice().sort((a, b) => a.amount - b.amount);
      default:
        return sortTransactions(list);
    }
  }, [transactions, categories, query, typeFilter, categoryFilter, dateRange, customStart, customEnd, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, t) => {
          acc.income += incomeEffect(t);
          acc.expense += spendingEffect(t);
          return acc;
        },
        { income: 0, expense: 0 },
      ),
    [filtered],
  );

  // Changing any filter returns to the first page.
  useEffect(() => {
    setPage(1);
  }, [query, typeFilter, categoryFilter, dateRange, customStart, customEnd, sort]);

  const hasFilters = query || typeFilter !== 'all' || categoryFilter !== 'all' || dateRange !== 'all';
  const clearFilters = () => {
    setQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setDateRange('all');
    setCustomStart('');
    setCustomEnd('');
  };

  const openAdd = () => {
    setEditTx(null);
    setNewType(undefined);
    setFormOpen(true);
  };
  const openEdit = (tx: Transaction) => {
    setDetailTx(null);
    setEditTx(tx);
    setNewType(undefined);
    setFormOpen(true);
  };
  const closeForm = () => setFormOpen(false);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTransaction(deleteTarget.id);
      toast('Transaction deleted');
    } catch {
      toast('Could not delete the transaction.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const toggleSort = (field: 'date' | 'amount') => {
    setSort((current) => {
      if (field === 'date') return current === 'date-desc' ? 'date-asc' : 'date-desc';
      return current === 'amount-desc' ? 'amount-asc' : 'amount-desc';
    });
  };

  const sortIcon = (field: 'date' | 'amount') => {
    if (!sort.startsWith(field)) return <ArrowUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden />;
    return sort.endsWith('desc') ? <ArrowDown className="h-3.5 w-3.5" aria-hidden /> : <ArrowUp className="h-3.5 w-3.5" aria-hidden />;
  };

  const renderHeader = () => (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm text-fg-muted">
          {transactions.length} {transactions.length === 1 ? 'transaction' : 'transactions'} recorded
        </p>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Transactions</h2>
      </div>
      {transactions.length > 0 && (
        <div className="hidden md:block">
          <Button onClick={openAdd} icon={<Plus className="h-4 w-4" />}>
            Add transaction
          </Button>
        </div>
      )}
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-5">
        {renderHeader()}
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {renderHeader()}

      {transactions.length === 0 ? (
        <Panel>
          <EmptyState
            icon={Receipt}
            title="No transactions yet"
            description="Record your first income or expense. Totals, charts and insights update as soon as you save."
            action={<Button onClick={openAdd} icon={<Plus className="h-4 w-4" />}>Add your first transaction</Button>}
          />
        </Panel>
      ) : (
        <>
          {/* Filters */}
          <Panel padded={false} bodyClassName="p-4 sm:p-5">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-64 flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden />
                  <label htmlFor="tx-search" className="sr-only">
                    Search transactions
                  </label>
                  <input
                    id="tx-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search description, notes, category, amount…"
                    className={cn(inputClass, 'h-10 py-0 pl-10 pr-9 [&::-webkit-search-cancel-button]:appearance-none')}
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-fg-muted hover:bg-line/60 hover:text-fg"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <SegmentedControl
                  label="Transaction type"
                  value={typeFilter}
                  onChange={setTypeFilter}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'income', label: 'Income' },
                    { value: 'expense', label: 'Expenses' },
                  ]}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className={cn(selectClass, 'h-10 min-w-44 flex-1 py-0 sm:flex-none')}
                >
                  <option value="all">All categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by date"
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
                  className={cn(selectClass, 'h-10 min-w-44 flex-1 py-0 sm:flex-none')}
                >
                  {DATE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                {hasFilters && (
                  <Button variant="ghost" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                )}
              </div>
            </div>
            {dateRange === 'custom' && (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-md">
                <div>
                  <label htmlFor="range-start" className="mb-1 block text-xs text-fg-muted">
                    From
                  </label>
                  <input id="range-start" type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className={cn(inputClass, 'h-10 py-0')} />
                </div>
                <div>
                  <label htmlFor="range-end" className="mb-1 block text-xs text-fg-muted">
                    To
                  </label>
                  <input id="range-end" type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className={cn(inputClass, 'h-10 py-0')} />
                </div>
              </div>
            )}
          </Panel>

          {/* Summary strip */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              { label: 'Showing', value: String(filtered.length), tone: 'text-fg' },
              { label: 'Income', value: formatMoney(totals.income, currency, { compact: true }), tone: 'text-success' },
              { label: 'Expenses', value: formatMoney(totals.expense, currency, { compact: true }), tone: 'text-danger' },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-surface px-4 py-3 backdrop-blur-xl">
                <p className="text-xs text-fg-muted">{s.label}</p>
                <p className={cn('mt-0.5 truncate text-sm font-semibold tabular-nums sm:text-base', s.tone)}>{s.value}</p>
              </div>
            ))}
          </div>

          {filtered.length === 0 ? (
            <Panel>
              <EmptyState
                icon={Search}
                title="No transactions match"
                description="Try a different search term or widen the date range."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
                compact
              />
            </Panel>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-hidden rounded-2xl border border-line bg-surface shadow-card backdrop-blur-xl md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-fg-muted">
                        <th scope="col" className="px-5 py-3 font-medium">
                          <button type="button" onClick={() => toggleSort('date')} className="inline-flex items-center gap-1.5 hover:text-fg">
                            Date {sortIcon('date')}
                          </button>
                        </th>
                        <th scope="col" className="px-3 py-3 font-medium">Description</th>
                        <th scope="col" className="px-3 py-3 font-medium">Category</th>
                        <th scope="col" className="px-3 py-3 font-medium">Payment</th>
                        <th scope="col" className="px-3 py-3 font-medium">Type</th>
                        <th scope="col" className="px-3 py-3 text-right font-medium">
                          <button type="button" onClick={() => toggleSort('amount')} className="inline-flex items-center gap-1.5 hover:text-fg">
                            Amount {sortIcon('amount')}
                          </button>
                        </th>
                        <th scope="col" className="w-24 px-5 py-3 text-right font-medium">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageItems.map((t) => {
                        const cat = resolveCategory(categories, t.categoryId);
                        return (
                          <tr
                            key={t.id}
                            onClick={() => setDetailTx(t)}
                            className="group cursor-pointer border-b border-line/70 transition last:border-0 hover:bg-line/30"
                          >
                            <td className="whitespace-nowrap px-5 py-3.5 text-fg-muted tabular-nums">
                              <div className="text-fg">{formatShortDate(t.date)}</div>
                              <div className="text-xs">{toDisplayTime(t.time)}</div>
                            </td>
                            <td className="max-w-[260px] px-3 py-3.5">
                              <div className="truncate font-medium text-fg">{t.description || cat.name}</div>
                              {t.notes && <div className="truncate text-xs text-fg-muted">{t.notes}</div>}
                            </td>
                            <td className="px-3 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <CategoryTile category={cat} size="sm" />
                                <span className="truncate text-fg">{cat.name}</span>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3.5 text-fg-muted">{t.paymentMethod}</td>
                            <td className="px-3 py-3.5">
                              <span
                                className={cn(
                                  'inline-flex rounded-md px-2 py-0.5 text-xs font-medium',
                                  presentTransaction(t).tone === 'good' ? 'bg-success/10 text-success' : presentTransaction(t).tone === 'muted' ? 'bg-fg-muted/10 text-fg-muted' : 'bg-danger/10 text-danger',
                                )}
                              >
                                {presentTransaction(t).label}
                              </span>
                            </td>
                            <td
                              className={cn(
                                'whitespace-nowrap px-3 py-3.5 text-right font-semibold tabular-nums',
                                presentTransaction(t).tone === 'good' ? 'text-success' : presentTransaction(t).tone === 'muted' ? 'text-fg-muted' : 'text-fg',
                              )}
                            >
                              {presentTransaction(t).sign}
                              {formatMoney(t.amount, currency)}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex justify-end gap-1 opacity-70 transition group-hover:opacity-100">
                                <button
                                  type="button"
                                  aria-label={`Edit ${t.description || cat.name}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEdit(t);
                                  }}
                                  className={iconButtonClass}
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete ${t.description || cat.name}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeleteTarget(t);
                                  }}
                                  className={cn(iconButtonClass, 'hover:bg-danger/10 hover:text-danger')}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile cards */}
              <ul className="space-y-2.5 md:hidden">
                {pageItems.map((t) => {
                  const cat = resolveCategory(categories, t.categoryId);
                  return (
                    <li key={t.id} className="rounded-2xl border border-line bg-surface p-4 shadow-card backdrop-blur-xl">
                      <div role="button" tabIndex={0} onClick={() => setDetailTx(t)} onKeyDown={(e) => e.key === 'Enter' && setDetailTx(t)} className="flex cursor-pointer items-start gap-3 text-left">
                        <CategoryTile category={cat} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <p className="truncate font-medium text-fg">{t.description || cat.name}</p>
                            <p className={cn('shrink-0 font-semibold tabular-nums', presentTransaction(t).tone === 'good' ? 'text-success' : presentTransaction(t).tone === 'muted' ? 'text-fg-muted' : 'text-fg')}>
                              {presentTransaction(t).sign}
                              {formatMoney(t.amount, currency)}
                            </p>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-fg-muted">
                            {cat.name} · {t.paymentMethod} · {formatDate(t.date)}, {toDisplayTime(t.time)}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 flex justify-end gap-2 border-t border-line pt-3">
                        <Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => openEdit(t)}>
                          Edit
                        </Button>
                        <Button size="sm" variant="danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setDeleteTarget(t)}>
                          Delete
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Pagination */}
              {totalPages > 1 && (
                <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-sm text-fg-muted">
                    Page {currentPage} of {totalPages}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <Button variant="secondary" size="sm" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} icon={<ChevronLeft className="h-4 w-4" />}>
                      Previous
                    </Button>
                    <Button variant="secondary" size="sm" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>
                      Next <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </nav>
              )}
            </>
          )}
        </>
      )}

      {formOpen && <TransactionForm onClose={closeForm} initial={editTx ?? (newType ? { type: newType } : undefined)} />}
      {detailTx && (
        <TransactionDetails
          transaction={detailTx}
          onClose={() => setDetailTx(null)}
          onEdit={openEdit}
          onDelete={(tx) => {
            setDetailTx(null);
            setDeleteTarget(tx);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete transaction?"
        message={deleteTarget ? `Remove "${deleteTarget.description || resolveCategory(categories, deleteTarget.categoryId).name}" (${formatMoney(deleteTarget.amount, currency)})? This cannot be undone.` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
