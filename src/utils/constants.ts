import type { AccountType, Category, PaymentMethod } from '../types';

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: 'bank', label: 'Bank account' },
  { value: 'savings', label: 'Savings' },
  { value: 'wallet', label: 'UPI / wallet' },
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Credit card' },
  { value: 'other', label: 'Other' },
];

export const ACCOUNT_COLORS = ['#087f5b', '#2f9e74', '#ff9f43', '#0d9488', '#d97706', '#0ea5a4', '#64748b'];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Cash',
  'Debit Card',
  'Credit Card',
  'Bank Transfer',
  'Wallet',
  'Other',
];

export const CURRENCIES: { code: string; label: string }[] = [
  { code: 'INR', label: 'Indian Rupee (₹)' },
  { code: 'USD', label: 'US Dollar ($)' },
  { code: 'EUR', label: 'Euro (€)' },
  { code: 'GBP', label: 'British Pound (£)' },
  { code: 'JPY', label: 'Japanese Yen (¥)' },
];

// Seeded into an empty categories store so users can pick real names
// instead of typing category IDs.
export const DEFAULT_CATEGORIES: Omit<Category, 'id'>[] = [
  { name: 'Food & Dining', icon: 'Utensils', color: '#f59e0b', kind: 'expense' },
  { name: 'Transport', icon: 'Car', color: '#3b82f6', kind: 'expense' },
  { name: 'Shopping', icon: 'ShoppingBag', color: '#ec4899', kind: 'expense' },
  { name: 'Bills & Utilities', icon: 'Receipt', color: '#8b5cf6', kind: 'expense' },
  { name: 'Entertainment', icon: 'Film', color: '#f43f5e', kind: 'expense' },
  { name: 'Health', icon: 'HeartPulse', color: '#10b981', kind: 'expense' },
  { name: 'Housing', icon: 'House', color: '#0ea5e9', kind: 'expense' },
  { name: 'Education', icon: 'GraduationCap', color: '#6366f1', kind: 'expense' },
  { name: 'Travel', icon: 'Plane', color: '#14b8a6', kind: 'expense' },
  { name: 'Other', icon: 'Tag', color: '#94a3b8', kind: 'expense' },
  { name: 'Salary', icon: 'Briefcase', color: '#22c55e', kind: 'income' },
  { name: 'Freelance', icon: 'Sparkles', color: '#06b6d4', kind: 'income' },
  { name: 'Investments', icon: 'TrendingUp', color: '#84cc16', kind: 'income' },
  { name: 'Gifts', icon: 'Gift', color: '#f97316', kind: 'income' },
  { name: 'Other Income', icon: 'Wallet', color: '#a3a3a3', kind: 'income' },
];

// Icons a user can choose from when creating a custom category.
export const CATEGORY_ICON_OPTIONS = [
  'Utensils',
  'Car',
  'ShoppingBag',
  'Receipt',
  'Film',
  'HeartPulse',
  'House',
  'GraduationCap',
  'Plane',
  'Briefcase',
  'Sparkles',
  'TrendingUp',
  'Gift',
  'Wallet',
  'Tag',
  'Dumbbell',
  'Coffee',
  'Fuel',
  'Smartphone',
  'Music',
  'Shirt',
  'Pill',
];

export const CATEGORY_COLOR_OPTIONS = [
  '#f59e0b',
  '#3b82f6',
  '#ec4899',
  '#8b5cf6',
  '#f43f5e',
  '#10b981',
  '#0ea5e9',
  '#6366f1',
  '#14b8a6',
  '#22c55e',
  '#84cc16',
  '#94a3b8',
];
