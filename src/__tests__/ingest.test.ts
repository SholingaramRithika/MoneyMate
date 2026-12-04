import { describe, expect, it } from 'vitest';
import { ingestDetections } from '../native/ingest';
import type { NativeDetection } from '../native/bridge';
import type { Transaction } from '../types';
import type { TransactionCandidate } from '../native/candidates';

const det = (over: Partial<NativeDetection> = {}): NativeDetection => ({
  id: 'd1', packageName: 'com.phonepe.app', sourceLabel: 'PhonePe', verified: false, type: 'expense',
  amount: 450, merchant: 'Swiggy', date: '2026-12-05', time: '13:10', reference: 'R1', confidence: 0.75,
  detectedAt: '2026-12-05T13:10:05Z', ...over,
});
const NOW = '2026-12-05T13:11:00Z';
const tx = (over: Partial<Transaction>): Transaction => ({
  id: 't', amount: 450, type: 'expense', categoryId: 'food', date: '2026-12-05', time: '13:10', description: 'Swiggy',
  paymentMethod: 'UPI', createdAt: NOW, updatedAt: NOW, tags: [], notes: '', ...over,
} as Transaction);

describe('ingestDetections', () => {
  it('stores a new detection as a pending candidate', () => {
    const r = ingestDetections([det()], { transactions: [], candidates: [] }, NOW);
    expect(r.toStore).toHaveLength(1);
    expect(r.toStore[0].status).toBe('pending');
    expect(r.duplicates).toBe(0);
  });

  it('collapses the same payment posted twice in one batch', () => {
    const r = ingestDetections([det({ id: 'a' }), det({ id: 'b', time: '13:11' })], { transactions: [], candidates: [] }, NOW);
    expect(r.toStore).toHaveLength(1);
    expect(r.duplicates).toBe(1);
  });

  it('drops a detection that matches an existing transaction', () => {
    const r = ingestDetections([det()], { transactions: [tx({ reference: 'R1' })], candidates: [] }, NOW);
    expect(r.toStore).toHaveLength(0);
    expect(r.duplicates).toBe(1);
  });

  it('drops a detection the user has already rejected', () => {
    const first = ingestDetections([det()], { transactions: [], candidates: [] }, NOW).toStore[0];
    const rejected: TransactionCandidate = { ...first, status: 'rejected' };
    const r = ingestDetections([det({ id: 'again' })], { transactions: [], candidates: [rejected] }, NOW);
    expect(r.toStore).toHaveLength(0);
    expect(r.rejectedBefore).toBe(1);
  });

  it('does not duplicate a pending candidate already in the queue', () => {
    const first = ingestDetections([det()], { transactions: [], candidates: [] }, NOW).toStore[0];
    const r = ingestDetections([det({ id: 'later' })], { transactions: [], candidates: [first] }, NOW);
    expect(r.toStore).toHaveLength(0);
  });

  it('keeps genuinely different payments', () => {
    const r = ingestDetections([det({ id: 'x', amount: 99, reference: 'Z9' }), det({ id: 'y', amount: 450, reference: 'R1' })], { transactions: [], candidates: [] }, NOW);
    expect(r.toStore).toHaveLength(2);
  });
});
