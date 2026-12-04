import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { Transaction, Category, Settings, SavingsGoal, Account, RecurringRule } from '../types';
import {
  transactionService, categoryService, settingsService, goalService, accountService, recurringService,
  ensureDefaultCategories, clearAllData,
} from '../services/dataService';
import { notificationService } from '../services/notificationService';
import { getTodayTotals } from '../utils/calculations';
import { computeTrackedBalance, type TrackedBalance, nextOccurrence } from '../utils/ledger';

type NewTransaction = Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>;

export interface OnboardingInput {
  displayName: string;
  accountName?: string;
  currency: string;
  startingBalance: number;
  expectedMonthlyIncome?: number;
  monthlyBudget?: number;
  quickCategoryIds: string[];
}

interface FinanceContextProps {
  transactions: Transaction[];
  categories: Category[];
  settings: Settings;
  goals: SavingsGoal[];
  accounts: Account[];
  recurring: RecurringRule[];
  balance: TrackedBalance;
  loading: boolean;
  addTransaction: (tx: NewTransaction) => Promise<Transaction>;
  addTransactions: (list: NewTransaction[]) => Promise<number>;
  updateTransaction: (id: string, updates: Partial<NewTransaction>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  addCategory: (cat: Omit<Category, 'id'>) => Promise<void>;
  updateCategory: (id: string, updates: Partial<Omit<Category, 'id'>>) => Promise<void>;
  addGoal: (goal: Omit<SavingsGoal, 'id'>) => Promise<void>;
  updateGoal: (id: string, updates: Partial<Omit<SavingsGoal, 'id'>>) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  addAccount: (a: Omit<Account, 'id' | 'createdAt'>) => Promise<void>;
  updateAccount: (id: string, updates: Partial<Omit<Account, 'id' | 'createdAt'>>) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  addRecurring: (r: Omit<RecurringRule, 'id' | 'createdAt'>) => Promise<void>;
  updateRecurring: (id: string, updates: Partial<Omit<RecurringRule, 'id' | 'createdAt'>>) => Promise<void>;
  deleteRecurring: (id: string) => Promise<void>;
  /** Records the next due occurrence of a recurring rule as a transaction and advances its date. */
  markRecurringPaid: (id: string) => Promise<void>;
  updateSettings: (newSettings: Settings) => Promise<void>;
  completeOnboarding: (input: OnboardingInput) => Promise<void>;
  resetAllData: () => Promise<void>;
  // setters for internal components (e.g., initializer)
  setCategories: Dispatch<SetStateAction<Category[]>>;
  setSettings: Dispatch<SetStateAction<Settings>>;
  setGoals: Dispatch<SetStateAction<SavingsGoal[]>>;
}

const FinanceContext = createContext<FinanceContextProps | undefined>(undefined);

export const useFinance = () => {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('FinanceContext not within provider');
  return ctx;
};

export const FinanceProvider = ({ children }: { children: ReactNode }) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Settings>({ currency: 'INR' });
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [recurring, setRecurring] = useState<RecurringRule[]>([]);
  const [loading, setLoading] = useState(true);

  // Load initial data. Seeding is idempotent, so the StrictMode double-run is harmless.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await ensureDefaultCategories();
      const [txs, cats, sett, gls, accs, rec] = await Promise.all([
        transactionService.getAll(),
        categoryService.getAll(),
        settingsService.get(),
        goalService.getAll(),
        accountService.getAll(),
        recurringService.getAll(),
      ]);
      if (cancelled) return;
      setTransactions(txs);
      setCategories(cats);
      setSettings(sett);
      setGoals(gls);
      setAccounts(accs);
      setRecurring(rec);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const balance = useMemo(() => computeTrackedBalance(transactions, accounts), [transactions, accounts]);

  const checkDailyBudget = async (list: Transaction[]) => {
    const dailyBudget = settings.dailyBudget;
    if (!dailyBudget) return;
    const { expense: todayExpense } = getTodayTotals(list);
    const warning = settings.alertThresholds?.warning ?? 75;
    const critical = settings.alertThresholds?.critical ?? 90;
    const percent = (todayExpense / dailyBudget) * 100;
    if (percent >= 100) {
      await notificationService.add('Daily budget exceeded', 'danger');
    } else if (percent >= critical) {
      await notificationService.add('Daily budget critical warning', 'warning');
    } else if (percent >= warning) {
      await notificationService.add('Daily budget warning', 'info');
    }
  };

  const addTransaction = async (tx: NewTransaction) => {
    const record = await transactionService.add(tx);
    const next = [...transactions, record];
    setTransactions(next);
    await checkDailyBudget(next);
    return record;
  };

  const addTransactions = async (list: NewTransaction[]) => {
    if (list.length === 0) return 0;
    const records = await transactionService.addMany(list);
    setTransactions((prev) => [...prev, ...records]);
    return records.length;
  };

  const updateTransaction = async (id: string, updates: Partial<NewTransaction>) => {
    const updated = await transactionService.update(id, updates);
    const next = transactions.map((t) => (t.id === id ? updated : t));
    setTransactions(next);
    await checkDailyBudget(next);
  };

  const deleteTransaction = async (id: string) => {
    await transactionService.delete(id);
    const next = transactions.filter((t) => t.id !== id);
    setTransactions(next);
    await checkDailyBudget(next);
  };

  // Category helpers
  const addCategory = async (cat: Omit<Category, 'id'>) => {
    const record = await categoryService.add(cat);
    setCategories((prev) => [...prev, record]);
  };
  const updateCategory = async (id: string, updates: Partial<Omit<Category, 'id'>>) => {
    const updated = await categoryService.update(id, updates);
    setCategories((prev) => prev.map((c) => (c.id === id ? updated : c)));
  };

