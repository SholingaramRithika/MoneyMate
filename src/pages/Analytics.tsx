import { useMemo, useState } from 'react';
import { BarChart3, PiggyBank, Receipt, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useChartTheme } from '../components/charts/chartTheme';
import {
  buildBuckets,
  expenseByCategory,
  monthRange,
  pctChange,
  sumInRange,
  type Granularity,
} from '../utils/calculations';
import { cn, formatDate, formatMoney, formatSignedPercent } from '../utils/format';
import { resolveCategory } from '../components/CategoryTile';
import CategoryTile from '../components/CategoryTile';
import StatCard from '../components/ui/StatCard';
import Panel from '../components/ui/Panel';
import EmptyState from '../components/ui/EmptyState';
import SegmentedControl from '../components/ui/SegmentedControl';
import Skeleton from '../components/ui/Skeleton';
import { ProgressBar } from '../components/ui/Progress';
import GroupedBarChart from '../components/charts/GroupedBarChart';
import TrendAreaChart from '../components/charts/TrendAreaChart';
import DonutChart, { type DonutSlice } from '../components/charts/DonutChart';
import { CHART_PALETTE } from '../components/charts/chartTheme';

const UNIT: Record<Granularity, string> = { daily: 'day', weekly: 'week', monthly: 'month' };

