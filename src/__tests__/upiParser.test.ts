import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseNotificationText, capConfidence } from '../native/upiParser';

interface Case {
  name: string;
  title: string;
  text: string;
  postedAt: string;
  expect: Record<string, unknown>;
}
const fixture = JSON.parse(readFileSync('fixtures/notification-cases.json', 'utf8')) as { cases: Case[] };

describe('shared notification fixtures', () => {
  for (const c of fixture.cases) {
    it(c.name, () => {
      // Fixture times are wall-clock IST. Parse them as IST so the result does not depend on the test machine's timezone.
      const postedAt = new Date(`${c.postedAt}+05:30`).getTime();
      const result = parseNotificationText(c.title, c.text, postedAt);
      const e = c.expect;
      if (e.verdict === 'rejected') {
        expect(result).toEqual({ verdict: 'rejected', reason: e.reason });
        return;
      }
      expect(result.verdict).toBe('candidate');
      if (result.verdict !== 'candidate') return;
      const p = result.parsed;
      if (e.type !== undefined) expect(p.type).toBe(e.type);
      if (e.amount !== undefined) expect(p.amount).toBe(e.amount);
      if (e.merchant !== undefined) expect(p.merchant).toBe(e.merchant);
      if (e.reference !== undefined) expect(p.reference).toBe(e.reference);
      if (e.accountHint !== undefined) expect(p.accountHint).toBe(e.accountHint);
      if (e.date !== undefined) expect(p.date).toBe(e.date);
      if (e.time !== undefined) expect(p.time).toBe(e.time);
    });
  }
});

describe('confidence', () => {
  it('caps unverified sources at 0.6 so they always show as low confidence', () => {
    expect(capConfidence(0.9, false, true)).toBe(0.6);
  });
  it('caps candidates without a merchant at 0.6 even when verified', () => {
    expect(capConfidence(0.9, true, false)).toBe(0.6);
  });
  it('keeps the parser score when it is below the cap', () => {
    expect(capConfidence(0.45, false, true)).toBe(0.45);
  });
});
