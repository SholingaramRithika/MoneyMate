import type { Account } from '../types';
import type { RecurringFrequency, RecurringRule, Transaction, TransactionType } from '../types';

/*
 * The ledger rules. Every balance, budget and total in the app is derived from these functions,
 * so the rules live in exactly one place and are covered by tests.
 *
 *   balance effect   income +amount | expense -amount | refund +amount | transfer 0 (moved between accounts)
 *   spending effect  expense +amount | refund -amount | everything else 0
 *   income effect    income +amount | everything else 0
 */

export const TRANSFER_CATEGORY_ID = 'transfer';

export type LedgerLike = Pick<Transaction, 'type' | 'amount' | 'kind'>;

export const isRefund = (t: LedgerLike) => t.type === 'expense' && t.kind === 'refund';
export const isTransfer = (t: LedgerLike) => t.type === 'transfer';

/** Net effect of one transaction on the total balance. */
export function balanceEffect(t: LedgerLike): number {
  if (t.type === 'income') return t.amount;
  if (t.type === 'transfer') return 0;
  return isRefund(t) ? t.amount : -t.amount;
}

/** Net effect on spending totals. Refunds reduce spending. */
export function spendingEffect(t: LedgerLike): number {
  if (t.type !== 'expense') return 0;
  return isRefund(t) ? -t.amount : t.amount;
}

/** Net effect on income totals. */
export function incomeEffect(t: LedgerLike): number {
  return t.type === 'income' ? t.amount : 0;
}

export interface TrackedBalance {
  total: number;
  byAccount: Record<string, number>;
  /** Transactions not linked to any account. They count toward the total but not toward any account. */
  unassigned: number;
}

/**
 * Tracked balance = starting balances + all income + refunds - all expenses. Transfers net to zero overall
 * and move money between accounts. A saved transfer with no destination is treated as moving money out.
 *
 * Accounts with no transactions show their starting balance. Without any accounts, pass the opening balance
 * from settings as a single synthetic starting point.
 */
