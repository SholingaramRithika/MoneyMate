import type { Account, Category, PaymentMethod, Transaction, TransactionType } from '../types';
import { PAYMENT_METHODS } from './constants';
import { isDuplicate, round2, suggestCategoryName, TRANSFER_CATEGORY_ID } from './ledger';

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

/** RFC 4180-style CSV parser: quoted fields, escaped quotes, CRLF or LF line endings, optional BOM. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

export type MappableField = 'date' | 'amount' | 'description' | 'type' | 'category' | 'account' | 'paymentMethod' | 'reference' | 'notes';

export const MAPPABLE_FIELDS: { key: MappableField; label: string; required: boolean }[] = [
  { key: 'date', label: 'Date', required: true },
  { key: 'amount', label: 'Amount', required: true },
  { key: 'description', label: 'Description / merchant', required: false },
  { key: 'type', label: 'Type (income / expense)', required: false },
  { key: 'category', label: 'Category', required: false },
  { key: 'account', label: 'Account', required: false },
  { key: 'paymentMethod', label: 'Payment method', required: false },
  { key: 'reference', label: 'Reference', required: false },
  { key: 'notes', label: 'Notes', required: false },
];

export type ColumnMapping = Partial<Record<MappableField, number>>;

const HEADER_ALIASES: Record<MappableField, string[]> = {
  date: ['date', 'transaction date', 'txn date', 'value date', 'posted date'],
  amount: ['amount', 'amount (inr)', 'value', 'transaction amount', 'debit', 'withdrawal'],
  description: ['description', 'narration', 'merchant', 'payee', 'title', 'details', 'particulars'],
  type: ['type', 'transaction type', 'dr/cr', 'credit/debit'],
  category: ['category'],
  account: ['account', 'account name'],
  paymentMethod: ['payment method', 'payment', 'mode', 'method'],
  reference: ['reference', 'ref', 'transaction id', 'utr', 'txn id'],
  notes: ['notes', 'note', 'memo', 'remarks'],
};

/** Guesses which column holds which field by matching header names. Users can still change the mapping. */
export function detectMapping(headers: string[]): ColumnMapping {
  const normalised = headers.map((h) => h.trim().toLowerCase());
  const mapping: ColumnMapping = {};
  (Object.keys(HEADER_ALIASES) as MappableField[]).forEach((field) => {
    const idx = normalised.findIndex((h) => HEADER_ALIASES[field].includes(h));
    if (idx >= 0) mapping[field] = idx;
  });
  return mapping;
}

/* ------------------------------------------------------------------ */
/* Value parsing                                                       */
/* ------------------------------------------------------------------ */

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

/**
 * Parses common date formats into YYYY-MM-DD, or returns null.
 * Slash and dash dates are read day-first (Indian convention): 05/03/2026 is 5 March 2026.
 */
