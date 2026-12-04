import { describe, expect, it } from 'vitest';
import type { Account, Transaction } from '../types';
import {
  buildCandidate, candidateFingerprint, findDuplicate, reconcile, toTransactionDraft, candidateToTransactionType,
  type TransactionCandidate,
} from '../native/candidates';
import { computeTrackedBalance } from '../utils/ledger';

const NOW = '2026-12-05T13:12:00.000Z';
const account = (id: string, start: number): Account => ({ id, name: id, type: 'bank', startingBalance: start, color: '#000', createdAt: '' });
const parsed = {
  type: 'expense' as const, amount: 450, merchant: 'Swiggy', date: '2026-12-05', time: '13:10',
  reference: 'REF1', confidence: 0.75, hasExplicitDate: true,
};
const meta = { id: 'c1', sourcePackage: 'com.phonepe.app', sourceLabel: 'PhonePe', verified: false, detectedAt: NOW };

const tx = (over: Partial<Transaction>): Transaction => ({
  id: 't1', amount: 450, type: 'expense', categoryId: 'food', date: '2026-12-05', time: '13:10',
  description: 'Swiggy', paymentMethod: 'UPI', createdAt: NOW, updatedAt: NOW, tags: [], notes: '', ...over,
} as Transaction);

describe('candidate creation', () => {
  it('starts pending and is excluded from the reconciled balance', () => {
    const c = buildCandidate(parsed, meta, NOW);
    expect(c.status).toBe('pending');
    const r = reconcile([], [c], [account('bank', 1000)]);
    expect(r.approvedEffect).toBe(0);
    expect(r.pendingAmount).toBe(450);
  });

  it('gives the same fingerprint to a re-posted notification', () => {
    const a = buildCandidate(parsed, meta, NOW);
    const b = buildCandidate({ ...parsed, time: '13:11' }, { ...meta, id: 'c2' }, NOW);
    expect(a.fingerprint).toBe(b.fingerprint);
  });

  it('fingerprints differ when the amount or merchant differs', () => {
    expect(candidateFingerprint({ ...parsed, merchant: 'Swiggy' })).not.toBe(candidateFingerprint({ ...parsed, merchant: 'Zomato' }));
    expect(candidateFingerprint({ ...parsed, amount: 451 })).not.toBe(candidateFingerprint({ ...parsed, amount: 450 }));
  });
});

describe('deduplication', () => {
  const base = buildCandidate(parsed, meta, NOW);

  it('finds a matching existing transaction by reference', () => {
    const existing = [tx({ reference: 'REF1' })];
    expect(findDuplicate(base, existing, [])).toEqual({ kind: 'transaction', id: 't1' });
  });

  it('finds a matching manual transaction with the same amount, date and merchant', () => {
    const existing = [tx({ reference: undefined })];
    expect(findDuplicate(base, existing, [])?.kind).toBe('transaction');
  });

  it('does not match a transaction on a different day or amount', () => {
    expect(findDuplicate(base, [tx({ date: '2026-12-04' })], [])).toBeNull();
    expect(findDuplicate(base, [tx({ amount: 500 })], [])).toBeNull();
  });

  it('does not offer a payment again after it was rejected', () => {
    const rejected: TransactionCandidate = { ...base, status: 'rejected', id: 'old' };
    expect(findDuplicate(buildCandidate(parsed, { ...meta, id: 'new' }, NOW), [], [rejected])).toEqual({ kind: 'rejected', id: 'old' });
  });

  it('does not store a second pending copy of the same payment', () => {
    const pending: TransactionCandidate = { ...base, id: 'p1' };
    expect(findDuplicate(buildCandidate(parsed, { ...meta, id: 'p2' }, NOW), [], [pending])).toEqual({ kind: 'candidate', id: 'p1' });
  });

  it('returns null for a genuinely new payment', () => {
    expect(findDuplicate(base, [tx({ amount: 9, reference: 'OTHER' })], [])).toBeNull();
  });
});

describe('approval and reconciliation', () => {
  const accounts = [account('bank', 5000)];

  it('approving a candidate changes the balance exactly once', () => {
    const candidate = buildCandidate(parsed, meta, NOW);
    const draft = toTransactionDraft({
      type: 'expense', amount: candidate.amount, categoryId: 'food', accountId: 'bank',
      description: candidate.merchant, date: candidate.date, time: candidate.time, reference: candidate.reference,
    });
    const approved: Transaction = { ...draft, id: 'new', createdAt: NOW, updatedAt: NOW } as Transaction;
    expect(computeTrackedBalance([approved], accounts).byAccount.bank).toBe(4550);
    expect(computeTrackedBalance([approved], accounts).total).toBe(4550);
  });

  it('rejecting a candidate leaves every balance unchanged', () => {
    const candidate = { ...buildCandidate(parsed, meta, NOW), status: 'rejected' as const };
    const r = reconcile([], [candidate], accounts);
    expect(r.approvedEffect).toBe(0);
    expect(computeTrackedBalance([], accounts).total).toBe(5000);
  });

  it('reconciliation separates approved effect from pending amount', () => {
    const pending = buildCandidate({ ...parsed, amount: 120, reference: 'P9' }, { ...meta, id: 'p' }, NOW);
    const approvedDraft = toTransactionDraft({
      type: 'income', amount: 1000, categoryId: 'salary', accountId: 'bank', description: 'Client', date: '2026-12-05', time: '10:00',
    });
    const txs = [{ ...approvedDraft, id: 'a', createdAt: NOW, updatedAt: NOW } as Transaction];
    const r = reconcile(txs, [pending], accounts);
    expect(r.approvedEffect).toBe(1000);
    expect(r.approvedCount).toBe(1);
    expect(r.pendingAmount).toBe(120);
    expect(r.pendingCount).toBe(1);
    expect(r.byAccount.bank).toBe(1000);
  });

  it('reconciliation of a refund is a positive effect', () => {
    const draft = toTransactionDraft({ type: 'expense', kind: 'refund', amount: 200, categoryId: 'shopping', accountId: 'bank', description: 'Store', date: '2026-12-05', time: '11:00' });
    const r = reconcile([{ ...draft, id: 'r', createdAt: NOW, updatedAt: NOW } as Transaction], [], accounts);
    expect(r.approvedEffect).toBe(200);
  });

  it('maps candidate types onto stored transaction types', () => {
    expect(candidateToTransactionType('refund')).toEqual({ type: 'expense', kind: 'refund' });
    expect(candidateToTransactionType('income')).toEqual({ type: 'income' });
    expect(candidateToTransactionType('expense')).toEqual({ type: 'expense' });
  });
});
