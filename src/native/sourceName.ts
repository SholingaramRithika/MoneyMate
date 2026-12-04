import type { TransactionCandidate } from './candidates';
import { findPaymentApp } from './paymentApps';

/** Display name of the app a candidate came from, or 'Pasted text' for manually entered notifications. */
export function sourceName(c: TransactionCandidate): string {
  if (c.sourcePackage === 'manual') return 'Pasted text';
  return findPaymentApp(c.sourcePackage)?.label ?? c.sourceLabel;
}
