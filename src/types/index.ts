/**
 * Transaction types.
 * - income:   money in (salary, gifts, ...). Adds to the balance and to income totals.
 * - expense:  money out. Subtracts from the balance and adds to spending totals.
 *             With kind 'refund' it is money back for an earlier expense: it adds to the balance
 *             and reduces spending totals.
 * - transfer: money moved between two of the user's own accounts. It changes account balances
 *             but is never income or spending.
 */
export type TransactionType = 'income' | 'expense' | 'transfer';

export type TransactionKind = 'standard' | 'refund';

export type PaymentMethod =
  | 'Cash'
  | 'UPI'
  | 'Debit Card'
  | 'Credit Card'
  | 'Bank Transfer'
  | 'Wallet'
  | 'Other';

export type TransactionSource = 'manual' | 'csv' | 'json' | 'notification' | 'sms';

export type ThemeMode = 'light' | 'dark' | 'system';

export type AccountType = 'bank' | 'savings' | 'cash' | 'wallet' | 'card' | 'other';

export type RecurringFrequency = 'weekly' | 'monthly' | 'yearly';

export interface Category {
  id: string; // UUID
  name: string;
  icon: string; // Lucide icon name (see utils/categoryMeta.ts)
  color: string; // hex colour used for the category tint
  budget?: number; // monthly budget amount (optional)
  kind?: 'income' | 'expense'; // which kind of transaction this category is offered for; omitted = both
}

export interface Transaction {
  id: string; // UUID
  amount: number; // positive number
  type: TransactionType;
  kind?: TransactionKind; // only meaningful for type 'expense'; omitted = standard
  categoryId: string; // transfers use the 'transfer' pseudo-category id, see TRANSFER_CATEGORY_ID
  accountId?: string; // account the money left (expense/transfer) or arrived in (income/refund)
  toAccountId?: string; // destination account, transfers only
  description?: string;
  date: string; // ISO date (YYYY-MM-DD)
  time: string; // HH:mm
  paymentMethod: PaymentMethod;
  notes?: string;
  tags?: string[];
  source?: TransactionSource;
  reference?: string; // external reference, e.g. a bank or UPI transaction id
  recurringId?: string; // set when the transaction was created by marking a recurring bill paid
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  startingBalance: number; // the balance when tracking began for this account
  color: string;
  createdAt: string;
}

export interface RecurringRule {
  id: string;
  name: string;
  amount: number;
  type: 'income' | 'expense';
  categoryId: string;
  accountId?: string;
  paymentMethod: PaymentMethod;
  frequency: RecurringFrequency;
  nextDate: string; // YYYY-MM-DD, the next occurrence that is due
  endDate?: string; // optional last date
  active: boolean;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // ISO date
  description?: string;
  icon?: string;
  color?: string;
}

export interface Settings {
  displayName?: string; // shown in the dashboard greeting
  currency: string; // e.g., 'INR'
  dailyBudget?: number;
  adaptiveDaily?: boolean;
  monthlyBudget?: number;
  expectedMonthlyIncome?: number; // from onboarding, used for planning only
  alertThresholds?: {
    warning: number; // percent
    critical: number; // percent
  };
  hideBalance?: boolean;
  onboardedAt?: string; // set when onboarding is completed
  quickCategoryIds?: string[]; // categories offered as quick chips, chosen in onboarding
  /** Payment apps whose notifications may be read. Empty by default: nothing is read until the user chooses. */
  notificationApps?: string[];
  /** App lock settings. The PIN itself is never stored here; it lives in Android's encrypted store. */
  appLock?: {
    pinEnabled: boolean;
    biometricEnabled: boolean;
    lockAfterSeconds: number;
  };
}

export interface AppNotification {
  id: string;
  message: string;
  type: string; // 'info' | 'warning' | 'danger' | 'success'
  createdAt: string;
  read: boolean;
}
