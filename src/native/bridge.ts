import { Capacitor, registerPlugin } from '@capacitor/core';

/*
 * Typed bridge to the Kotlin plugin "PennyPilotNative" (android/app/.../plugin/PennyPilotNativePlugin.kt).
 * In a browser every method resolves to a safe "not available" value, so the PWA keeps working unchanged.
 */

export interface NativeDetection {
  id: string;
  packageName: string;
  sourceLabel: string;
  verified: boolean;
  type: 'expense' | 'income' | 'refund';
  amount: number;
  merchant: string;
  date: string;
  time: string;
  reference?: string;
  accountHint?: string;
  confidence: number;
  detectedAt: string;
}

export interface PennyPilotNativePlugin {
  getNotificationAccess(): Promise<{ granted: boolean }>;
  openNotificationAccessSettings(): Promise<void>;
  setMonitoredApps(options: { packages: string[] }): Promise<void>;
  readPendingDetections(): Promise<{ records: NativeDetection[] }>;
  ackPendingDetections(options: { ids: string[] }): Promise<void>;
  biometricAvailable(): Promise<{ available: boolean; reason?: string }>;
  biometricPrompt(options: { title: string; subtitle?: string }): Promise<{ success: boolean; cancelled?: boolean }>;
  pinStatus(): Promise<{ set: boolean; lockedUntil: number }>;
  pinSet(options: { pin: string; currentPin?: string }): Promise<{ ok: boolean; reason?: string }>;
  pinVerify(options: { pin: string }): Promise<{ ok: boolean; lockedUntil: number; attemptsLeft: number }>;
  pinClear(options: { pin: string }): Promise<{ ok: boolean; reason?: string }>;
}

const unavailable = { granted: false };

/** Used in the browser. Nothing is read, nothing is stored, and the lock features report unavailable. */
const webFallback: PennyPilotNativePlugin = {
  getNotificationAccess: async () => unavailable,
  openNotificationAccessSettings: async () => {},
  setMonitoredApps: async () => {},
  readPendingDetections: async () => ({ records: [] }),
  ackPendingDetections: async () => {},
  biometricAvailable: async () => ({ available: false, reason: 'Available in the Android app only' }),
  biometricPrompt: async () => ({ success: false }),
  pinStatus: async () => ({ set: false, lockedUntil: 0 }),
  pinSet: async () => ({ ok: false, reason: 'Available in the Android app only' }),
  pinVerify: async () => ({ ok: false, lockedUntil: 0, attemptsLeft: 0 }),
  pinClear: async () => ({ ok: false, reason: 'Available in the Android app only' }),
};

export const PennyPilotNative = registerPlugin<PennyPilotNativePlugin>('PennyPilotNative', {
  web: () => webFallback,
});

export const isNativeApp = (): boolean => Capacitor.isNativePlatform();
