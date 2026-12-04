/**
 * Payment apps the notification listener can be pointed at.
 *
 * `verified` is true only after a real notification from that app has been captured on a device and its
 * wording has been checked against the parser. Nothing is verified yet, so every candidate from every app is
 * marked unverified, its confidence is capped, and it always needs review before it touches a balance.
 *
 * Package names are the Play Store identifiers as published by each app. Confirm them on a device with
 * `adb shell pm list packages | grep -i <name>` before shipping.
 */
export interface PaymentApp {
  packageName: string;
  label: string;
  verified: boolean;
}

export const PAYMENT_APPS: PaymentApp[] = [
  { packageName: 'com.phonepe.app', label: 'PhonePe', verified: false },
  { packageName: 'com.google.android.apps.nbu.paisa.user', label: 'Google Pay', verified: false },
  { packageName: 'net.one97.paytm', label: 'Paytm', verified: false },
  { packageName: 'in.org.npci.upiapp', label: 'BHIM', verified: false },
  { packageName: 'in.amazon.mShop.android.shopping', label: 'Amazon (Amazon Pay)', verified: false },
];

export function findPaymentApp(packageName: string): PaymentApp | undefined {
  return PAYMENT_APPS.find((a) => a.packageName === packageName);
}

/** Android package names: dot-separated segments, each starting with a letter. Length capped at 150. Mirrors Kotlin. */
const PACKAGE_NAME = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/;

export function isValidPackageName(name: string): boolean {
  return name.length <= 150 && PACKAGE_NAME.test(name);
}

/** A built-in app, or a package the user added. User-added apps are never verified. Undefined for an invalid name. */
export function resolvePaymentApp(packageName: string): PaymentApp | undefined {
  const known = findPaymentApp(packageName);
  if (known) return known;
  return isValidPackageName(packageName) ? { packageName, label: packageName, verified: false } : undefined;
}

