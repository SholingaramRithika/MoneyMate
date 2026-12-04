import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CandidatesContext, type CandidatesValue } from './candidatesState';
import { candidateService } from '../services/dataService';
import { useFinance } from './FinanceContext';
import { useToast } from './ToastContext';
import { isNativeApp, PennyPilotNative } from '../native/bridge';
import { ingestDetections } from '../native/ingest';
import { findDuplicate, candidateToTransactionType, toTransactionDraft, reconcile, type TransactionCandidate } from '../native/candidates';
import { onAppActiveChange } from '../native/lifecycle';
import { v4 as newId } from 'uuid';

export interface ReviewEdits {
  type: 'expense' | 'income' | 'refund';
  amount: number;
  merchant: string;
  date: string;
  time: string;
  categoryId: string;
  accountId?: string;
}

export function CandidatesProvider({ children }: { children: ReactNode }) {
  const finance = useFinance();
  const { toast } = useToast();
  const [candidates, setCandidates] = useState<TransactionCandidate[]>([]);
  // On the web there is no notification access to check, so the answer is known immediately.
  const [accessGranted, setAccessGranted] = useState<boolean | null>(() => (isNativeApp() ? null : false));
  const loadedRef = useRef(false);

  const reload = useCallback(async () => {
    setCandidates(await candidateService.getAll());
  }, []);

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    void reload();
  }, [reload]);

  const refreshAccess = useCallback(async () => {
    if (!isNativeApp()) return;
    const { granted } = await PennyPilotNative.getNotificationAccess();
    setAccessGranted(granted);
  }, []);

  /** Pulls detections from the native queue, stores the new ones, then acknowledges every record it received. */
  const syncNow = useCallback(async () => {
    if (!isNativeApp()) return { stored: 0, duplicates: 0, rejected: 0 };
    const { records } = await PennyPilotNative.readPendingDetections();
    if (records.length === 0) return { stored: 0, duplicates: 0, rejected: 0 };
    const existing = await candidateService.getAll();
    const result = ingestDetections(records, { transactions: finance.transactions, candidates: existing }, new Date().toISOString());
    await candidateService.addNew(result.toStore);
    // Acknowledge only after storage succeeds, so a crash cannot lose a detection.
    await PennyPilotNative.ackPendingDetections({ ids: records.map((r) => r.id) });
    await reload();
    return { stored: result.toStore.length, duplicates: result.duplicates, rejected: result.rejectedBefore };
  }, [finance.transactions, reload]);

  // Sync when the app opens, when it returns to the foreground, and periodically while it is open.
  useEffect(() => {
    if (!isNativeApp()) return;
    // Work is started from an async function, so every state update happens after an await.
    const onOpen = async () => {
      await refreshAccess();
      await syncNow();
    };
    void onOpen();
    let unsubscribe: (() => void) | undefined;
    void onAppActiveChange((active) => {
      if (active) {
        void refreshAccess();
        void syncNow();
      }
    }).then((u) => (unsubscribe = u));
    const timer = window.setInterval(() => void syncNow(), 30_000);
    return () => {
      window.clearInterval(timer);
      unsubscribe?.();
    };
    // Re-subscribe only when the transaction list changes so duplicate checks use fresh data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshAccess, syncNow]);

  const patch = useCallback(async (id: string, changes: Partial<TransactionCandidate>) => {
    const current = (await candidateService.getAll()).find((c) => c.id === id);
    if (!current) throw new Error('This payment is no longer in the review list.');
    const updated: TransactionCandidate = { ...current, ...changes, updatedAt: new Date().toISOString() };
    await candidateService.put(updated);
    setCandidates((prev) => prev.map((c) => (c.id === id ? updated : c)));
    return updated;
  }, []);

  const saveEdits = useCallback(async (id: string, edits: ReviewEdits) => {
    const current = candidates.find((c) => c.id === id);
    if (!current || current.status !== 'pending') throw new Error('Only pending payments can be edited.');
    const { categoryId: _cat, accountId: _acc, ...fields } = edits;
    await patch(id, { ...fields, merchant: fields.merchant.trim() || 'Unknown payee', amount: Math.round(fields.amount * 100) / 100 });
    toast('Changes saved. Nothing has been added to your balance yet.');
  }, [candidates, patch, toast]);

  const approve = useCallback(async (id: string, edits: ReviewEdits) => {
    const current = candidates.find((c) => c.id === id);
    if (!current || current.status !== 'pending') throw new Error('This payment has already been handled.');
    const merged = { ...current, ...edits, merchant: edits.merchant.trim() || 'Unknown payee' };

    const match = findDuplicate(merged, finance.transactions, candidates.filter((c) => c.id !== id));
    if (match && match.kind === 'transaction') {
      throw new Error('This matches a transaction you already have. Use "Mark as duplicate" instead.');
    }

    const mapped = candidateToTransactionType(edits.type);
    const draft = toTransactionDraft({
      type: mapped.type,
      kind: mapped.kind,
      amount: edits.amount,
      categoryId: edits.categoryId,
      accountId: edits.accountId,
      description: merged.merchant,
      date: edits.date,
      time: edits.time,
      reference: current.reference,
    });
    const saved = await finance.addTransaction(draft);
    await patch(id, { ...edits, merchant: merged.merchant, status: 'approved', linkedTransactionId: saved.id });
    toast('Added to your transactions');
  }, [candidates, finance, patch, toast]);

  const reject = useCallback(async (id: string) => {
    await patch(id, { status: 'rejected' });
    toast('Rejected. This payment will not be offered again.');
  }, [patch, toast]);

  const markDuplicate = useCallback(async (id: string, transactionId?: string) => {
    await patch(id, { status: 'duplicate', linkedTransactionId: transactionId });
    toast('Marked as a duplicate. Your balance is unchanged.');
  }, [patch, toast]);

  const addPasted = useCallback(async (candidate: TransactionCandidate) => {
    const existing = await candidateService.getAll();
    const match = findDuplicate(candidate, finance.transactions, existing);
    if (match) return 'duplicate' as const;
    await candidateService.put({ ...candidate, id: newId() });
    await reload();
    return 'stored' as const;
  }, [finance.transactions, reload]);

  const pending = useMemo(() => candidates.filter((c) => c.status === 'pending').sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time)), [candidates]);
  const reconciliation = useMemo(
    () => reconcile(finance.transactions, candidates, finance.accounts),
    [finance.transactions, finance.accounts, candidates],
  );

  const value = useMemo<CandidatesValue>(() => ({
    candidates, pending, reconciliation, accessGranted, syncNow, refreshAccess,
    approve, saveEdits, reject, markDuplicate, addPasted,
  }), [candidates, pending, reconciliation, accessGranted, syncNow, refreshAccess, approve, saveEdits, reject, markDuplicate, addPasted]);

  return <CandidatesContext.Provider value={value}>{children}</CandidatesContext.Provider>;
}
