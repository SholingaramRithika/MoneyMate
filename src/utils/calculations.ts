import type { Transaction, Category } from '../types';
import {
  parseISO,
  isSameDay,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  format,
  subDays,
  subWeeks,
  subMonths,
  startOfWeek,
  endOfWeek,
} from 'date-fns';
import { balanceEffect, incomeEffect, spendingEffect, round2 } from './ledger';

/*
 * All totals are built on the ledger rules in ledger.ts:
 *   - income totals count income only
 *   - spending totals count expenses, minus refunds; transfers are never spending
 *   - the balance is driven by balanceEffect (see computeTrackedBalance for per-account balances)
 * Dates are stored as YYYY-MM-DD, so string comparison is safe and avoids timezone shifts.
 */

/** Overall tracked balance from transactions alone (no starting balance). See computeTrackedBalance for accounts. */
export function getCurrentBalance(transactions: Transaction[]): number {
  return round2(transactions.reduce((sum, t) => sum + balanceEffect(t), 0));
}

export function getMonthlyTotals(transactions: Transaction[], month: Date = new Date()) {
  const start = startOfMonth(month);
  const end = endOfMonth(month);
  let income = 0;
  let expense = 0;
  for (const t of transactions) {
    const d = parseISO(t.date);
    if (d < start || d > end) continue;
    income += incomeEffect(t);
    expense += spendingEffect(t);
  }
  return { income: round2(income), expense: round2(expense), net: round2(income - expense) };
}

export function getTodayTotals(transactions: Transaction[]): { expense: number; count: number } {
  const today = new Date();
  let expense = 0;
  let count = 0;
  for (const t of transactions) {
    if (t.type !== 'expense' || !isSameDay(parseISO(t.date), today)) continue;
    expense += spendingEffect(t);
    count += 1;
  }
  return { expense: round2(expense), count };
}

export function getCategorySpending(transactions: Transaction[], categories: Category[]) {
  const result: Record<string, { amount: number; count: number }> = {};
  categories.forEach(c => {
    result[c.id] = { amount: 0, count: 0 };
  });
  transactions.forEach(t => {
    if (t.type === 'expense' && result[t.categoryId]) {
      result[t.categoryId].amount += spendingEffect(t);
      result[t.categoryId].count += 1;
    }
  });
  return result;
}

export function getDailySpendingSeries(transactions: Transaction[], days: number = 30): { date: string; amount: number }[] {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - days + 1);
  const series = eachDayOfInterval({ start, end }).map(d => ({ date: format(d, 'yyyy-MM-dd'), amount: 0 }));
  const map = new Map(series.map(s => [s.date, s]));
  transactions.forEach(t => {
    const entry = map.get(t.date);
    if (entry) entry.amount += spendingEffect(t);
  });
  return series;
}

/* ------------------------------------------------------------------ */
/* Range and bucket helpers                                            */
/* ------------------------------------------------------------------ */

export const toDateKey = (d: Date) => format(d, 'yyyy-MM-dd');

export interface Range {
  start: string;
  end: string;
  label: string;
}

export function monthRange(monthsAgo = 0, now: Date = new Date()): Range {
  const d = subMonths(now, monthsAgo);
  return { start: toDateKey(startOfMonth(d)), end: toDateKey(endOfMonth(d)), label: format(d, 'MMMM yyyy') };
}

/** income, spending (expenses net of refunds) and net savings for a date range. */
export function sumInRange(transactions: Transaction[], range: Pick<Range, 'start' | 'end'>) {
  let income = 0;
  let expense = 0;
  for (const t of transactions) {
    if (t.date < range.start || t.date > range.end) continue;
    income += incomeEffect(t);
    expense += spendingEffect(t);
  }
  income = round2(income);
  expense = round2(expense);
  return { income, expense, net: round2(income - expense) };
}

/** Spending per category for a date range. Refunds reduce a category's total; transfers are excluded. */
export function expenseByCategory(transactions: Transaction[], range: Pick<Range, 'start' | 'end'>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of transactions) {
    if (t.type !== 'expense' || t.date < range.start || t.date > range.end) continue;
    out[t.categoryId] = round2((out[t.categoryId] ?? 0) + spendingEffect(t));
  }
  return out;
}

export type Granularity = 'daily' | 'weekly' | 'monthly';

export interface Bucket {
  key: string;
  label: string;
  start: string;
  end: string;
  income: number;
  expense: number;
}

const DEFAULT_BUCKET_COUNT: Record<Granularity, number> = { daily: 30, weekly: 12, monthly: 12 };

export function buildBuckets(
  transactions: Transaction[],
  granularity: Granularity,
  count: number = DEFAULT_BUCKET_COUNT[granularity],
  now: Date = new Date(),
): Bucket[] {
  const buckets: Bucket[] = [];
  for (let i = count - 1; i >= 0; i--) {
    if (granularity === 'daily') {
      const d = subDays(now, i);
      const k = toDateKey(d);
      buckets.push({ key: k, label: format(d, 'd MMM'), start: k, end: k, income: 0, expense: 0 });
    } else if (granularity === 'weekly') {
      const ws = startOfWeek(subWeeks(now, i), { weekStartsOn: 1 });
      const we = endOfWeek(ws, { weekStartsOn: 1 });
      buckets.push({ key: toDateKey(ws), label: format(ws, 'd MMM'), start: toDateKey(ws), end: toDateKey(we), income: 0, expense: 0 });
    } else {
      const ms = startOfMonth(subMonths(now, i));
      const me = endOfMonth(ms);
      buckets.push({ key: toDateKey(ms), label: format(ms, 'MMM yy'), start: toDateKey(ms), end: toDateKey(me), income: 0, expense: 0 });
    }
  }
  for (const t of transactions) {
    for (const b of buckets) {
      if (t.date >= b.start && t.date <= b.end) {
        b.income += incomeEffect(t);
        b.expense += spendingEffect(t);
        break;
      }
    }
  }
  for (const b of buckets) {
    b.income = round2(b.income);
    b.expense = round2(b.expense);
  }
  return buckets;
}

/** Percent change, or null when there is no previous value to compare against. */
export function pctChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

/** Newest first: date, then time, then creation time. */
export function sortTransactions(list: Transaction[]): Transaction[] {
  return list
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? '') || b.createdAt.localeCompare(a.createdAt));
}
