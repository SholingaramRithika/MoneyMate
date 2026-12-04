import { useMemo } from 'react';
import { presentTransaction } from '../utils/ledger';
import AccountsSummary from '../components/finance/AccountsSummary';
import DetectionBanner from '../components/finance/DetectionBanner';
import UpcomingBills from '../components/finance/UpcomingBills';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { format, subMonths } from 'date-fns';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarRange,
  Lightbulb,
  PiggyBank,
  Plus,
  Receipt,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  buildBuckets,
  expenseByCategory,
  getTodayTotals,
  monthRange,
  pctChange,
  sortTransactions,
  sumInRange,
} from '../utils/calculations';
import { cn, formatMoney, formatShortDate, formatSignedPercent, toDisplayTime } from '../utils/format';
import { goalMilestone, timeGreeting } from '../utils/greeting';
import { resolveCategory } from '../components/CategoryTile';
import CategoryTile from '../components/CategoryTile';
import StatCard from '../components/ui/StatCard';
import Panel from '../components/ui/Panel';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';
import { ProgressBar, ProgressRing, type ProgressTone } from '../components/ui/Progress';
import GroupedBarChart from '../components/charts/GroupedBarChart';
import TrendAreaChart from '../components/charts/TrendAreaChart';
import DonutChart, { type DonutSlice } from '../components/charts/DonutChart';
import { CHART_PALETTE, useChartTheme } from '../components/charts/chartTheme';

function budgetTone(percent: number, warning = 75, critical = 90): ProgressTone {
  if (percent >= critical) return 'danger';
  if (percent >= warning) return 'warning';
  return 'success';
}

