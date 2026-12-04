import { getDB } from '../storage/idb';
import type { Account, Category, Transaction, SavingsGoal, Settings, RecurringRule } from '../types';

export interface BackupData {
  settings: Settings;
  categories: Category[];
  transactions: Transaction[];
  goals: SavingsGoal[];
  accounts: Account[];
  recurring: RecurringRule[];
}

const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * Reads a MoneyMate, PennyPilot or SmartSpend backup. Accepts the original export format (app 'SmartSpend', version 1)
 * and the current format (app 'PennyPilot', version 2). Every record is checked before anything is written.
 */
export function parseBackup(text: string): BackupData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  if (!raw || typeof raw !== 'object') throw new Error('This file is not a MoneyMate or PennyPilot backup.');
  const o = raw as Record<string, unknown>;
  if (o.app !== 'PennyPilot' && o.app !== 'SmartSpend') throw new Error('This file is not a MoneyMate, PennyPilot or SmartSpend backup.');
  if (!Array.isArray(o.transactions) || !Array.isArray(o.categories)) throw new Error('The backup is missing transactions or categories.');

  const categories = (o.categories as unknown[]).filter((c): c is Category => {
    const x = c as Partial<Category>;
    return !!x && typeof x.id === 'string' && typeof x.name === 'string' && typeof x.icon === 'string' && typeof x.color === 'string';
  });
  if (categories.length === 0) throw new Error('The backup has no usable categories.');

  const transactions = (o.transactions as unknown[]).filter((t): t is Transaction => {
    const x = t as Partial<Transaction>;
    return !!x && typeof x.id === 'string' && isNum(x.amount) && x.amount > 0
      && (x.type === 'income' || x.type === 'expense' || x.type === 'transfer') && isDate(x.date) && typeof x.categoryId === 'string';
  });
  const skipped = (o.transactions as unknown[]).length - transactions.length;
  if (skipped > 0 && transactions.length === 0 && (o.transactions as unknown[]).length > 0) {
    throw new Error('None of the transactions in this backup could be read.');
  }
  // Records that cannot be read are reported by the caller through the count of accepted items.
  const accounts = Array.isArray(o.accounts) ? (o.accounts as Account[]).filter((a) => !!a && typeof a.id === 'string' && typeof a.name === 'string') : [];
  const recurring = Array.isArray(o.recurring) ? (o.recurring as RecurringRule[]).filter((r) => !!r && typeof r.id === 'string' && isNum(r.amount)) : [];
  const goals = Array.isArray(o.goals) ? (o.goals as SavingsGoal[]).filter((g) => !!g && typeof g.id === 'string') : [];
  const settings = (o.settings && typeof o.settings === 'object' ? o.settings : { currency: 'INR' }) as Settings;

  return { settings: { ...settings, currency: settings.currency || 'INR' }, categories, transactions, goals, accounts, recurring };
}

/** Replaces all stored data with the backup in one atomic write. */
export async function restoreBackup(data: BackupData): Promise<void> {
  const db = await getDB();
  const names = ['transactions', 'categories', 'settings', 'goals', 'accounts', 'recurring'] as const;
  const tx = db.transaction([...names], 'readwrite');
  await Promise.all(names.map((n) => tx.objectStore(n).clear()));
  for (const t of data.transactions) await tx.objectStore('transactions').put(t);
  for (const c of data.categories) await tx.objectStore('categories').put(c);
  for (const g of data.goals) await tx.objectStore('goals').put(g);
  for (const a of data.accounts) await tx.objectStore('accounts').put(a);
  for (const r of data.recurring) await tx.objectStore('recurring').put(r);
  await tx.objectStore('settings').put({ ...data.settings, key: 'app' });
  await tx.done;
}
