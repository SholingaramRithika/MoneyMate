/*
 * Reference parser for payment notifications.
 *
 * The Android listener (android/app/src/main/java/com/pennypilot/app/notifications/UpiNotificationParser.kt)
 * implements exactly these rules, in the same order. Both are tested against fixtures/notification-cases.json,
 * so a rule change has to be made in both places and the shared cases must still pass.
 *
 * Principle: only a notification that clearly describes a completed payment becomes a candidate. Anything
 * ambiguous is rejected, and nothing is guessed. Every candidate goes to the review queue. None is recorded
 * automatically.
 */

export type CandidateType = 'expense' | 'income' | 'refund';

export interface ParsedNotification {
  type: CandidateType;
  amount: number;
  merchant: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  reference?: string;
  accountHint?: string; // last four digits when the message states them
  confidence: number; // 0..1
  hasExplicitDate: boolean;
}

export type ParseResult =
  | { verdict: 'candidate'; parsed: ParsedNotification }
  | { verdict: 'rejected'; reason: RejectReason };

export type RejectReason =
  | 'no_amount'
  | 'not_completed'
  | 'failed_or_declined'
  | 'pending'
  | 'sensitive_or_otp'
  | 'promotional'
  | 'payment_request'
  | 'no_direction';

/** Timezone used when a notification has no date or time of its own. Payments in this app are in Indian rupees. */
export const REFERENCE_ZONE = 'Asia/Kolkata';

const MAX_AMOUNT = 10_000_000;

const REJECTIONS: { re: RegExp; reason: RejectReason }[] = [
  { re: /\b(otp|one[- ]time password|passcode|cvv|do not share|password)\b/i, reason: 'sensitive_or_otp' },
  { re: /\b(failed|declined|unsuccessful|not completed|could not be (completed|processed))\b/i, reason: 'failed_or_declined' },
  { re: /\b(pending|processing|initiated|in progress)\b/i, reason: 'pending' },
  { re: /\b(offer|cashback offer|reward|discount|limited time|sale)\b/i, reason: 'promotional' },
  {
    re: /\b(requests? (you )?to pay|(wants?|asks?|asked) (you )?to pay|asked? you to pay|payment request|collect request|reminder|bill due|expires?)\b/i,
    reason: 'payment_request',
  },
];

