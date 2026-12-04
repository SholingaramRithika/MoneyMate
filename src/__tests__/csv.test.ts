import { describe, expect, it } from 'vitest';
import { buildExportCsv, buildImportRows, detectMapping, parseCsv, parseImportAmount, parseImportDate, TEMPLATE_CSV } from '../utils/csv';
import { DEFAULT_CATEGORIES } from '../utils/constants';
import type { Account, Category, Transaction } from '../types';

const categories: Category[] = DEFAULT_CATEGORIES.map((c, i) => ({ ...c, id: `c${i}` }));
const accounts: Account[] = [{ id: 'acc1', name: 'Main account', type: 'bank', startingBalance: 0, color: '#000', createdAt: '' }];

describe('CSV parsing', () => {
  it('handles quoted commas, escaped quotes and CRLF', () => {
    const rows = parseCsv('a,"b, c","say ""hi"""\r\n1,2,3\r\n');
    expect(rows).toEqual([['a', 'b, c', 'say "hi"'], ['1', '2', '3']]);
  });
  it('strips a byte order mark and skips blank lines', () => {
    expect(parseCsv('\uFEFFDate,Amount\n\n2026-01-01,5\n')).toEqual([['Date', 'Amount'], ['2026-01-01', '5']]);
  });
  it('keeps a final row with no trailing newline', () => {
    expect(parseCsv('x,y\n1,2')).toEqual([['x', 'y'], ['1', '2']]);
  });
});

describe('value parsing', () => {
  it('reads Indian day-first dates and ISO dates', () => {
    expect(parseImportDate('05/03/2026')).toBe('2026-03-05');
    expect(parseImportDate('5-3-2026')).toBe('2026-03-05');
    expect(parseImportDate('2026-03-05')).toBe('2026-03-05');
    expect(parseImportDate('5 Mar 2026')).toBe('2026-03-05');
  });
  it('rejects impossible dates', () => {
    expect(parseImportDate('31/02/2026')).toBeNull();
    expect(parseImportDate('hello')).toBeNull();
  });
  it('reads amounts with commas, symbols, brackets and minus signs', () => {
    expect(parseImportAmount('1,250.50')).toEqual({ value: 1250.5, negative: false });
    expect(parseImportAmount('₹ 499')).toEqual({ value: 499, negative: false });
    expect(parseImportAmount('(120.00)')).toEqual({ value: 120, negative: true });
    expect(parseImportAmount('-40')).toEqual({ value: 40, negative: true });
  });
  it('rejects zero, empty and non-numeric amounts', () => {
    expect(parseImportAmount('0')).toBeNull();
    expect(parseImportAmount('')).toBeNull();
    expect(parseImportAmount('abc')).toBeNull();
  });
});

describe('column detection', () => {
  it('maps common bank export headers', () => {
    const m = detectMapping(['Txn Date', 'Narration', 'Debit', 'Credit', 'Category', 'Reference']);
    expect(m.date).toBe(0);
    expect(m.description).toBe(1);
    expect(m.amount).toBe(2);
    expect(m.category).toBe(4);
    expect(m.reference).toBe(5);
  });
});

describe('import rows', () => {
  const mapping = { date: 0, description: 1, amount: 2, type: 3, category: 4, account: 5, paymentMethod: 6 };
  const opts = { mapping, categories, accounts, existing: [] as Transaction[], defaultType: 'expense' as const, today: '2026-03-10' };

  it('builds ready rows and links accounts and categories', () => {
    const rows = buildImportRows([['05/03/2026', 'Lunch', '450', 'expense', 'Food & Dining', 'Main account', 'UPI']], opts);
    expect(rows[0].status).toBe('ready');
    expect(rows[0].draft).toMatchObject({ amount: 450, type: 'expense', accountId: 'acc1', date: '2026-03-05', paymentMethod: 'UPI', source: 'csv' });
    expect(rows[0].draft?.categoryId).toBe('c0');
  });

  it('marks invalid rows with reasons and never builds a draft for them', () => {
    const rows = buildImportRows([['31/02/2026', 'Bad', 'abc', 'expense', '', '', '']], opts);
    expect(rows[0].status).toBe('invalid');
    expect(rows[0].draft).toBeUndefined();
    expect(rows[0].messages.length).toBeGreaterThanOrEqual(2);
  });

  it('rejects future dates', () => {
    const rows = buildImportRows([['11/03/2026', 'Later', '10', '', '', '', '']], opts);
    expect(rows[0].status).toBe('invalid');
  });

  it('detects duplicates against existing transactions', () => {
    const existing = [{ id: 'e', amount: 450, type: 'expense', categoryId: 'c0', date: '2026-03-05', time: '12:00', description: 'Lunch', paymentMethod: 'UPI', createdAt: '', updatedAt: '', tags: [], notes: '' } as Transaction];
    const rows = buildImportRows([['05/03/2026', 'Lunch', '450', 'expense', 'Food & Dining', '', '']], { ...opts, existing });
    expect(rows[0].status).toBe('duplicate');
  });

  it('detects repeats inside the same file', () => {
    const line = ['05/03/2026', 'Tea', '20', 'expense', '', '', ''];
    const rows = buildImportRows([line, line], opts);
    expect(rows.map((r) => r.status)).toEqual(['ready', 'duplicate']);
  });

  it('treats negative amounts as expenses when no type column is mapped', () => {
    const noType = { ...opts, mapping: { date: 0, description: 1, amount: 2 } };
    const rows = buildImportRows([['05/03/2026', 'Refund-ish', '-75', '', '', '', '']], noType);
    expect(rows[0].draft?.type).toBe('expense');
  });

  it('imports refunds and transfers with the right kind', () => {
    const rows = buildImportRows([
      ['05/03/2026', 'Amazon return', '300', 'refund', 'Shopping', '', ''],
      ['06/03/2026', 'Top up', '1000', 'transfer', '', '', ''],
    ], opts);
    expect(rows[0].draft).toMatchObject({ type: 'expense', kind: 'refund' });
    expect(rows[1].draft).toMatchObject({ type: 'transfer', categoryId: 'transfer' });
  });

  it('accepts the bundled template', () => {
    const rows = buildImportRows(parseCsv(TEMPLATE_CSV).slice(1), {
      ...opts,
      mapping: { date: 0, description: 1, amount: 2, type: 3, category: 4, account: 5, paymentMethod: 6, reference: 7 },
    });
    expect(rows.every((r) => r.status === 'ready')).toBe(true);
  });
});

describe('export', () => {
  it('neutralises spreadsheet formulas and escapes commas', () => {
    const t = [{ id: 'x', amount: 10, type: 'expense', categoryId: 'c0', accountId: 'acc1', description: '=HYPERLINK("bad")', date: '2026-03-01', time: '09:00', paymentMethod: 'UPI', notes: 'a, b', tags: [], createdAt: '', updatedAt: '' } as Transaction];
    const csv = buildExportCsv(t, categories, accounts);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain('"a, b"');
    expect(csv.split('\r\n')).toHaveLength(2);
  });
});
