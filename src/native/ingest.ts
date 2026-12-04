import type { Transaction } from '../types';
import type { NativeDetection } from './bridge';
import { buildCandidate, candidateFingerprint, findDuplicate, type TransactionCandidate } from './candidates';

export interface IngestResult {
  toStore: TransactionCandidate[];
  duplicates: number;
  rejectedBefore: number;
}

/**
 * Turns detections from the native listener into candidates to store.
 * Each record is checked against stored candidates (including earlier records in this same batch) and against
 * existing transactions. Duplicates and previously rejected payments are dropped here, so they never reach review.
 */
export function ingestDetections(
  records: NativeDetection[],
  existing: { transactions: Transaction[]; candidates: TransactionCandidate[] },
  now: string,
): IngestResult {
  const toStore: TransactionCandidate[] = [];
  const known = [...existing.candidates];
  let duplicates = 0;
  let rejectedBefore = 0;

  for (const r of records) {
    const candidate = buildCandidate(
      { type: r.type, amount: r.amount, merchant: r.merchant, date: r.date, time: r.time, reference: r.reference,
        accountHint: r.accountHint, confidence: r.confidence, hasExplicitDate: true },
      { id: r.id, sourcePackage: r.packageName, sourceLabel: r.sourceLabel, verified: r.verified, detectedAt: r.detectedAt },
      now,
    );
    const match = findDuplicate(candidate, existing.transactions, known);
    if (match) {
      if (match.kind === 'rejected') rejectedBefore += 1;
      else duplicates += 1;
      continue;
    }
    toStore.push(candidate);
    known.push(candidate);
  }
  return { toStore, duplicates, rejectedBefore };
}

export { candidateFingerprint };