const REFUND = /\b(refund(ed)?|reversed|reversal)\b/i;
// Outgoing money. "paid you" and "sent you" are incoming, so they are excluded here and matched as credits.
const DEBIT = /\b(paid(?!\s+you\b)|sent(?!\s+you\b)|debited|spent|withdrawn|deducted|transferred to|payment (?:of )?(?:₹|rs\.?|inr)?\s*[0-9][0-9,.]*\s+to)\b/i;
const CREDIT = /\b(received|credited|deposited|paid you|sent you)\b/i;
const AMOUNT = /(?:₹|\brs\.?|\binr\b)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;
const MERCHANT =
  /\b(?:to|at|from)\s+([A-Za-z0-9][A-Za-z0-9&.' _-]{1,39}?)(?=\s+(?:on|via|using|ref|reference|upi|txn|transaction|utr|from|a\/c|ac|account|with|successful|successfully|done|completed|to|for)\b|[.,;]|$)/i;
const REFERENCE = /\b(?:ref(?:erence)?|txn|transaction|utr)(?:\s*(?:id|no\.?|number))?\s*[:#]?\s*([A-Za-z0-9]{6,})\b/i;
const ACCOUNT = /\b(?:a\/c|acct?|account)\s*(?:no\.?|number)?\s*(?:ending(?: in| with)?|x+|\*+)?\s*(\d{4})\b/i;
const TIME = /\b(\d{1,2}):(\d{2})\s*(am|pm)?\b/i;
const DATE_NUMERIC = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/;
const DATE_TEXT = /\b(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})\b/;
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

// A payee is never a bare bank word, and never a phrase that starts with "your" or "you" ("your bank account").
const NON_MERCHANTS = /^((your|you)\b.*|account|bank|bank account|the|a\/c|acct|upi|wallet|card)$/i;

function isoDate(y: number, m: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Date and time of a timestamp in the given timezone, used when the message does not state one.
 * Uses Intl with an explicit zone, so the result does not depend on the machine running the code.
 */
export function localDateTime(ms: number, zone: string = REFERENCE_ZONE): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

export function parseNotificationText(title: string, text: string, postedAtMs: number, zone: string = REFERENCE_ZONE): ParseResult {
  const body = `${title} ${text}`.replace(/\s+/g, ' ').trim();

  for (const rule of REJECTIONS) {
    if (rule.re.test(body)) return { verdict: 'rejected', reason: rule.reason };
  }

  const amountMatch = AMOUNT.exec(body);
  if (!amountMatch) return { verdict: 'rejected', reason: 'no_amount' };
  const amount = Number(amountMatch[1].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return { verdict: 'rejected', reason: 'no_amount' };

  const isRefund = REFUND.test(body);
  const isDebit = DEBIT.test(body);
  const isCredit = CREDIT.test(body);
  if (!isRefund && !isDebit && !isCredit) return { verdict: 'rejected', reason: 'not_completed' };
  if (!isRefund && isDebit && isCredit) return { verdict: 'rejected', reason: 'no_direction' };

  const type: CandidateType = isRefund ? 'refund' : isDebit ? 'expense' : 'income';

  let merchant = '';
  const m = MERCHANT.exec(body);
  if (m && !NON_MERCHANTS.test(m[1].trim())) merchant = m[1].trim();

  const ref = REFERENCE.exec(body);
  const reference = ref && /\d/.test(ref[1]) ? ref[1] : undefined;

  const acc = ACCOUNT.exec(body);
  const accountHint = acc ? acc[1] : undefined;

  const posted = localDateTime(postedAtMs, zone);
  let date = posted.date;
  let hasExplicitDate = false;
  const numeric = DATE_NUMERIC.exec(body);
  const textual = DATE_TEXT.exec(body);
  if (numeric) {
    const iso = isoDate(Number(numeric[3]), Number(numeric[2]), Number(numeric[1]));
    if (iso) {
      date = iso;
      hasExplicitDate = true;
    }
  } else if (textual && MONTHS[textual[2].toLowerCase()]) {
    const iso = isoDate(Number(textual[3]), MONTHS[textual[2].toLowerCase()], Number(textual[1]));
    if (iso) {
      date = iso;
      hasExplicitDate = true;
    }
  }

  let time = posted.time;
  const t = TIME.exec(body);
  if (t) {
    let h = Number(t[1]);
    const mins = Number(t[2]);
    const meridiem = t[3]?.toLowerCase();
    if (meridiem === 'pm' && h < 12) h += 12;
    if (meridiem === 'am' && h === 12) h = 0;
    if (h <= 23 && mins <= 59) time = `${String(h).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  // Confidence: a sum of clearly present signals, then capped. Unverified sources cannot score highly.
  let confidence = 0.45; // amount, direction and completion wording are all present here
  if (merchant) confidence += 0.15;
  if (reference) confidence += 0.15;
  if (hasExplicitDate) confidence += 0.05;
  if (accountHint) confidence += 0.05;

  return {
    verdict: 'candidate',
    parsed: {
      type,
      amount: Math.round(amount * 100) / 100,
      merchant,
      date,
      time,
      reference,
      accountHint,
      confidence: Math.round(confidence * 100) / 100,
      hasExplicitDate,
    },
  };
}

/** Caps confidence according to whether the source app's format has been verified on a device. */
export function capConfidence(confidence: number, verified: boolean, hasMerchant: boolean): number {
  let cap = verified ? 0.95 : 0.6;
  if (!hasMerchant) cap = Math.min(cap, 0.6);
  return Math.round(Math.min(confidence, cap) * 100) / 100;
}
