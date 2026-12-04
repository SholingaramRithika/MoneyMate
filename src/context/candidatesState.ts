import { createContext, useContext } from 'react';
import type { TransactionCandidate, Reconciliation } from '../native/candidates';
import type { ReviewEdits } from './CandidatesContext';

export interface CandidatesValue {
  candidates: TransactionCandidate[];
  pending: TransactionCandidate[];
  reconciliation: Reconciliation;
  accessGranted: boolean | null;
  syncNow: () => Promise<{ stored: number; duplicates: number; rejected: number }>;
  refreshAccess: () => Promise<void>;
  /** Adds the payment as a transaction. Changes the balance once. Refuses if it duplicates an existing transaction. */
  approve: (id: string, edits: ReviewEdits) => Promise<void>;
  /** Saves edits to a pending candidate without approving it. */
  saveEdits: (id: string, edits: ReviewEdits) => Promise<void>;
  reject: (id: string) => Promise<void>;
  markDuplicate: (id: string, transactionId?: string) => Promise<void>;
  /** Stores a payment the user pasted from a notification. Uses the same parser as the native listener. */
  addPasted: (candidate: TransactionCandidate) => Promise<'stored' | 'duplicate'>;
}

export const CandidatesContext = createContext<CandidatesValue | undefined>(undefined);

export function useCandidates(): CandidatesValue {
  const ctx = useContext(CandidatesContext);
  if (!ctx) throw new Error('useCandidates must be used inside CandidatesProvider');
  return ctx;
}