export default function Analytics() {
  const { transactions, categories, settings, loading } = useFinance();
  const chart = useChartTheme();
  const [granularity, setGranularity] = useState<Granularity>('daily');
  const currency = settings.currency;

  const buckets = useMemo(() => buildBuckets(transactions, granularity), [transactions, granularity]);

  const range = useMemo(
    () => ({ start: buckets[0]?.start ?? '', end: buckets[buckets.length - 1]?.end ?? '' }),
    [buckets],
  );

  const period = useMemo(() => sumInRange(transactions, range), [transactions, range]);

  const periodTx = useMemo(
    () => transactions.filter((t) => t.date >= range.start && t.date <= range.end),
    [transactions, range],
  );

  // Largest single spend: refunds are money back, so they are not spending.
  const expenseTx = useMemo(() => periodTx.filter((t) => t.type === 'expense' && t.kind !== 'refund'), [periodTx]);
  const largestExpense = useMemo(
    () => expenseTx.reduce<(typeof expenseTx)[number] | null>((best, t) => (!best || t.amount > best.amount ? t : best), null),
    [expenseTx],
  );
  const averageExpense = expenseTx.length ? period.expense / expenseTx.length : 0;

  const peakSpend = useMemo(
    () => buckets.reduce((best, b) => (b.expense > 0 && (!best || b.expense > best.expense) ? b : best), null as (typeof buckets)[number] | null),
    [buckets],
  );
  const bestNet = useMemo(
    () => buckets.reduce((best, b) => (b.income + b.expense > 0 && (!best || b.income - b.expense > best.income - best.expense) ? b : best), null as (typeof buckets)[number] | null),
    [buckets],
  );

  const savingsRate = period.income > 0 ? (period.net / period.income) * 100 : null;
  const avgPerUnit = buckets.length ? period.expense / buckets.length : 0;

  const categoryBreakdown: DonutSlice[] = useMemo(() => {
    const totals = expenseByCategory(transactions, range);
    return Object.entries(totals)
      .filter(([, v]) => v > 0)
      .map(([id, value], i) => {
        const cat = resolveCategory(categories, id);
        return { name: cat.name, value, color: cat.color || CHART_PALETTE[i % CHART_PALETTE.length] };
      })
      .sort((a, b) => b.value - a.value);
  }, [transactions, categories, range]);

  const categoryTotal = categoryBreakdown.reduce((s, c) => s + c.value, 0);

  // Calendar-month comparison, independent of the granularity toggle.
  const comparison = useMemo(() => {
    const thisM = monthRange(0);
    const lastM = monthRange(1);
    const cur = expenseByCategory(transactions, thisM);
    const prev = expenseByCategory(transactions, lastM);
    const ids = new Set([...Object.keys(cur), ...Object.keys(prev)]);
    return [...ids]
      .map((id) => ({
        id,
        label: resolveCategory(categories, id).name,
        current: cur[id] ?? 0,
        previous: prev[id] ?? 0,
      }))
      .sort((a, b) => Math.max(b.current, b.previous) - Math.max(a.current, a.previous))
      .slice(0, 6);
  }, [transactions, categories]);

  const monthTotals = useMemo(() => {
    const thisM = sumInRange(transactions, monthRange(0));
    const lastM = sumInRange(transactions, monthRange(1));
    return { thisM, lastM, change: pctChange(thisM.expense, lastM.expense) };
  }, [transactions]);

  const sixMonths = useMemo(() => {
    const months = buildBuckets(transactions, 'monthly', 6);
    return months.map((m, i) => ({
      ...m,
      net: m.income - m.expense,
      change: i > 0 ? pctChange(m.expense, months[i - 1].expense) : null,
    }));
  }, [transactions]);

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-16 w-72" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const hasData = transactions.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-fg-muted">
            {hasData ? `${periodTx.length} transactions in this period` : 'Nothing to analyse yet'}
          </p>
          <h2 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">Analytics</h2>
        </div>
        <SegmentedControl
          label="Time granularity"
          value={granularity}
          onChange={setGranularity}
          options={[
            { value: 'daily', label: 'Daily' },
            { value: 'weekly', label: 'Weekly' },
            { value: 'monthly', label: 'Monthly' },
          ]}
        />
      </div>

      {!hasData ? (
        <Panel>
          <EmptyState
            icon={BarChart3}
            title="Your analytics will appear here"
            description="Add a few transactions and this page will show trends, category breakdowns and month-over-month comparisons."
          />
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard label="Spent in period" value={formatMoney(period.expense, currency)} icon={TrendingDown} tone="danger" footnote={`${expenseTx.length} expense${expenseTx.length === 1 ? '' : 's'}`} />
            <StatCard label="Income in period" value={formatMoney(period.income, currency)} icon={TrendingUp} tone="success" footnote={`${periodTx.length - expenseTx.length} income ${periodTx.length - expenseTx.length === 1 ? 'entry' : 'entries'}`} />
            <StatCard label={`Average per ${UNIT[granularity]}`} value={formatMoney(avgPerUnit, currency)} icon={Wallet} tone="accent" footnote={`Across ${buckets.length} ${UNIT[granularity]}s`} />
            <StatCard
              label="Savings rate"
              value={savingsRate === null ? '—' : `${savingsRate.toFixed(0)}%`}
              icon={PiggyBank}
              tone="violet"
              footnote={savingsRate === null ? 'Needs income in this period' : `${formatMoney(period.net, currency)} net saved`}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Panel className="lg:col-span-8" title="Spending trend" subtitle={`Expenses per ${UNIT[granularity]}`}>
              {buckets.some((b) => b.expense > 0) ? (
                <TrendAreaChart
                  data={buckets.map((b) => ({ label: b.label, value: b.expense }))}
                  currency={currency}
                  height={280}
                  color={chart.negative}
                  seriesName="Spent"
                />
              ) : (
                <EmptyState icon={TrendingDown} title="No spending in this period" description="Choose a wider granularity or add expenses to see the trend." compact />
              )}
            </Panel>

            <Panel className="lg:col-span-4" title="Financial statistics" subtitle="Within the selected period">
              <dl className="space-y-4 text-sm">
                <StatRow label="Largest expense" value={largestExpense ? formatMoney(largestExpense.amount, currency) : '—'} hint={largestExpense ? `${resolveCategory(categories, largestExpense.categoryId).name} · ${formatDate(largestExpense.date)}` : undefined} />
                <StatRow label="Average expense" value={expenseTx.length ? formatMoney(averageExpense, currency) : '—'} hint={expenseTx.length ? `Over ${expenseTx.length} transaction${expenseTx.length === 1 ? '' : 's'}` : undefined} />
                <StatRow label="Peak spending" value={peakSpend ? formatMoney(peakSpend.expense, currency) : '—'} hint={peakSpend ? `${peakSpend.label}` : undefined} />
                <StatRow
                  label="Best net period"
                  value={bestNet ? formatMoney(bestNet.income - bestNet.expense, currency) : '—'}
                  hint={bestNet ? bestNet.label : undefined}
                  tone={bestNet && bestNet.income - bestNet.expense < 0 ? 'danger' : undefined}
                />
              </dl>
            </Panel>

            <Panel className="lg:col-span-7" title="Income vs expenses" subtitle={`Per ${UNIT[granularity]}`}>
              {buckets.some((b) => b.income || b.expense) ? (
                <GroupedBarChart
                  data={buckets.map((b) => ({ label: b.label, income: b.income, expense: b.expense }))}
                  series={[
                    { key: 'income', name: 'Income', color: chart.positive },
                    { key: 'expense', name: 'Expenses', color: chart.negative },
                  ]}
                  currency={currency}
                  height={300}
                />
              ) : (
                <EmptyState icon={BarChart3} title="Nothing to compare" description="Income and expenses for this period will appear here." compact />
              )}
            </Panel>

            <Panel className="lg:col-span-5" title="Category breakdown" subtitle="Share of expenses in this period">
              {categoryBreakdown.length ? (
                <div className="space-y-5">
                  <DonutChart data={categoryBreakdown} currency={currency} height={190} centerLabel="Total" centerValue={formatMoney(categoryTotal, currency, { compact: true })} />
                  <ul className="space-y-3">
                    {categoryBreakdown.slice(0, 6).map((c) => {
                      const percent = categoryTotal ? (c.value / categoryTotal) * 100 : 0;
                      return (
                        <li key={c.name}>
                          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} aria-hidden />
                              <span className="truncate">{c.name}</span>
                            </span>
                            <span className="shrink-0 tabular-nums text-fg-muted">
                              {formatMoney(c.value, currency)} · {Math.round(percent)}%
                            </span>
                          </div>
                          <ProgressBar percent={percent} />
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : (
                <EmptyState icon={BarChart3} title="No expenses in this period" description="Category shares appear once you record spending." compact />
              )}
            </Panel>

            <Panel
              className="lg:col-span-7"
              title="Monthly comparison"
              subtitle={`${monthRange(0).label} vs ${monthRange(1).label}, by category`}
              action={
                monthTotals.change !== null ? (
                  <span
                    className={cn(
                      'rounded-md px-2 py-1 text-xs font-medium tabular-nums',
                      monthTotals.change > 0 ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success',
                    )}
                  >
                    Spending {formatSignedPercent(monthTotals.change)}
                  </span>
                ) : null
              }
            >
              {comparison.length ? (
                <GroupedBarChart
                  data={comparison.map((c) => ({ label: c.label, current: c.current, previous: c.previous }))}
                  series={[
                    { key: 'current', name: 'This month', color: chart.primary },
                    { key: 'previous', name: 'Last month', color: chart.secondary },
                  ]}
                  currency={currency}
                  height={300}
                />
              ) : (
                <EmptyState icon={BarChart3} title="No spending to compare" description="Spending in the current and previous calendar month appears here." compact />
              )}
            </Panel>

            <Panel className="lg:col-span-5" title="Top categories" subtitle="Expenses, this period">
              {categoryBreakdown.length ? (
                <ol className="space-y-3">
                  {categoryBreakdown.slice(0, 5).map((c, i) => {
                    const cat = categories.find((x) => x.name === c.name);
                    return (
                      <li key={c.name} className="flex items-center gap-3">
                        <span className="w-5 text-xs font-semibold tabular-nums text-fg-muted">{i + 1}</span>
                        <CategoryTile category={cat ?? { icon: 'Tag', color: c.color }} size="sm" />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                        <span className="text-sm font-semibold tabular-nums">{formatMoney(c.value, currency)}</span>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <EmptyState icon={Receipt} title="No categories yet" compact />
              )}
            </Panel>
          <Panel title="Month over month" subtitle="Last six calendar months, with change in spending">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-fg-muted">
                    <th scope="col" className="pb-2.5 font-medium">Month</th>
                    <th scope="col" className="pb-2.5 text-right font-medium">Income</th>
                    <th scope="col" className="pb-2.5 text-right font-medium">Expenses</th>
                    <th scope="col" className="pb-2.5 text-right font-medium">vs previous</th>
                    <th scope="col" className="pb-2.5 text-right font-medium">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {sixMonths.map((m) => (
                    <tr key={m.key} className="border-b border-line/60 last:border-0">
                      <td className="py-3 font-medium">{m.label}</td>
                      <td className="py-3 text-right tabular-nums text-success">{formatMoney(m.income, currency)}</td>
                      <td className="py-3 text-right tabular-nums">{formatMoney(m.expense, currency)}</td>
                      <td className="py-3 text-right">
                        {m.change === null ? (
                          <span className="text-fg-muted">—</span>
                        ) : (
                          <span
                            className={cn(
                              'inline-flex rounded-md px-1.5 py-0.5 text-xs font-medium tabular-nums',
                              m.change > 0 ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success',
                            )}
                          >
                            {formatSignedPercent(m.change)}
                          </span>
                        )}
                      </td>
                      <td className={cn('py-3 text-right font-semibold tabular-nums', m.net < 0 ? 'text-danger' : 'text-fg')}>{formatMoney(m.net, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          </div>
        </>
      )}
    </div>
  );
}

function StatRow({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'danger' }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line/70 pb-3 last:border-0 last:pb-0">
      <div className="min-w-0">
        <dt className="text-fg-muted">{label}</dt>
        {hint && <p className="mt-0.5 truncate text-xs text-fg-muted/80">{hint}</p>}
      </div>
      <dd className={cn('shrink-0 font-semibold tabular-nums', tone === 'danger' && 'text-danger')}>{value}</dd>
    </div>
  );
}
