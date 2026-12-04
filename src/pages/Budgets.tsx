import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { CircleAlert, CircleCheck, Pencil, PiggyBank, Plus, Wallet, TrendingDown } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import type { Category, TransactionType } from '../types';
import { CATEGORY_COLOR_OPTIONS, CATEGORY_ICON_OPTIONS } from '../utils/constants';
import { getCategoryIcon } from '../utils/categoryMeta';
import { expenseByCategory, monthRange, sumInRange } from '../utils/calculations';
import { cn, formatMoney } from '../utils/format';
import CategoryTile from '../components/CategoryTile';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Panel from '../components/ui/Panel';
import StatCard from '../components/ui/StatCard';
import Skeleton from '../components/ui/Skeleton';
import SegmentedControl from '../components/ui/SegmentedControl';
import { ProgressBar, ProgressRing, type ProgressTone } from '../components/ui/Progress';
import { inputClass, labelClass } from '../components/ui/styles';

interface BudgetStatus {
  label: string;
  tone: ProgressTone;
}

function statusFor(percent: number, warning: number, critical: number): BudgetStatus {
  if (percent >= 100) return { label: 'Over budget', tone: 'danger' };
  if (percent >= critical) return { label: 'Critical', tone: 'danger' };
  if (percent >= warning) return { label: 'Nearing limit', tone: 'warning' };
  return { label: 'On track', tone: 'success' };
}

const CHIP: Record<ProgressTone, string> = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger/10 text-danger',
  accent: 'bg-accent/10 text-accent',
};