  // Goal helpers
  const addGoal = async (goal: Omit<SavingsGoal, 'id'>) => {
    const record = await goalService.add(goal);
    setGoals((prev) => [...prev, record]);
  };
  const updateGoal = async (id: string, updates: Partial<Omit<SavingsGoal, 'id'>>) => {
    const updated = await goalService.update(id, updates);
    setGoals((prev) => prev.map((g) => (g.id === id ? updated : g)));
  };
  const deleteGoal = async (id: string) => {
    await goalService.delete(id);
    setGoals((prev) => prev.filter((g) => g.id !== id));
  };

  // Account helpers. Deleting an account keeps its transactions but unlinks them.
  const addAccount = async (a: Omit<Account, 'id' | 'createdAt'>) => {
    const record = await accountService.add(a);
    setAccounts((prev) => [...prev, record]);
  };
  const updateAccount = async (id: string, updates: Partial<Omit<Account, 'id' | 'createdAt'>>) => {
    const updated = await accountService.update(id, updates);
    setAccounts((prev) => prev.map((a) => (a.id === id ? updated : a)));
  };
  const deleteAccount = async (id: string) => {
    const linked = transactions.filter((t) => t.accountId === id || t.toAccountId === id);
    for (const t of linked) {
      await transactionService.update(t.id, {
        accountId: t.accountId === id ? undefined : t.accountId,
        toAccountId: t.toAccountId === id ? undefined : t.toAccountId,
      });
    }
    await accountService.delete(id);
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    setTransactions((prev) =>
      prev.map((t) => (t.accountId === id || t.toAccountId === id
        ? { ...t, accountId: t.accountId === id ? undefined : t.accountId, toAccountId: t.toAccountId === id ? undefined : t.toAccountId }
        : t)),
    );
  };

  // Recurring helpers
  const addRecurring = async (r: Omit<RecurringRule, 'id' | 'createdAt'>) => {
    const record = await recurringService.add(r);
    setRecurring((prev) => [...prev, record]);
  };
  const updateRecurring = async (id: string, updates: Partial<Omit<RecurringRule, 'id' | 'createdAt'>>) => {
    const updated = await recurringService.update(id, updates);
    setRecurring((prev) => prev.map((r) => (r.id === id ? updated : r)));
  };
  const deleteRecurring = async (id: string) => {
    await recurringService.delete(id);
    setRecurring((prev) => prev.filter((r) => r.id !== id));
  };
  const markRecurringPaid = async (id: string) => {
    const rule = recurring.find((r) => r.id === id);
    if (!rule) throw new Error('Recurring rule not found');
    const today = new Date().toISOString().slice(0, 10);
    const due = rule.nextDate;
    const record = await transactionService.add({
      amount: rule.amount,
      type: rule.type,
      categoryId: rule.categoryId,
      accountId: rule.accountId,
      description: rule.name,
      date: due <= today ? due : today,
      time: new Date().toTimeString().slice(0, 5),
      paymentMethod: rule.paymentMethod,
      notes: '',
      tags: [],
      source: 'manual',
      recurringId: rule.id,
    });
    const next = nextOccurrence(due, rule.frequency, rule.frequency === 'monthly' ? Number(due.slice(8, 10)) : undefined);
    const stillActive = !rule.endDate || next <= rule.endDate;
    await recurringService.update(id, { nextDate: next, active: rule.active && stillActive });
    const updatedRule: RecurringRule = { ...rule, nextDate: next, active: rule.active && stillActive };
    setRecurring((prev) => prev.map((r) => (r.id === id ? updatedRule : r)));
    setTransactions((prev) => [...prev, record]);
  };

  // Settings helper
  const updateSettings = async (newSettings: Settings) => {
    await settingsService.set(newSettings);
    setSettings(newSettings);
  };

  /**
   * Finishes onboarding: saves the profile and budget choices, creates the first account with the
   * starting balance, and marks which categories appear as quick chips. Nothing is written if validation fails.
   */
  const completeOnboarding = async (input: OnboardingInput) => {
    const next: Settings = {
      ...settings,
      displayName: input.displayName.trim(),
      currency: input.currency,
      expectedMonthlyIncome: input.expectedMonthlyIncome,
      monthlyBudget: input.monthlyBudget,
      quickCategoryIds: input.quickCategoryIds,
      onboardedAt: new Date().toISOString(),
    };
    await settingsService.set(next);
    setSettings(next);
    if (accounts.length === 0) {
      const account = await accountService.add({
        name: input.accountName?.trim() || 'Main account',
        type: 'bank',
        startingBalance: input.startingBalance,
        color: '#087f5b',
      });
      setAccounts([account]);
    }
  };

  const resetAllData = async () => {
    await clearAllData();
    await ensureDefaultCategories();
    setTransactions([]);
    setGoals([]);
    setAccounts([]);
    setRecurring([]);
    setSettings({ currency: 'INR' });
    setCategories(await categoryService.getAll());
  };

  return (
    <FinanceContext.Provider
      value={{
        transactions, categories, settings, goals, accounts, recurring, balance, loading,
        addTransaction, addTransactions, updateTransaction, deleteTransaction,
        addCategory, updateCategory, addGoal, updateGoal, deleteGoal,
        addAccount, updateAccount, deleteAccount,
        addRecurring, updateRecurring, deleteRecurring, markRecurringPaid,
        updateSettings, completeOnboarding, resetAllData,
        setCategories, setSettings, setGoals,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};