export function parseImportDate(raw: string): string | null {
  const s = raw.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return toIso(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(s);
  if (m) return toIso(+m[3], +m[2], +m[1]);
  m = /^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -,]*(\d{4})$/.exec(s);
  if (m && MONTHS[m[2].toLowerCase()]) return toIso(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  return null;
}

function toIso(y: number, mo: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Parses amounts such as "1,250.50", "₹ 499", "(120.00)" and "-40". Returns the absolute value and the sign. */
export function parseImportAmount(raw: string): { value: number; negative: boolean } | null {
  let s = raw.trim();
  if (s === '') return null;
  const parens = /^\((.*)\)$/.exec(s);
  let negative = false;
  if (parens) {
    negative = true;
    s = parens[1];
  }
  if (s.startsWith('-') || s.endsWith('-')) {
    negative = true;
  }
  const cleaned = s.replace(/[₹$€£¥,\s]/g, '').replace(/^[+-]/, '').replace(/[+-]$/, '').replace(/(?:INR|USD|EUR|GBP|JPY)$/i, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const value = round2(Number(cleaned));
  if (value <= 0) return null;
  return { value, negative };
}

const TYPE_WORDS: Record<string, { type: TransactionType; kind?: 'refund' }> = {
  income: { type: 'income' }, credit: { type: 'income' }, cr: { type: 'income' }, deposit: { type: 'income' },
  expense: { type: 'expense' }, debit: { type: 'expense' }, dr: { type: 'expense' }, withdrawal: { type: 'expense' },
  refund: { type: 'expense', kind: 'refund' }, transfer: { type: 'transfer' },
};

const PAYMENT_LOOKUP = new Map(PAYMENT_METHODS.map((p) => [p.toLowerCase(), p]));

/* ------------------------------------------------------------------ */
/* Row building                                                        */
/* ------------------------------------------------------------------ */

export type ImportDraft = Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>;

export interface ImportRow {
  line: number;
  status: 'ready' | 'duplicate' | 'invalid';
  draft?: ImportDraft;
  messages: string[];
  /** Description shown in the preview. */
  preview: { date: string; amount: string; description: string; type: string };
}

export interface ImportOptions {
  mapping: ColumnMapping;
  categories: Category[];
  accounts: Account[];
  existing: Transaction[];
  /** Used when a row has no type column: negative amounts are always expenses. */
  defaultType: 'expense' | 'income';
  today: string;
}

/** Turns CSV rows (without the header) into validated, duplicate-checked import rows. */
export function buildImportRows(dataRows: string[][], opts: ImportOptions): ImportRow[] {
  const { mapping, categories, accounts, existing, defaultType, today } = opts;
  const cell = (row: string[], field: MappableField) => {
    const idx = mapping[field];
    return idx === undefined ? '' : (row[idx] ?? '').trim();
  };
  const fallbackCategory = (type: TransactionType) => {
    if (type === 'transfer') return TRANSFER_CATEGORY_ID;
    const kind = type === 'income' ? 'income' : 'expense';
    return categories.find((c) => c.kind === kind && c.name.toLowerCase().startsWith('other'))?.id
      ?? categories.find((c) => c.kind === kind)?.id
      ?? '';
  };
  const batch: ImportDraft[] = [];
  const rows: ImportRow[] = [];

  dataRows.forEach((row, index) => {
    const line = index + 2; // +1 for header, +1 for 1-based numbering
    const messages: string[] = [];
    const dateRaw = cell(row, 'date');
    const date = parseImportDate(dateRaw);
    if (!date) messages.push(`Date "${dateRaw}" is not recognised`);
    else if (date > today) messages.push('Date is in the future');

    const amountRaw = cell(row, 'amount');
    const parsed = parseImportAmount(amountRaw);
    if (!parsed) messages.push(`Amount "${amountRaw}" is not a valid positive number`);

    let type: TransactionType = defaultType;
    let kind: 'refund' | undefined;
    const typeRaw = cell(row, 'type').toLowerCase();
    if (typeRaw) {
      const word = TYPE_WORDS[typeRaw];
      if (word) {
        type = word.type;
        kind = word.kind;
      } else {
        messages.push(`Type "${typeRaw}" is not income, expense, refund or transfer`);
      }
    } else if (parsed?.negative) {
      type = 'expense';
    }

    let categoryId = '';
    const catRaw = cell(row, 'category');
    if (type === 'transfer') {
      categoryId = TRANSFER_CATEGORY_ID;
    } else {
      const named = catRaw
        ? categories.find((c) => c.name.toLowerCase() === catRaw.toLowerCase() && (!c.kind || c.kind === (type === 'income' ? 'income' : 'expense')))
        : undefined;
      const suggested = !named ? suggestCategoryName(cell(row, 'description') || catRaw, type === 'income' ? 'income' : 'expense') : null;
      const suggestedCat = suggested ? categories.find((c) => c.name === suggested) : undefined;
      categoryId = (named ?? suggestedCat)?.id ?? fallbackCategory(type);
      if (catRaw && !named) messages.push(`Category "${catRaw}" not found, so it was matched or set to Other`);
    }

    const accRaw = cell(row, 'account');
    const account = accRaw ? accounts.find((a) => a.name.toLowerCase() === accRaw.toLowerCase()) : undefined;
    if (accRaw && !account) messages.push(`Account "${accRaw}" not found, so the transaction is not linked to an account`);

    const pmRaw = cell(row, 'paymentMethod');
    const paymentMethod: PaymentMethod = (pmRaw && PAYMENT_LOOKUP.get(pmRaw.toLowerCase())) || 'Other';

    const description = cell(row, 'description') || catRaw || 'Imported transaction';
    const reference = cell(row, 'reference') || undefined;

    const preview = {
      date: date ?? dateRaw,
      amount: parsed ? (parsed.value).toFixed(2) : amountRaw,
      description,
      type: kind === 'refund' ? 'refund' : type,
    };

    if (messages.some((m) => !m.startsWith('Category') && !m.startsWith('Account'))) {
      rows.push({ line, status: 'invalid', messages, preview });
      return;
    }

    const draft: ImportDraft = {
      amount: parsed!.value,
      type,
      kind,
      categoryId,
      accountId: account?.id,
      toAccountId: undefined,
      description,
      date: date!,
      time: '12:00',
      paymentMethod,
      reference,
      notes: cell(row, 'notes'),
      tags: [],
      source: 'csv',
    };

    const dupExisting = existing.find((t) => isDuplicate(toCandidate(draft), toCandidate(t)));
    const dupBatch = batch.some((b) => isDuplicate(toCandidate(draft), toCandidate(b)));
    if (dupExisting || dupBatch) {
      rows.push({ line, status: 'duplicate', draft, messages: [...messages, dupExisting ? 'Matches an existing transaction' : 'Repeats an earlier row in this file'], preview });
      return;
    }
    batch.push(draft);
    rows.push({ line, status: 'ready', draft, messages, preview });
  });

  return rows;
}

function toCandidate(t: Pick<ImportDraft, 'amount' | 'type' | 'date' | 'time' | 'description' | 'reference'>) {
  return {
    amount: t.amount,
    type: t.type,
    date: t.date,
    time: t.time,
    description: t.description,
    reference: t.reference,
  };
}

/* ------------------------------------------------------------------ */
/* Export                                                              */
/* ------------------------------------------------------------------ */

export const TEMPLATE_CSV = [
  'Date,Description,Amount,Type,Category,Account,Payment method,Reference,Notes',
  '05/03/2026,Lunch with team,450.00,expense,Food & Dining,Main account,UPI,UPI-99231,',
  '06/03/2026,March salary,85000.00,income,Salary,Main account,Bank Transfer,,',
  '07/03/2026,Electricity bill,1320.50,expense,Bills & Utilities,Main account,UPI,,',
].join('\r\n');

/** Exports transactions to CSV with formula-injection protection (cells starting = + - @ are prefixed). */
export function buildExportCsv(transactions: Transaction[], categories: Category[], accounts: Account[]): string {
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const accName = new Map(accounts.map((a) => [a.id, a.name]));
  const esc = (v: string | number | undefined) => {
    let s = v === undefined || v === null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ['Date', 'Time', 'Type', 'Amount', 'Category', 'Description', 'Account', 'Payment method', 'Reference', 'Notes'];
  const lines = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
    .map((t) => {
      const type = t.type === 'expense' && t.kind === 'refund' ? 'refund' : t.type;
      return [
        t.date, t.time, type, t.amount.toFixed(2),
        t.type === 'transfer' ? 'Transfer' : catName.get(t.categoryId) ?? '',
        t.description ?? '',
        t.accountId ? accName.get(t.accountId) ?? '' : '',
        t.paymentMethod, t.reference ?? '', t.notes ?? '',
      ].map(esc).join(',');
    });
  return [header.join(','), ...lines].join('\r\n');
}