export default function Budgets() {
  const { transactions, categories, settings, updateSettings, updateCategory, addCategory, loading } = useFinance();
  const { toast } = useToast();
  const currency = settings.currency;
  const warning = settings.alertThresholds?.warning ?? 75;
  const critical = settings.alertThresholds?.critical ?? 90;

  const [monthlyOpen, setMonthlyOpen] = useState(false);
  const [categoryModal, setCategoryModal] = useState<{ mode: 'add' } | { mode: 'edit'; category: Category } | null>(null);

  const thisMonth = monthRange(0);
  const monthCats = useMemo(() => expenseByCategory(transactions, thisMonth), [transactions, thisMonth.start, thisMonth.end]);
  const monthTotals = useMemo(() => sumInRange(transactions, thisMonth), [transactions, thisMonth.start, thisMonth.end]);

  const monthlyBudget = settings.monthlyBudget ?? 0;
  const spent = monthTotals.expense;
  const remaining = monthlyBudget - spent;
  const monthlyPercent = monthlyBudget ? (spent / monthlyBudget) * 100 : 0;
  const monthlyStatus = statusFor(monthlyPercent, warning, critical);

  const budgetedCategories = categories.filter((c) => c.kind !== 'income');
  const totalCategoryBudget = budgetedCategories.reduce((s, c) => s + (c.budget ?? 0), 0);

  const saveMonthly = async (value: number | undefined) => {
    try {
      await updateSettings({ ...settings, monthlyBudget: value });
      toast(value ? 'Monthly budget saved' : 'Monthly budget removed');
      setMonthlyOpen(false);
    } catch {
      toast('Could not save the budget.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-16 w-64" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-fg-muted">{thisMonth.label}</p>
          <h2 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">Budgets</h2>
        </div>
        <Button variant="secondary" onClick={() => setMonthlyOpen(true)} icon={<Wallet className="h-4 w-4" />}>
          {monthlyBudget ? 'Edit monthly budget' : 'Set monthly budget'}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Monthly budget" value={monthlyBudget ? formatMoney(monthlyBudget, currency) : 'Not set'} icon={Wallet} tone="accent" footnote={monthlyBudget ? 'Total for this month' : 'Set one to track progress'} />
        <StatCard label="Spent this month" value={formatMoney(spent, currency)} icon={TrendingDown} tone="danger" footnote={`${monthTotals.income ? 'Against income of ' + formatMoney(monthTotals.income, currency) : 'No income recorded'}`} />
        <StatCard
          label={remaining < 0 ? 'Over budget by' : 'Remaining'}
          value={monthlyBudget ? formatMoney(Math.abs(remaining), currency) : '—'}
          icon={remaining < 0 ? CircleAlert : CircleCheck}
          tone={remaining < 0 ? 'danger' : 'success'}
          footnote={monthlyBudget ? (remaining < 0 ? 'Above the monthly limit' : `${Math.round(100 - monthlyPercent)}% of budget left`) : undefined}
        />
        <StatCard label="Category budgets" value={totalCategoryBudget ? formatMoney(totalCategoryBudget, currency) : '—'} icon={PiggyBank} tone="violet" footnote={`${categories.filter((c) => c.budget).length} of ${budgetedCategories.length} categories budgeted`} />
      </div>

      <Panel className="overflow-hidden">
        <div className="grid items-center gap-6 md:grid-cols-[auto_1fr]">
          <div className="relative mx-auto flex h-36 w-36 items-center justify-center md:mx-0">
            <ProgressRing percent={monthlyBudget ? monthlyPercent : 0} size={144} stroke={12} tone={monthlyBudget ? monthlyStatus.tone : 'accent'} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold tabular-nums">{monthlyBudget ? `${Math.round(monthlyPercent)}%` : '—'}</span>
              <span className="text-xs text-fg-muted">{monthlyBudget ? 'used' : 'no budget'}</span>
            </div>
          </div>
          <div className="min-w-0 space-y-4">
            {monthlyBudget ? (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-lg font-semibold">Monthly spending</h3>
                  <span className={cn('rounded-md px-2 py-0.5 text-xs font-medium', CHIP[monthlyStatus.tone])}>{monthlyStatus.label}</span>
                </div>
                <ProgressBar percent={monthlyPercent} tone={monthlyStatus.tone} />
                <p className="text-sm text-fg-muted tabular-nums">
                  {formatMoney(spent, currency)} spent of {formatMoney(monthlyBudget, currency)}.{' '}
                  {remaining >= 0
                    ? `${formatMoney(remaining, currency)} left for the rest of the month.`
                    : `You are ${formatMoney(Math.abs(remaining), currency)} over budget.`}
                </p>
                <p className="text-xs text-fg-muted">
                  Alerts trigger at {warning}% (warning) and {critical}% (critical). Adjust these in Settings.
                </p>
              </>
            ) : (
              <>
                <h3 className="text-lg font-semibold">Give your month a limit</h3>
                <p className="max-w-xl text-sm text-fg-muted">
                  A monthly budget shows how much you have spent and how much is left. Category budgets below help you see which areas
                  need attention.
                </p>
                <Button onClick={() => setMonthlyOpen(true)} icon={<Wallet className="h-4 w-4" />}>
                  Set monthly budget
                </Button>
              </>
            )}
          </div>
        </div>
      </Panel>

      <section aria-labelledby="category-budgets-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 id="category-budgets-heading" className="text-lg font-semibold">
              Category budgets
            </h3>
            <p className="text-sm text-fg-muted">Track each category against its own monthly limit.</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setCategoryModal({ mode: 'add' })} icon={<Plus className="h-4 w-4" />}>
            New category
          </Button>
        </div>

        {budgetedCategories.length === 0 ? (
          <Panel>
            <p className="text-sm text-fg-muted">No expense categories yet. Create one to start budgeting.</p>
          </Panel>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {budgetedCategories.map((c) => {
              const catSpent = monthCats[c.id] ?? 0;
              const budget = c.budget ?? 0;
              const percent = budget ? (catSpent / budget) * 100 : 0;
              const st = budget ? statusFor(percent, warning, critical) : null;
              const diff = budget - catSpent;
              return (
                <article key={c.id} className="animate-fade-up rounded-2xl border border-line bg-surface p-5 shadow-card backdrop-blur-xl">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <CategoryTile category={c} />
                      <div className="min-w-0">
                        <h4 className="truncate font-semibold">{c.name}</h4>
                        <p className="text-xs text-fg-muted">{budget ? 'Monthly limit' : 'No limit set'}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCategoryModal({ mode: 'edit', category: c })}
                      aria-label={`Edit ${c.name}`}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-fg-muted transition hover:bg-line/60 hover:text-fg"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>

                  {budget && st ? (
                    <div className="mt-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn('rounded-md px-2 py-0.5 text-xs font-medium', CHIP[st.tone])}>{st.label}</span>
                        <span className="text-xs font-medium tabular-nums text-fg-muted">{Math.round(percent)}%</span>
                      </div>
                      <ProgressBar percent={percent} tone={st.tone} />
                      <div className="flex items-baseline justify-between gap-2 text-sm tabular-nums">
                        <span className="font-semibold">{formatMoney(catSpent, currency)}</span>
                        <span className="text-fg-muted">of {formatMoney(budget, currency)}</span>
                      </div>
                      <p className={cn('text-xs', diff < 0 ? 'text-danger' : 'text-fg-muted')}>
                        {diff < 0 ? `Over by ${formatMoney(Math.abs(diff), currency)}` : `${formatMoney(diff, currency)} remaining this month`}
                      </p>
                    </div>
                  ) : (
                    <div className="mt-5 space-y-3">
                      <p className="text-sm text-fg-muted">
                        Spent this month: <span className="font-medium text-fg tabular-nums">{formatMoney(catSpent, currency)}</span>
                      </p>
                      <Button variant="secondary" size="sm" onClick={() => setCategoryModal({ mode: 'edit', category: c })}>
                        Set a budget
                      </Button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {monthlyOpen && (
        <MonthlyBudgetModal
          currentValue={monthlyBudget}
          currency={currency}
          onClose={() => setMonthlyOpen(false)}
          onSave={saveMonthly}
        />
      )}

      {categoryModal && (
        <CategoryModal
          key={categoryModal.mode === 'edit' ? categoryModal.category.id : 'new'}
          mode={categoryModal.mode}
          category={categoryModal.mode === 'edit' ? categoryModal.category : undefined}
          currency={currency}
          onClose={() => setCategoryModal(null)}
          onSave={async (values) => {
            try {
              if (categoryModal.mode === 'edit') {
                // Type is fixed after creation, so edits never change a category's kind.
                await updateCategory(categoryModal.category.id, {
                  name: values.name,
                  icon: values.icon,
                  color: values.color,
                  budget: values.budget,
                });
                toast('Category updated');
              } else {
                await addCategory(values);
                toast('Category created');
              }
              setCategoryModal(null);
            } catch {
              toast('Could not save the category.', 'error');
            }
          }}
        />
      )}
    </div>
  );
}

function MonthlyBudgetModal({
  currentValue,
  currency,
  onClose,
  onSave,
}: {
  currentValue: number;
  currency: string;
  onClose: () => void;
  onSave: (value: number | undefined) => void;
}) {
  const [value, setValue] = useState(currentValue ? String(currentValue) : '');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(value);
    if (!value) return onSave(undefined);
    if (Number.isNaN(parsed) || parsed <= 0) return;
    onSave(parsed);
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Monthly budget"
      description="The total you plan to spend in a calendar month."
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="monthly-budget-form">
            Save budget
          </Button>
        </div>
      }
    >
      <form id="monthly-budget-form" onSubmit={submit} className="space-y-3">
        <div>
          <label htmlFor="monthly-budget" className={labelClass}>
            Amount ({currency})
          </label>
          <input
            id="monthly-budget"
            inputMode="decimal"
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^0-9.]/g, ''))}
            placeholder="e.g. 50000"
            className={inputClass}
          />
          <p className="mt-1.5 text-xs text-fg-muted">Leave empty and save to remove the monthly budget.</p>
        </div>
      </form>
    </Modal>
  );
}

function CategoryModal({
  mode,
  category,
  onClose,
  onSave,
}: {
  mode: 'add' | 'edit';
  category?: Category;
  currency: string;
  onClose: () => void;
  onSave: (values: Omit<Category, 'id'>) => Promise<void>;
}) {
  const [name, setName] = useState(category?.name ?? '');
  const [kind, setKind] = useState<TransactionType>(category?.kind ?? 'expense');
  const [icon, setIcon] = useState(category?.icon ?? 'Tag');
  const [color, setColor] = useState(category?.color ?? CATEGORY_COLOR_OPTIONS[0]);
  const [budget, setBudget] = useState(category?.budget ? String(category.budget) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Give the category a name.');
    const parsed = budget ? parseFloat(budget) : undefined;
    if (parsed !== undefined && (Number.isNaN(parsed) || parsed <= 0)) return setError('Budget must be greater than zero.');
    setError('');
    setSaving(true);
    // Categories are only offered as 'income' or 'expense'; transfers never have a category.
    await onSave({ name: name.trim(), kind: kind as 'income' | 'expense', icon, color, budget: parsed });
    setSaving(false);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={mode === 'add' ? 'New category' : `Edit ${category?.name ?? 'category'}`}
      description="Categories appear when you record transactions."
      size="md"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" disabled={saving}>
            {saving ? 'Saving…' : mode === 'add' ? 'Create category' : 'Save changes'}
          </Button>
        </div>
      }
    >
      <form id="category-form" onSubmit={submit} noValidate className="space-y-5">
        <div>
          <label htmlFor="cat-name" className={labelClass}>
            Name
          </label>
          <input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. Groceries" className={inputClass} />
        </div>

        {mode === 'add' && (
          <div>
            <span className={labelClass}>Type</span>
            <SegmentedControl
              label="Category type"
              fullWidth
              value={kind}
              onChange={setKind}
              options={[
                { value: 'expense', label: 'Expense' },
                { value: 'income', label: 'Income' },
              ]}
            />
          </div>
        )}

        <div>
          <span className={labelClass}>Icon</span>
          <div role="radiogroup" aria-label="Icon" className="grid grid-cols-6 gap-2 sm:grid-cols-8">
            {CATEGORY_ICON_OPTIONS.map((name) => {
              const Icon = getCategoryIcon(name);
              const selected = icon === name;
              return (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={name}
                  onClick={() => setIcon(name)}
                  className={cn(
                    'flex aspect-square items-center justify-center rounded-xl border transition focus-visible:outline-accent',
                    selected ? 'border-accent bg-accent/10 text-accent' : 'border-line bg-surface-2 text-fg-muted hover:text-fg',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className={labelClass}>Colour</span>
          <div role="radiogroup" aria-label="Colour" className="flex flex-wrap gap-2.5">
            {CATEGORY_COLOR_OPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className={cn('h-8 w-8 rounded-full transition', color === c ? 'ring-2 ring-offset-2 ring-offset-surface-solid' : 'hover:scale-110')}
                style={{ backgroundColor: c, boxShadow: color === c ? `0 0 0 2px ${c}` : undefined }}
              />
            ))}
          </div>
        </div>

        {kind === 'expense' && (
          <div>
            <label htmlFor="cat-budget" className={labelClass}>
              Monthly budget <span className="normal-case tracking-normal text-fg-muted/70">(optional)</span>
            </label>
            <input id="cat-budget" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="e.g. 8000" className={inputClass} />
          </div>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}
      </form>
    </Modal>
  );
}
