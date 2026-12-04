import { describe, expect, it } from 'vitest';
import type { Account, Transaction } from '../types';
import {
  balanceEffect, spendingEffect, incomeEffect, computeTrackedBalance, isDuplicate, nextOccurrence,
  dueOccurrences, suggestCategoryName, presentTransaction, TRANSFER_CATEGORY_ID,
} from '../utils/ledger';

const base = { createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-01T00:00:00.000Z', time: '10:00', paymentMethod: 'UPI' as const, tags: [], notes: '' } as const;
const tx = (p: Partial<Transaction> & Pick<Transaction, 'id' | 'amount' | 'type'>): Transaction => ({
  categoryId: 'food', date: '2026-03-10', description: 'x', ...base, ...p,
} as Transaction);

const bank: Account = { id: 'bank', name: 'Bank', type: 'bank', startingBalance: 10000, color: '#000', createdAt: '' };
const wallet: Account = { id: 'wallet', name: 'UPI', type: 'wallet', startingBalance: 500, color: '#000', createdAt: '' };

describe('ledger effects', () => {
  it('income adds to balance and income totals', () => {
    const t = tx({ id: '1', amount: 100, type: 'income' });
    expect(balanceEffect(t)).toBe(100);
    expect(incomeEffect(t)).toBe(100);
    expect(spendingEffect(t)).toBe(0);
  });

  it('standard expense subtracts from balance and adds to spending', () => {
    const t = tx({ id: '2', amount: 40, type: 'expense' });
    expect(balanceEffect(t)).toBe(-40);
    expect(spendingEffect(t)).toBe(40);
    expect(incomeEffect(t)).toBe(0);
  });

  it('refund adds to balance and reduces spending, never income', () => {
    const t = tx({ id: '3', amount: 15, type: 'expense', kind: 'refund' });
    expect(balanceEffect(t)).toBe(15);
    expect(spendingEffect(t)).toBe(-15);
    expect(incomeEffect(t)).toBe(0);
  });

  it('transfer changes no total and is never income or spending', () => {
    const t = tx({ id: '4', amount: 300, type: 'transfer', categoryId: TRANSFER_CATEGORY_ID, accountId: 'bank', toAccountId: 'wallet' });
    expect(balanceEffect(t)).toBe(0);
    expect(spendingEffect(t)).toBe(0);
    expect(incomeEffect(t)).toBe(0);
  });
});

describe('computeTrackedBalance', () => {
  it('uses starting balances plus income minus expenses', () => {
    const list = [
      tx({ id: 'a', amount: 2000, type: 'income', accountId: 'bank' }),
      tx({ id: 'b', amount: 500, type: 'expense', accountId: 'bank' }),
    ];
    const b = computeTrackedBalance(list, [bank, wallet]);
    expect(b.byAccount.bank).toBe(11500);
    expect(b.byAccount.wallet).toBe(500);
    expect(b.total).toBe(12000);
  });

  it('moves money between accounts without changing the total', () => {
    const list = [tx({ id: 't', amount: 1000, type: 'transfer', categoryId: TRANSFER_CATEGORY_ID, accountId: 'bank', toAccountId: 'wallet' })];
    const b = computeTrackedBalance(list, [bank, wallet]);
    expect(b.byAccount.bank).toBe(9000);
    expect(b.byAccount.wallet).toBe(1500);
    expect(b.total).toBe(10500);
  });

  it('refunds increase the balance of the account they return to', () => {
    const list = [tx({ id: 'r', amount: 250, type: 'expense', kind: 'refund', accountId: 'wallet' })];
    const b = computeTrackedBalance(list, [bank, wallet]);
    expect(b.byAccount.wallet).toBe(750);
    expect(b.total).toBe(10750);
  });

  it('counts unlinked transactions in the total and in unassigned, not in any account', () => {
    const list = [tx({ id: 'u', amount: 75, type: 'expense' })];
    const b = computeTrackedBalance(list, [bank]);
    expect(b.unassigned).toBe(-75);
    expect(b.total).toBe(9925);
  });

  it('falls back to the opening balance when there are no accounts', () => {
    expect(computeTrackedBalance([], [], 1234).total).toBe(1234);
  });

  it('keeps cents exact', () => {
    const list = [tx({ id: 'c1', amount: 0.1, type: 'income' }), tx({ id: 'c2', amount: 0.2, type: 'income' })];
    expect(computeTrackedBalance(list, []).total).toBe(0.3);
  });
});

describe('duplicate detection', () => {
  const a = { amount: 450, type: 'expense' as const, date: '2026-03-05', description: 'Lunch with team', reference: undefined };
  it('matches on the same reference regardless of other fields', () => {
    expect(isDuplicate({ ...a, reference: 'UPI123', description: 'x' }, { ...a, reference: 'UPI123', description: 'other', date: '2020-01-01' })).toBe(true);
  });
  it('matches on type, amount, date and normalised description', () => {
    expect(isDuplicate(a, { ...a, description: 'lunch  with team!' })).toBe(true);
  });
  it('does not match when the amount, type or date differs', () => {
    expect(isDuplicate(a, { ...a, amount: 451 })).toBe(false);
    expect(isDuplicate(a, { ...a, type: 'income' })).toBe(false);
    expect(isDuplicate(a, { ...a, date: '2026-03-06' })).toBe(false);
  });
  it('does not match two different references even with the same details', () => {
    expect(isDuplicate({ ...a, reference: 'A1' }, { ...a, reference: 'B2' })).toBe(false);
  });
});

describe('recurring schedules', () => {
  it('monthly steps keep the anchor day and clamp to month length', () => {
    expect(nextOccurrence('2026-01-31', 'monthly', 31)).toBe('2026-02-28');
    expect(nextOccurrence('2026-02-28', 'monthly', 31)).toBe('2026-03-31');
  });
  it('weekly and yearly steps', () => {
    expect(nextOccurrence('2026-03-06', 'weekly')).toBe('2026-03-13');
    expect(nextOccurrence('2024-02-29', 'yearly')).toBe('2025-02-28');
  });
  it('lists every due occurrence up to today, respecting the end date', () => {
    const rule = { id: 'r', name: 'Rent', amount: 1, type: 'expense' as const, categoryId: 'x', paymentMethod: 'UPI' as const, frequency: 'monthly' as const, nextDate: '2026-01-05', endDate: '2026-03-05', active: true, createdAt: '' };
    expect(dueOccurrences(rule, '2026-04-30')).toEqual(['2026-01-05', '2026-02-05', '2026-03-05']);
    expect(dueOccurrences({ ...rule, active: false }, '2026-04-30')).toEqual([]);
  });
});

describe('category suggestion and presentation', () => {
  it('suggests from merchant names', () => {
    expect(suggestCategoryName('Swiggy order 2231')).toBe('Food & Dining');
    expect(suggestCategoryName('Uber ride')).toBe('Transport');
    expect(suggestCategoryName('Unknown merchant')).toBeNull();
  });
  it('never suggests Salary for an expense', () => {
    expect(suggestCategoryName('salary advance', 'expense')).toBeNull();
  });
  it('presents each kind with the right label and sign', () => {
    expect(presentTransaction(tx({ id: 'p1', amount: 1, type: 'income' }))).toMatchObject({ label: 'Income', sign: '+' });
    expect(presentTransaction(tx({ id: 'p2', amount: 1, type: 'expense', kind: 'refund' }))).toMatchObject({ label: 'Refund', sign: '+' });
    expect(presentTransaction(tx({ id: 'p3', amount: 1, type: 'transfer' }))).toMatchObject({ label: 'Transfer', tone: 'muted' });
  });
});
