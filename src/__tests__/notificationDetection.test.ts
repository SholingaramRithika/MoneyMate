import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseNotificationText, localDateTime } from '../native/upiParser';
import { candidateFingerprint, normaliseMerchant, type TransactionCandidate } from '../native/candidates';
import { ingestDetections } from '../native/ingest';
import { isValidPackageName, resolvePaymentApp, PAYMENT_APPS } from '../native/paymentApps';
import type { NativeDetection } from '../native/bridge';
import type { Transaction } from '../types';

interface Case {
  name: string;
  title: string;
  text: string;
  postedAt: string;
  expect: Record<string, unknown>;
}
const fixtureText = readFileSync('fixtures/notification-cases.json', 'utf8');
const fixtures = JSON.parse(fixtureText) as { cases: Case[] };

// Re-posted notifications and duplicate checks use a fixed "now" so the tests are deterministic.
const NOW = '2026-12-05T13:20:00.000Z';

function detection(overrides: Partial<NativeDetection> = {}): NativeDetection {
  return {
    id: 'det-1',
    packageName: 'com.phonepe.app',
    sourceLabel: 'PhonePe',
    verified: false,
    type: 'expense',
    amount: 450,
    merchant: 'Swiggy',
    date: '2026-12-05',
    time: '18:40',
    reference: '412345678901',
    accountHint: undefined,
    confidence: 0.6,
    detectedAt: NOW,
    ...overrides,
  };
}

function txn(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 't-1',
    amount: 450,
    type: 'expense',
    categoryId: 'food',
    description: 'Swiggy',
    date: '2026-12-05',
    time: '18:40',
    paymentMethod: 'upi',
    reference: '412345678901',
    ...overrides,
  } as Transaction;
}

describe('fixtures: fingerprints agree with the Kotlin fingerprint', () => {
  // Each Kotlin test checks the same literal string, so a mismatch in either language fails a test.
  const withFingerprint = fixtures.cases.filter((c) => c.expect.fingerprint !== undefined);

  it('at least the core payment shapes carry a fingerprint expectation', () => {
    expect(withFingerprint.length).toBeGreaterThanOrEqual(6);
  });

  for (const c of withFingerprint) {
    it(c.name, () => {
      const r = parseNotificationText(c.title, c.text, new Date(`${c.postedAt}+05:30`).getTime());
      expect(r.verdict).toBe('candidate');
      if (r.verdict !== 'candidate') return;
      const p = r.parsed;
      const fp = candidateFingerprint({
        type: p.type,
        amount: p.amount,
        date: p.date,
        merchant: p.merchant || 'Unknown payee',
        reference: p.reference,
      });
      expect(fp).toBe(c.expect.fingerprint);
    });
  }
});

describe('fingerprint normalisation', () => {
  it('keeps ASCII letters and digits only, so accented names match across platforms', () => {
    expect(normaliseMerchant('Café Ravi & Co.')).toBe('cafravico');
    expect(normaliseMerchant('SWIGGY-India')).toBe('swiggyindia');
  });
});

describe('duplicate detection', () => {
  it('a re-posted notification in the same batch is stored once', () => {
    const r = ingestDetections([detection({ id: 'a' }), detection({ id: 'b' })], { transactions: [], candidates: [] }, NOW);
    expect(r.toStore).toHaveLength(1);
    expect(r.duplicates).toBe(1);
  });

  it('a payment already stored as a pending candidate is not offered again', () => {
    const first = ingestDetections([detection({ id: 'a' })], { transactions: [], candidates: [] }, NOW);
    const second = ingestDetections([detection({ id: 'b' })], { transactions: [], candidates: first.toStore }, NOW);
    expect(second.toStore).toHaveLength(0);
    expect(second.duplicates).toBe(1);
  });

  it('a payment already recorded as a transaction is not offered again', () => {
    const r = ingestDetections([detection()], { transactions: [txn()], candidates: [] }, NOW);
    expect(r.toStore).toHaveLength(0);
    expect(r.duplicates).toBe(1);
  });

  it('a payment the user rejected stays rejected when the notification is re-posted', () => {
    const first = ingestDetections([detection({ id: 'a' })], { transactions: [], candidates: [] }, NOW);
    const rejected: TransactionCandidate[] = first.toStore.map((c) => ({ ...c, status: 'rejected' }));
    const again = ingestDetections([detection({ id: 'b' })], { transactions: [], candidates: rejected }, NOW);
    expect(again.toStore).toHaveLength(0);
    expect(again.rejectedBefore).toBe(1);
  });

  it('a different reference is a different payment, even with the same amount and payee', () => {
    const r = ingestDetections(
      [detection({ id: 'a' }), detection({ id: 'b', reference: '999900001111' })],
      { transactions: [], candidates: [] },
      NOW,
    );
    expect(r.toStore).toHaveLength(2);
  });

  it('same reference but a different amount is not a duplicate', () => {
    const r = ingestDetections([detection({ id: 'a', amount: 450 }), detection({ id: 'b', amount: 460 })], { transactions: [], candidates: [] }, NOW);
    expect(r.toStore).toHaveLength(2);
  });
});