export default function Dashboard() {
  const { transactions, categories, settings, goals, loading, balance, updateSettings } = useFinance();
  const chart = useChartTheme();
  const currency = settings.currency;
  const warning = settings.alertThresholds?.warning ?? 75;
  const critical = settings.alertThresholds?.critical ?? 90;
  const name = settings.displayName?.trim();

  const now = new Date();
  const thisMonth = monthRange(0);
  const lastMonth = monthRange(1);

  const stats = useMemo(() => {
    const cur = sumInRange(transactions, thisMonth);
    const prev = sumInRange(transactions, lastMonth);
    return {
      cur,
      prev,
      monthCats: expenseByCategory(transactions, thisMonth),
      today: getTodayTotals(transactions),
      savingsRate: cur.income > 0 ? (cur.net / cur.income) * 100 : null,
    };
    // Month boundaries are derived from the current date, which changes at most once a day.
  }, [transactions]);

  const trend = useMemo(() => buildBuckets(transactions, 'daily', 30).map((b) => ({ label: b.label, value: b.expense })), [transactions]);

  const cashFlow = useMemo(
    () => buildBuckets(transactions, 'monthly', 6).map((b) => ({ label: b.label, income: b.income, expense: b.expense })),
    [transactions],
  );

  const categorySlices: DonutSlice[] = useMemo(() => {
    const entries = Object.entries(stats.monthCats)
      .filter(([, v]) => v > 0)
      .map(([id, value]) => {
        const cat = resolveCategory(categories, id);
        return { name: cat.name, value, color: cat.color };
      })
      .sort((a, b) => b.value - a.value);
    if (entries.length <= 6) return entries;
    const rest = entries.slice(5).reduce((sum, e) => sum + e.value, 0);
    return [...entries.slice(0, 5), { name: 'Other', value: rest, color: CHART_PALETTE[8] }];
  }, [stats.monthCats, categories]);

  const monthExpenseTotal = categorySlices.reduce((s, e) => s + e.value, 0);

  const budgetRows = useMemo(
    () =>
      categories
        .filter((c) => c.budget && c.budget > 0)
        .map((c) => {
          const spent = stats.monthCats[c.id] ?? 0;
          return { category: c, spent, budget: c.budget as number, percent: (spent / (c.budget as number)) * 100 };
        })
        .sort((a, b) => b.percent - a.percent)
        .slice(0, 5),
    [categories, stats.monthCats],
  );

  const recent = useMemo(() => sortTransactions(transactions).slice(0, 6), [transactions]);

  const topCategory = categorySlices.find((s) => s.name !== 'Other') ?? categorySlices[0];
  const expenseChange = pctChange(stats.cur.expense, stats.prev.expense);
  const incomeChange = pctChange(stats.cur.income, stats.prev.income);
  const monthlyBudget = settings.monthlyBudget ?? 0;
  const remainingMonthly = monthlyBudget - stats.cur.expense;
  const monthlyPercent = monthlyBudget ? (stats.cur.expense / monthlyBudget) * 100 : 0;

  const goalTotals = goals.reduce((acc, g) => ({ saved: acc.saved + g.currentAmount, target: acc.target + g.targetAmount }), { saved: 0, target: 0 });
  const goalPercent = goalTotals.target ? (goalTotals.saved / goalTotals.target) * 100 : 0;
  const topGoals = useMemo(
    () =>
      goals
        .map((g) => ({ g, percent: g.targetAmount ? (g.currentAmount / g.targetAmount) * 100 : 0 }))
        .sort((a, b) => b.percent - a.percent)
        .slice(0, 3),
    [goals],
  );

  const dailyBudget = settings.dailyBudget ?? 0;
  const hasTransactions = transactions.length > 0;

  // Month-over-month comparison for the hero card (expenses).
  const compareMax = Math.max(stats.cur.expense, stats.prev.expense, 1);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-80" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-72 lg:col-span-5" />
          <Skeleton className="h-72 lg:col-span-7" />
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-fg-muted">{format(now, 'EEEE, d MMMM yyyy')}</p>
          <h2 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">
            {timeGreeting(now)}
            {name ? `, ${name}` : ''}
          </h2>
        </div>
        <Link to="/analytics" className="hidden items-center gap-1.5 text-sm font-medium text-accent hover:underline md:inline-flex">
          <CalendarRange className="h-4 w-4" aria-hidden /> View analytics
        </Link>
      </div>

      {/* Balance hero + summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section
          aria-label="Total balance"
          className="animate-fade-up emerald-gradient relative overflow-hidden rounded-hero border border-white/10 p-6 text-white shadow-elevated ring-1 ring-gold/20 sm:p-7 lg:col-span-5"
        >
          <span aria-hidden className="gold-line pointer-events-none absolute inset-x-8 top-0 h-px" />
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gold/20 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-12 h-56 w-56 rounded-full bg-emerald-300/20 blur-3xl" />
          <div className="relative flex h-full flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-white/80">
                <Wallet className="h-4 w-4" aria-hidden /> Total available balance
              </span>
              <button
                type="button"
                onClick={() => updateSettings({ ...settings, hideBalance: !settings.hideBalance })}
                aria-pressed={!!settings.hideBalance}
                className="whitespace-nowrap rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium backdrop-blur hover:bg-white/25"
              >
                {settings.hideBalance ? 'Show balance' : 'Hide balance'}
              </button>
              <span className="hidden whitespace-nowrap rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium backdrop-blur sm:inline-flex">
                {transactions.length} {transactions.length === 1 ? 'transaction' : 'transactions'}
              </span>
            </div>
            <p className="mt-4 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
              {settings.hideBalance ? '••••••' : formatMoney(balance.total, currency)}
            </p>
            <p className="mt-2 text-sm text-white/75">
              Net this month{' '}
              <span className={cn('font-semibold tabular-nums', stats.cur.net < 0 ? 'text-rose-200' : 'text-emerald-200')}>
                {stats.cur.net >= 0 ? '+' : '−'}
                {formatMoney(Math.abs(stats.cur.net), currency)}
              </span>
            </p>
            <p className="mt-1 text-xs text-white/70 sm:hidden">
              {transactions.length} {transactions.length === 1 ? 'transaction' : 'transactions'} recorded
            </p>

            <div className="mt-auto space-y-3 pt-7">
              <p className="text-xs font-medium uppercase tracking-wide text-white/70">Spending vs last month</p>
              <CompareBar label={format(now, 'MMM')} value={stats.cur.expense} max={compareMax} currency={currency} strong />
              <CompareBar label={format(subMonths(now, 1), 'MMM')} value={stats.prev.expense} max={compareMax} currency={currency} />
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-4 lg:col-span-7">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <StatCard label="Income" value={formatMoney(stats.cur.income, currency)} icon={TrendingUp} tone="success" change={incomeChange} changeHint="vs last month" />
            <StatCard label="Expenses" value={formatMoney(stats.cur.expense, currency)} icon={TrendingDown} tone="danger" change={expenseChange} invert changeHint="vs last month" />
            <div className="col-span-2 sm:col-span-1">
              <StatCard
                label="Savings"
                value={formatMoney(stats.cur.net, currency)}
                icon={PiggyBank}
                tone="violet"
                footnote={stats.savingsRate !== null ? `${stats.savingsRate.toFixed(0)}% savings rate` : 'Add income to see your rate'}
              />
            </div>
          </div>

          <Panel title="Quick actions" subtitle="Record something in one tap">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <QuickAction to="/transactions?new=1&type=expense" icon={ArrowUpRight} label="Add expense" tone="danger" />
              <QuickAction to="/transactions?new=1&type=income" icon={ArrowDownLeft} label="Add income" tone="success" />
              <QuickAction to="/budgets" icon={PiggyBank} label="Set budget" tone="accent" />
              <QuickAction to="/goals" icon={Target} label="New goal" tone="violet" />
            </div>
          </Panel>
        </div>
      </div>

      {!hasTransactions && (
        <Panel>
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent">
                <Lightbulb className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-semibold">Welcome to MoneyMate</h3>
                <p className="mt-0.5 text-sm text-fg-muted">
                  Add your first transaction to unlock charts, budget tracking and insights. Everything stays on this device.
                </p>
              </div>
            </div>
            <Link to="/transactions?new=1" className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl action-gradient px-4 text-sm font-medium text-accent-fg shadow-glow">
              <Plus className="h-4 w-4" /> Add first transaction
            </Link>
          </div>
        </Panel>
      )}

      <DetectionBanner />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AccountsSummary />
        <UpcomingBills />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-7" title="Cash flow" subtitle="Income and expenses, last six months">
          {cashFlow.some((m) => m.income || m.expense) ? (
            <GroupedBarChart
              data={cashFlow}
              series={[
                { key: 'income', name: 'Income', color: chart.positive },
                { key: 'expense', name: 'Expenses', color: chart.negative },
              ]}
              currency={currency}
            />
          ) : (
            <EmptyState icon={BarChart3} title="No cash flow yet" description="Once you record income or expenses, this chart compares them month by month." compact />
          )}
        </Panel>

        <Panel className="lg:col-span-5" title="Spending breakdown" subtitle="By category, this month">
          {categorySlices.length ? (
            <div className="grid items-center gap-4 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
              <DonutChart data={categorySlices} currency={currency} height={200} centerLabel="Spent" centerValue={formatMoney(monthExpenseTotal, currency, { compact: true })} />
              <ul className="space-y-2.5">
                {categorySlices.slice(0, 6).map((s) => (
                  <li key={s.name} className="flex items-center gap-2.5 text-sm">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-fg-muted">{s.name}</span>
                    <span className="font-medium tabular-nums">{formatMoney(s.value, currency, { compact: true })}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <EmptyState icon={BarChart3} title="No spending this month" description="Expenses you record this month are broken down by category here." compact />
          )}
        </Panel>

        <Panel className="lg:col-span-7" title="30-day spending" subtitle="Daily expenses">
          {trend.some((d) => d.value > 0) ? (
            <TrendAreaChart data={trend} currency={currency} height={230} />
          ) : (
            <EmptyState icon={TrendingDown} title="No spending in the last 30 days" description="Daily spending appears here as soon as you add an expense." compact />
          )}
        </Panel>

        <Panel className="lg:col-span-5" title="Budget overview" subtitle="Category limits, this month" action={<Link to="/budgets" className="text-sm font-medium text-accent hover:underline">Manage</Link>}>
          {budgetRows.length ? (
            <ul className="space-y-4">
              {budgetRows.map((row) => {
                const tone = budgetTone(row.percent, warning, critical);
                return (
                  <li key={row.category.id}>
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <CategoryTile category={row.category} size="sm" />
                        <span className="truncate font-medium">{row.category.name}</span>
                      </span>
                      <span className={cn('shrink-0 text-xs font-medium tabular-nums', tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-fg-muted')}>
                        {Math.round(row.percent)}%
                      </span>
                    </div>
                    <ProgressBar percent={row.percent} tone={tone} />
                    <p className="mt-1.5 text-xs text-fg-muted tabular-nums">
                      {formatMoney(row.spent, currency)} of {formatMoney(row.budget, currency)}
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : monthlyBudget ? (
            <div className="space-y-3">
              <div className="flex items-end justify-between">
                <p className="text-sm text-fg-muted">Monthly budget</p>
                <p className="text-sm font-medium tabular-nums">{Math.round(monthlyPercent)}% used</p>
              </div>
              <ProgressBar percent={monthlyPercent} tone={budgetTone(monthlyPercent, warning, critical)} />
              <p className="text-xs text-fg-muted tabular-nums">
                {formatMoney(stats.cur.expense, currency)} of {formatMoney(monthlyBudget, currency)}
              </p>
            </div>
          ) : (
            <EmptyState
              icon={PiggyBank}
              title="No budgets set"
              description="Set a monthly or category budget to see how much of it you have used."
              action={
                <Link to="/budgets" className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
                  Set up budgets <ArrowRight className="h-4 w-4" />
                </Link>
              }
              compact
            />
          )}
        </Panel>

        <Panel
          className="lg:col-span-7"
          title="Recent transactions"
          action={
            <Link to="/transactions" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          }
          padded={false}
          bodyClassName="px-2 pb-2 sm:px-3"
        >
          {recent.length ? (
            <ul className="divide-y divide-line/70">
              {recent.map((t) => {
                const cat = resolveCategory(categories, t.categoryId);
                return (
                  <li key={t.id}>
                    <Link to="/transactions" className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-line/40">
                      <CategoryTile category={cat} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{t.description || cat.name}</p>
                        <p className="truncate text-xs text-fg-muted">
                          {cat.name} · {t.paymentMethod} · {formatShortDate(t.date)}, {toDisplayTime(t.time)}
                        </p>
                      </div>
                      <p className={cn('shrink-0 text-sm font-semibold tabular-nums', presentTransaction(t).tone === 'good' ? 'text-success' : presentTransaction(t).tone === 'muted' ? 'text-fg-muted' : 'text-fg')}>
                        {presentTransaction(t).sign}
                        {formatMoney(t.amount, currency)}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={Receipt} title="No transactions yet" description="Your latest activity will show here." compact />
          )}
        </Panel>

        <Panel
          className="lg:col-span-5"
          title="Savings progress"
          subtitle={goals.length ? `${formatMoney(goalTotals.saved, currency, { compact: true })} saved of ${formatMoney(goalTotals.target, currency, { compact: true })}` : 'Your goals will appear here'}
          action={
            <Link to="/goals" className="text-sm font-medium text-accent hover:underline">
              All goals
            </Link>
          }
        >
          {topGoals.length ? (
            <ul className="space-y-4">
              {topGoals.map(({ g, percent }) => {
                const tone: ProgressTone = percent >= 100 ? 'success' : 'accent';
                return (
                  <li key={g.id} className="flex items-center gap-4">
                    <div className="relative shrink-0">
                      <ProgressRing percent={percent} size={56} stroke={6} tone={tone} />
                      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular-nums">{Math.min(100, Math.round(percent))}%</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{g.name}</p>
                      <p className="truncate text-xs text-fg-muted">{goalMilestone(percent)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={Target} title="No savings goals" description="Set a target to start tracking your progress." compact action={<Link to="/goals" className="text-sm font-medium text-accent hover:underline">Create a goal</Link>} />
          )}
        </Panel>

        <Panel className="lg:col-span-12" title="Financial insights" subtitle="Calculated from your own data">
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <InsightRow
              icon={TrendingDown}
              label="Highest spending category"
              value={topCategory && monthExpenseTotal > 0 ? topCategory.name : '—'}
              detail={
                topCategory && monthExpenseTotal > 0
                  ? `${formatMoney(topCategory.value, currency)} · ${Math.round((topCategory.value / monthExpenseTotal) * 100)}% of this month's spending`
                  : 'No expenses recorded this month'
              }
            />
            <InsightRow
              icon={BarChart3}
              label="Expense trend"
              value={expenseChange === null ? '—' : formatSignedPercent(expenseChange)}
              detail={
                expenseChange === null
                  ? stats.prev.expense === 0 && stats.cur.expense > 0
                    ? 'No spending last month to compare with'
                    : 'Not enough data to compare yet'
                  : `${formatMoney(stats.cur.expense, currency)} this month vs ${formatMoney(stats.prev.expense, currency)} last month`
              }
              tone={expenseChange !== null && expenseChange > 0 ? 'danger' : expenseChange !== null ? 'success' : undefined}
            />
            <InsightRow
              icon={Wallet}
              label="Remaining budget"
              value={monthlyBudget ? formatMoney(remainingMonthly, currency) : 'Not set'}
              detail={
                monthlyBudget ? (
                  <>
                    <ProgressBar className="mt-2" percent={monthlyPercent} tone={budgetTone(monthlyPercent, warning, critical)} />
                    <span className="mt-1.5 block">{remainingMonthly < 0 ? 'Over budget this month' : `${Math.round(100 - monthlyPercent)}% of your monthly budget left`}</span>
                  </>
                ) : (
                  <Link to="/budgets" className="text-accent hover:underline">Set a monthly budget</Link>
                )
              }
              tone={monthlyBudget && remainingMonthly < 0 ? 'danger' : undefined}
            />
            <InsightRow
              icon={Target}
              label="Savings progress"
              value={goals.length ? `${Math.round(goalPercent)}%` : '—'}
              detail={
                goals.length ? (
                  <>
                    <ProgressBar className="mt-2" percent={goalPercent} tone="accent" />
                    <span className="mt-1.5 block">
                      {formatMoney(goalTotals.saved, currency)} of {formatMoney(goalTotals.target, currency)} across {goals.length} {goals.length === 1 ? 'goal' : 'goals'}
                    </span>
                  </>
                ) : (
                  <Link to="/goals" className="text-accent hover:underline">Create a savings goal</Link>
                )
              }
            />
            <InsightRow
              icon={Receipt}
              label="Today's spending"
              value={formatMoney(stats.today.expense, currency)}
              detail={
                dailyBudget
                  ? `${Math.round((stats.today.expense / dailyBudget) * 100)}% of your ${formatMoney(dailyBudget, currency)} daily budget`
                  : `${stats.today.count} ${stats.today.count === 1 ? 'expense' : 'expenses'} today`
              }
              tone={dailyBudget && stats.today.expense > dailyBudget ? 'danger' : undefined}
            />
            <InsightRow
              icon={PiggyBank}
              label="Income trend"
              value={incomeChange === null ? '—' : formatSignedPercent(incomeChange)}
              detail={incomeChange === null ? 'Needs income in both this and last month' : `${formatMoney(stats.cur.income, currency)} this month vs ${formatMoney(stats.prev.income, currency)} last month`}
              tone={incomeChange !== null && incomeChange < 0 ? 'danger' : incomeChange !== null ? 'success' : undefined}
            />
          </ul>
        </Panel>
      </div>
    </div>
  );
}

function CompareBar({ label, value, max, currency, strong }: { label: string; value: number; max: number; currency: string; strong?: boolean }) {
  const width = Math.max(4, (value / max) * 100);
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className={cn('w-9 shrink-0 text-xs', strong ? 'font-semibold text-white' : 'text-white/70')}>{label}</span>
      <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/15">
        <div className={cn('h-full rounded-full transition-[width] duration-700', strong ? 'bg-white' : 'bg-white/50')} style={{ width: `${width}%` }} />
      </div>
      <span className={cn('shrink-0 text-xs tabular-nums', strong ? 'font-semibold text-white' : 'text-white/75')}>{formatMoney(value, currency, { compact: true })}</span>
    </div>
  );
}

function QuickAction({ to, icon: Icon, label, tone }: { to: string; icon: LucideIcon; label: string; tone: 'accent' | 'success' | 'danger' | 'violet' }) {
  const toneClass = {
    accent: 'bg-accent/10 text-accent',
    success: 'bg-success/10 text-success',
    danger: 'bg-danger/10 text-danger',
    violet: 'bg-gold/15 text-gold-text',
  }[tone];
  return (
    <Link
      to={to}
      className="group flex flex-col items-start gap-3 rounded-xl border border-line bg-surface-2/60 p-3.5 transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface-2 focus-visible:outline-accent"
    >
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition group-hover:scale-105', toneClass)}>
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className="text-sm font-medium">{label}</span>
    </Link>
  );
}

function InsightRow({ icon: Icon, label, value, detail, tone }: { icon: LucideIcon; label: string; value: string; detail: ReactNode; tone?: 'danger' | 'success' }) {
  return (
    <li className="flex gap-3 rounded-xl border border-line/70 bg-surface-2/50 p-3.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">{label}</p>
          <p className={cn('shrink-0 text-sm font-semibold tabular-nums', tone === 'danger' && 'text-danger', tone === 'success' && 'text-success')}>{value}</p>
        </div>
        <div className="mt-1 text-xs text-fg-muted">{detail}</div>
      </div>
    </li>
  );
}
