import { format, parseISO } from 'date-fns';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

const localeFor = (currency: string) => (currency === 'INR' ? 'en-IN' : 'en-US');

/** Money with the user's currency. `compact` is for axis labels and tight spaces. */
export function formatMoney(value: number, currency = 'INR', opts?: { compact?: boolean }): string {
  if (opts?.compact) {
    return new Intl.NumberFormat(localeFor(currency), {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value);
  }
  return new Intl.NumberFormat(localeFor(currency), { style: 'currency', currency }).format(value);
}

export function currencySymbol(currency = 'INR'): string {
  const part = new Intl.NumberFormat(localeFor(currency), { style: 'currency', currency })
    .formatToParts(0)
    .find((p) => p.type === 'currency');
  return part?.value ?? currency;
}

export function formatSignedPercent(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
}

export function formatPercent(value: number, digits = 0): string {
  return `${value.toFixed(digits)}%`;
}

export function formatDate(iso: string): string {
  return format(parseISO(iso), 'd MMM yyyy');
}

export function formatShortDate(iso: string): string {
  return format(parseISO(iso), 'd MMM');
}

export function toDisplayTime(hhmm: string): string {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h || 0, m || 0, 0, 0);
  return format(d, 'h:mm a');
}

/** Parses a typed amount such as "1,250.50". Returns null when the text is not a plain positive or zero number. */
export function parseAmount(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, '').replace(/[₹$€£¥]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}
