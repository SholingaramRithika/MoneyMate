import type { Transaction, TransactionType, Account } from '../types';
import { balanceEffect, isDuplicate, round2 } from '../utils/ledger';
import type { ParsedNotification, CandidateType } from './upiParser';

/*
 * Transaction candidates: detected payments waiting for the user's decision.
 *
 * Rules this file enforces:
 *  - A candidate changes no balance. Only an approved candidate becomes a transaction.
 *  - Each candidate has a fingerprint. Re-posted or repeated notifications map to the same fingerprint and are
 *    not stored twice.
 *  - A rejected candidate's fingerprint is remembered, so the same notification is not offered again.
 *  - Candidates are also checked against existing transactions with the same duplicate rules used for CSV import.
 */

export type CandidateStatus = 'pending' | 'approved' | 'rejected' | 'duplicate';

export interface TransactionCandidate {
  id: string;
  fingerprint: string;
  status: CandidateStatus;
  type: CandidateType;
  amount: number;
  merchant: string;
  date: string;
  time: string;
  reference?: string;
  accountHint?: string;
  sourcePackage: string;
  sourceLabel: string;
  verified: boolean;
  confidence: number;
  detectedAt: string; // ISO timestamp when the listener saw it
  createdAt: string;
  updatedAt: string;
  linkedTransactionId?: string;
}

export function normaliseMerchant(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Stable identity of a payment. Built from fields that stay the same when a notification is re-posted. */
export function candidateFingerprint(c: Pick<TransactionCandidate, 'type' | 'amount' | 'date' | 'merchant' | 'reference'>): string {
  return [c.type, round2(c.amount).toFixed(2), c.date, normaliseMerchant(c.merchant), c.reference ?? ''].join('|');
}

/** Maps a candidate type onto the ledger's transaction shape so the existing duplicate rules can be reused. */
export function toLedgerShape(c: Pick<TransactionCandidate, 'type' | 'amount' | 'date' | 'time' | 'merchant' | 'reference'>) {
  const type: TransactionType = c.type === 'income' ? 'income' : 'expense';
  return { type, amount: c.amount, date: c.date, time: c.time, description: c.merchant, reference: c.reference };
}

export interface DuplicateMatch {
  kind: 'transaction' | 'candidate' | 'rejected';
  id: string;
}

/**
 * Looks for an existing record that this candidate duplicates.
 * A previously rejected candidate with the same fingerprint takes priority, so the user's decision is respected.
 */
export function findDuplicate(
  candidate: Pick<TransactionCandidate, 'fingerprint' | 'type' | 'amount' | 'date' | 'time' | 'merchant' | 'reference'>,
  transactions: Transaction[],
  candidates: TransactionCandidate[],
): DuplicateMatch | null {
  const rejected = candidates.find((c) => c.fingerprint === candidate.fingerprint && c.status === 'rejected');
  if (rejected) return { kind: 'rejected', id: rejected.id };

  const pendingOrDone = candidates.find(
    (c) => c.fingerprint === candidate.fingerprint && (c.status === 'pending' || c.status === 'approved' || c.status === 'duplicate'),
  );
  if (pendingOrDone) return { kind: 'candidate', id: pendingOrDone.id };

  const shape = toLedgerShape(candidate);
  const tx = transactions.find((t) => {
    const existing = {
      amount: t.amount,
      type: (t.type === 'transfer' ? 'expense' : t.type) as TransactionType,
      date: t.date,
      time: t.time,
      description: t.description ?? '',
      reference: t.reference,
    };
    return isDuplicate(shape, existing);
  });
  return tx ? { kind: 'transaction', id: tx.id } : null;
}

export function buildCandidate(
  parsed: ParsedNotification,
  meta: { id: string; sourcePackage: string; sourceLabel: string; verified: boolean; detectedAt: string },
  now: string,
): TransactionCandidate {
  const base = {
    type: parsed.type,
    amount: parsed.amount,
    merchant: parsed.merchant || 'Unknown payee',
    date: parsed.date,
    time: parsed.time,
    reference: parsed.reference,
  };
  return {
    id: meta.id,
    fingerprint: candidateFingerprint(base),
    status: 'pending',
    ...base,
    accountHint: parsed.accountHint,
    sourcePackage: meta.sourcePackage,
    sourceLabel: meta.sourceLabel,
    verified: meta.verified,
    confidence: parsed.confidence,
    detectedAt: meta.detectedAt,
    createdAt: now,
    updatedAt: now,
  };
}

export interface ApprovalInput {
  type: TransactionType;
  kind?: 'refund';
  amount: number;
  categoryId: string;
  accountId?: string;
  description: string;
  date: string;
  time: string;
  reference?: string;
}

/** Turns an approved candidate (with the user's edits) into a transaction draft. Pure. */
export function toTransactionDraft(input: ApprovalInput): Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    amount: round2(input.amount),
    type: input.type,
    kind: input.kind,
    categoryId: input.categoryId,
    accountId: input.accountId,
    description: input.description.trim(),
    date: input.date,
    time: input.time,
    paymentMethod: 'UPI',
    reference: input.reference,
    notes: 'Detected from a payment notification',
    tags: [],
    source: 'notification',
  };
}

/** Maps a candidate type to the stored transaction type and kind. */
export function candidateToTransactionType(type: CandidateType): { type: TransactionType; kind?: 'refund' } {
  if (type === 'refund') return { type: 'expense', kind: 'refund' };
  return { type };
}

export interface Reconciliation {
  /** Signed effect on the tracked balance of every notification-sourced transaction. */
  approvedEffect: number;
  approvedCount: number;
  /** Amount waiting for review. This is NOT part of the balance. */
  pendingAmount: number;
  pendingCount: number;
  /** Per-account effect of approved notification transactions, so the account panel can be checked. */
  byAccount: Record<string, number>;
}

/**
 * Reconciliation summary: how much of the tracked balance came from detected payments, and how much is still
 * waiting. Pending candidates are reported separately and never included in approvedEffect.
 */
export function reconcile(transactions: Transaction[], candidates: TransactionCandidate[], accounts: Account[]): Reconciliation {
  let approvedEffect = 0;
  let approvedCount = 0;
  const byAccount: Record<string, number> = Object.fromEntries(accounts.map((a) => [a.id, 0]));
  for (const t of transactions) {
    if (t.source !== 'notification') continue;
    approvedEffect += balanceEffect(t);
    approvedCount += 1;
    if (t.accountId && t.accountId in byAccount) byAccount[t.accountId] += balanceEffect(t);
  }
  const pending = candidates.filter((c) => c.status === 'pending');
  return {
    approvedEffect: round2(approvedEffect),
    approvedCount,
    pendingAmount: round2(pending.reduce((s, c) => s + c.amount, 0)),
    pendingCount: pending.length,
    byAccount: Object.fromEntries(Object.entries(byAccount).map(([k, v]) => [k, round2(v)])),
  };
}