describe('uncertain detections go to review and change no balance', () => {
  it('every stored candidate is pending and is not linked to a transaction', () => {
    const r = ingestDetections([detection({ verified: false, confidence: 0.6 })], { transactions: [], candidates: [] }, NOW);
    expect(r.toStore).toHaveLength(1);
    for (const c of r.toStore) {
      expect(c.status).toBe('pending');
      expect(c.linkedTransactionId).toBeUndefined();
    }
  });
});

describe('user-added apps (package names)', () => {
  it('accepts well-formed Android package names', () => {
    expect(isValidPackageName('com.phonepe.app')).toBe(true);
    expect(isValidPackageName('in.co.examplebank.mobile')).toBe(true);
  });

  it('rejects names that are not package names', () => {
    expect(isValidPackageName('phonepe')).toBe(false); // needs at least one dot
    expect(isValidPackageName('com..bad')).toBe(false);
    expect(isValidPackageName('com.1bad.app')).toBe(false); // segments start with a letter
    expect(isValidPackageName('com.bad app')).toBe(false);
    expect(isValidPackageName('com.bad/app')).toBe(false);
    expect(isValidPackageName('')).toBe(false);
    expect(isValidPackageName(`com.${'a'.repeat(160)}.app`)).toBe(false);
  });

  it('built-in apps resolve to their verified flag and label', () => {
    const phonepe = resolvePaymentApp('com.phonepe.app');
    expect(phonepe?.label).toBe('PhonePe');
    expect(phonepe?.verified).toBe(false);
  });

  it('a user-added package resolves as unverified, labelled with its package name', () => {
    const custom = resolvePaymentApp('in.co.examplebank.mobile');
    expect(custom).toEqual({ packageName: 'in.co.examplebank.mobile', label: 'in.co.examplebank.mobile', verified: false });
  });

  it('an invalid package name resolves to nothing', () => {
    expect(resolvePaymentApp('not a package')).toBeUndefined();
  });

  it('no built-in app is marked verified before a device check', () => {
    expect(PAYMENT_APPS.every((a) => a.verified === false)).toBe(true);
  });
});

describe('timezone handling', () => {
  it('derives date and time in Asia/Kolkata regardless of the machine timezone', () => {
    // 13:45 UTC is 19:15 in India on the same day.
    const r = localDateTime(Date.parse('2026-12-04T13:45:00Z'), 'Asia/Kolkata');
    expect(r).toEqual({ date: '2026-12-04', time: '19:15' });
  });

  it('crosses midnight correctly', () => {
    // 19:30 UTC on 4 December is 01:00 on 5 December in India.
    const r = localDateTime(Date.parse('2026-12-04T19:30:00Z'), 'Asia/Kolkata');
    expect(r).toEqual({ date: '2026-12-05', time: '01:00' });
  });
});

describe('the Android fixture copy stays identical to the shared fixtures', () => {
  it('android/app/src/test/resources/notification-cases.json matches fixtures/notification-cases.json', () => {
    const android = readFileSync('android/app/src/test/resources/notification-cases.json', 'utf8');
    expect(android).toBe(fixtureText);
  });
});
