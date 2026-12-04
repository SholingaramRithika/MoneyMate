import { beforeEach, describe, expect, it } from 'vitest';
import { openDB } from 'idb';
import { DB_NAME, getDB, resetDBForTests } from '../storage/idb';
import { transactionService, accountService, clearAllData, settingsService, recurringService } from '../services/dataService';
import { computeTrackedBalance } from '../utils/ledger';

async function wipe() {
  await resetDBForTests();
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
}

describe('local persistence', () => {
  beforeEach(wipe);

  it('saves and reads transactions, accounts and settings', async () => {
    const account = await accountService.add({ name: 'Savings', type: 'savings', startingBalance: 5000, color: '#087f5b' });
    await transactionService.add({ amount: 200, type: 'expense', categoryId: 'food', accountId: account.id, description: 'Snack', date: '2026-03-01', time: '10:00', paymentMethod: 'UPI', notes: '', tags: [] });
    await settingsService.set({ currency: 'INR', displayName: 'Asha' });

    await resetDBForTests(); // simulate a fresh page load
    const txs = await transactionService.getAll();
    const accs = await accountService.getAll();
    const settings = await settingsService.get();
    expect(txs).toHaveLength(1);
    expect(accs[0].name).toBe('Savings');
    expect(settings.displayName).toBe('Asha');
    expect(computeTrackedBalance(txs, accs).total).toBe(4800);
  });

  it('imports many records atomically', async () => {
    const base = { amount: 1, type: 'income' as const, categoryId: 'salary', date: '2026-03-01', time: '09:00', paymentMethod: 'UPI' as const, notes: '', tags: [] };
    await transactionService.addMany([{ ...base, description: 'a' }, { ...base, description: 'b' }]);
    expect(await transactionService.getAll()).toHaveLength(2);
  });

  it('stores candidates without touching transactions and clears them on reset', async () => {
    const { candidateService } = await import('../services/dataService');
    await candidateService.addNew([{ id: 'x1', fingerprint: 'f1', status: 'pending', type: 'expense', amount: 10, merchant: 'Chai', date: '2026-12-01', time: '08:00', sourcePackage: 'p', sourceLabel: 'P', verified: false, confidence: 0.6, detectedAt: '', createdAt: '', updatedAt: '' }]);
    expect(await candidateService.getAll()).toHaveLength(1);
    expect(await transactionService.getAll()).toHaveLength(0);
    await clearAllData();
    expect(await candidateService.getAll()).toHaveLength(0);
  });

  it('stores recurring rules and clears every store on reset', async () => {
    await recurringService.add({ name: 'Internet', amount: 599, type: 'expense', categoryId: 'bills', paymentMethod: 'UPI', frequency: 'monthly', nextDate: '2026-04-03', active: true });
    await clearAllData();
    expect(await recurringService.getAll()).toHaveLength(0);
  });

  it('upgrades a version 1 database without losing its transactions', async () => {
    // Build the database as version 1 used to: no accounts or recurring stores.
    const legacy = await openDB(DB_NAME, 1, {
      upgrade(db) {
        db.createObjectStore('transactions', { keyPath: 'id' }).createIndex('by-date', 'date');
        db.createObjectStore('categories', { keyPath: 'id' });
        db.createObjectStore('settings', { keyPath: 'key' });
        db.createObjectStore('goals', { keyPath: 'id' });
        db.createObjectStore('notifications', { keyPath: 'id' });
      },
    });
    await legacy.put('transactions', { id: 'old-1', amount: 99, type: 'expense', categoryId: 'food', date: '2026-02-01', time: '08:00', paymentMethod: 'Cash', createdAt: '', updatedAt: '', tags: [], notes: '' } as never);
    legacy.close();

    await resetDBForTests();
    const db = await getDB();
    expect(db.version).toBe(3);
    expect(db.objectStoreNames.contains('accounts')).toBe(true);
    expect(db.objectStoreNames.contains('candidates')).toBe(true);
    expect((await db.get('transactions', 'old-1'))?.amount).toBe(99);
  });
});
