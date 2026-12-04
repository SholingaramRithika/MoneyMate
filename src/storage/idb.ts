import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import type { Account, AppNotification, Category, RecurringRule, SavingsGoal, Settings, Transaction } from '../types';
import type { TransactionCandidate } from '../native/candidates';

// Settings is stored as a single record keyed by 'app'.
export type StoredSettings = Settings & { key: string };

/**
 * The database name is kept as 'smartspend-db' so that data saved by the previous version
 * of the app is preserved when the user updates. Only the version number changes.
 */
export const DB_NAME = 'smartspend-db';
export const DB_VERSION = 3;

interface PennyPilotDB extends DBSchema {
  transactions: {
    key: string;
    value: Transaction;
    indexes: { 'by-date': string };
  };
  categories: {
    key: string;
    value: Category;
  };
  settings: {
    key: string; // always 'app'
    value: StoredSettings;
  };
  goals: {
    key: string;
    value: SavingsGoal;
  };
  notifications: {
    key: string;
    value: AppNotification;
  };
  accounts: {
    key: string;
    value: Account;
  };
  recurring: {
    key: string;
    value: RecurringRule;
  };
  candidates: {
    key: string;
    value: TransactionCandidate;
    indexes: { 'by-fingerprint': string };
  };
}

let dbPromise: Promise<IDBPDatabase<PennyPilotDB>> | undefined;

/** Opens (and upgrades) the database. Each step only runs when upgrading from an older version. */
export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<PennyPilotDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          db.createObjectStore('transactions', { keyPath: 'id' }).createIndex('by-date', 'date');
          db.createObjectStore('categories', { keyPath: 'id' });
          db.createObjectStore('settings', { keyPath: 'key' });
          db.createObjectStore('goals', { keyPath: 'id' });
          db.createObjectStore('notifications', { keyPath: 'id' });
        }
        if (oldVersion < 2) {
          db.createObjectStore('accounts', { keyPath: 'id' });
          db.createObjectStore('recurring', { keyPath: 'id' });
        }
        if (oldVersion < 3) {
          db.createObjectStore('candidates', { keyPath: 'id' }).createIndex('by-fingerprint', 'fingerprint');
        }
      },
    });
  }
  return dbPromise;
}

/** Test-only: close and forget the cached connection so a fresh database can be opened. */
export async function resetDBForTests() {
  const pending = dbPromise;
  dbPromise = undefined;
  if (pending) (await pending).close();
}