export function computeTrackedBalance(
  transactions: Transaction[],
  accounts: Account[],
  openingBalance = 0,
): TrackedBalance {
  const byAccount: Record<string, number> = {};
  for (const a of accounts) byAccount[a.id] = a.startingBalance;
  let unassigned = 0;

  for (const t of transactions) {
    const effect = balanceEffect(t);
    if (t.type === 'transfer') {
      if (t.accountId && t.accountId in byAccount) byAccount[t.accountId] -= t.amount;
      if (t.toAccountId && t.toAccountId in byAccount) byAccount[t.toAccountId] += t.amount;
      continue;
    }
    if (t.accountId && t.accountId in byAccount) byAccount[t.accountId] += effect;
    else unassigned += effect;
  }

  const startingTotal = accounts.length > 0
    ? accounts.reduce((s, a) => s + a.startingBalance, 0)
    : openingBalance;
  const total = round2(startingTotal + transactions.reduce((s, t) => s + balanceEffect(t), 0));
  for (const id of Object.keys(byAccount)) byAccount[id] = round2(byAccount[id]);
  return { total, byAccount, unassigned: round2(unassigned) };
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/* ------------------------------------------------------------------ */
/* Duplicate detection                                                 */
/* ------------------------------------------------------------------ */

export interface DuplicateCandidate {
  amount: number;
  type: TransactionType;
  date: string;
  time?: string;
  description?: string;
  reference?: string;
}

const normaliseText = (s?: string) => (s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Two records are duplicates when they share a reference, or when type, amount, date and
 * merchant/description all match. Matching references are the strongest signal.
 */
export function isDuplicate(candidate: DuplicateCandidate, existing: DuplicateCandidate): boolean {
  // Two different bank or UPI references are two different payments, even if everything else matches.
  if (candidate.reference && existing.reference) return candidate.reference === existing.reference;
  if (candidate.type !== existing.type) return false;
  if (round2(candidate.amount) !== round2(existing.amount)) return false;
  if (candidate.date !== existing.date) return false;
  const a = normaliseText(candidate.description);
  const b = normaliseText(existing.description);
  if (a && b && a === b) return true;
  // Same amount and day with no usable description on either side is too weak to call a duplicate.
  return false;
}

/* ------------------------------------------------------------------ */
/* Recurring rules                                                     */
/* ------------------------------------------------------------------ */

/** Next occurrence after `date` (YYYY-MM-DD). Monthly steps keep the day where the month allows. */
export function nextOccurrence(date: string, frequency: RecurringFrequency, anchorDay?: number): string {
  const [y, m, d] = date.split('-').map(Number);
  if (frequency === 'weekly') {
    return utcDate(new Date(Date.UTC(y, m - 1, d + 7)));
  }
  if (frequency === 'yearly') {
    return utcDate(new Date(Date.UTC(y + 1, m - 1, Math.min(d, daysIn(y + 1, m)))));
  }
  const targetDay = anchorDay ?? d;
  const nextMonth = m === 12 ? 1 : m + 1;
  const nextYear = m === 12 ? y + 1 : y;
  return `${nextYear}-${pad(nextMonth)}-${pad(Math.min(targetDay, daysIn(nextYear, nextMonth)))}`;
}

/** All occurrences due on or before `today` that have not been recorded yet. */
export function dueOccurrences(rule: RecurringRule, today: string): string[] {
  if (!rule.active) return [];
  const out: string[] = [];
  let cursor = rule.nextDate;
  const anchor = Number(rule.nextDate.slice(8, 10));
  let guard = 0;
  while (cursor <= today && guard < 600) {
    if (rule.endDate && cursor > rule.endDate) break;
    out.push(cursor);
    cursor = nextOccurrence(cursor, rule.frequency, rule.frequency === 'monthly' ? anchor : undefined);
    guard += 1;
  }
  return out;
}

export function daysIn(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

const pad = (n: number) => String(n).padStart(2, '0');
const utcDate = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/* ------------------------------------------------------------------ */
/* Category suggestion                                                 */
/* ------------------------------------------------------------------ */

const KEYWORDS: { match: RegExp; categoryName: string }[] = [
  { match: /swiggy|zomato|restaurant|cafe|coffee|food|pizza|burger|dominos|starbucks/i, categoryName: 'Food & Dining' },
  { match: /grocer|bigbasket|blinkit|zepto|dmart|supermarket|vegetable|milk/i, categoryName: 'Food & Dining' },
  { match: /uber|\bola\b|rapido|metro|\bbus\b|train|fuel|petrol|diesel|parking|\bcab\b|\bauto\b/i, categoryName: 'Transport' },
  { match: /amazon|flipkart|myntra|shop|store|mall|clothes|shoe/i, categoryName: 'Shopping' },
  { match: /electric|water bill|gas bill|broadband|internet|wifi|recharge|jio|airtel|vi |bsnl|utility/i, categoryName: 'Bills & Utilities' },
  { match: /netflix|spotify|prime video|hotstar|movie|cinema|pvr|inox|game/i, categoryName: 'Entertainment' },
  { match: /pharmacy|medical|hospital|clinic|doctor|apollo|medplus|gym|health/i, categoryName: 'Health' },
  { match: /rent|landlord|hostel|pg /i, categoryName: 'Housing' },
  { match: /course|tuition|school|college|udemy|coursera|book/i, categoryName: 'Education' },
  { match: /flight|hotel|airbnb|irctc|makemytrip|goibibo|trip/i, categoryName: 'Travel' },
  { match: /salary|payroll/i, categoryName: 'Salary' },
];

/** Suggests a category name from a merchant or description. Returns null when nothing matches. */
export function suggestCategoryName(text: string | undefined, kind: 'income' | 'expense' = 'expense'): string | null {
  if (!text) return null;
  for (const rule of KEYWORDS) {
    if (rule.match.test(text)) {
      if (kind === 'income' && rule.categoryName !== 'Salary') continue;
      if (kind === 'expense' && rule.categoryName === 'Salary') continue;
      return rule.categoryName;
    }
  }
  return null;
}


/* ------------------------------------------------------------------ */
/* Presentation                                                        */
/* ------------------------------------------------------------------ */

export interface TransactionPresentation {
  label: 'Income' | 'Expense' | 'Refund' | 'Transfer';
  sign: '+' | '−' | '⇄';
  /** 'good' = green money in, 'neutral' = normal text, 'muted' = transfers */
  tone: 'good' | 'neutral' | 'muted';
}

export function presentTransaction(t: LedgerLike): TransactionPresentation {
  if (t.type === 'income') return { label: 'Income', sign: '+', tone: 'good' };
  if (t.type === 'transfer') return { label: 'Transfer', sign: '⇄', tone: 'muted' };
  if (isRefund(t)) return { label: 'Refund', sign: '+', tone: 'good' };
  return { label: 'Expense', sign: '−', tone: 'neutral' };
}
