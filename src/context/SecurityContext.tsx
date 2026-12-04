import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFinance } from './FinanceContext';
import { SecurityContext, type SecurityValue } from './securityState';
import { isNativeApp, PennyPilotNative } from '../native/bridge';
import { onAppActiveChange } from '../native/lifecycle';

/** 'unset' = decided by the settings at start-up; 'locked' / 'unlocked' = set by an event since then. */
type LockOverride = 'unset' | 'locked' | 'unlocked';

/**
 * Locks the app on cold start and after it has been in the background longer than the chosen timeout.
 * Only applies on Android, where the PIN is stored in Android's encrypted storage. In a browser it stays unlocked.
 */
export function SecurityProvider({ children }: { children: ReactNode }) {
  const { settings } = useFinance();
  const lock = settings.appLock;
  const lockEnabled = isNativeApp() && !!lock && (lock.pinEnabled || lock.biometricEnabled);
  const [override, setOverride] = useState<LockOverride>('unset');
  const [pinSet, setPinSet] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [statusLoaded, setStatusLoaded] = useState(false);
  // Lock is only shown when there is a way to unlock. Otherwise a stale setting could lock the user out for good.
  const lockRequested = override === 'locked' || (override === 'unset' && lockEnabled);
  const checking = lockRequested && !statusLoaded;
  const locked = lockRequested && statusLoaded && (pinSet || biometricAvailable);
  const backgroundedAt = useRef<number | null>(null);

  useEffect(() => {
    if (!isNativeApp()) return;
    void (async () => {
      const [status, bio] = await Promise.all([PennyPilotNative.pinStatus(), PennyPilotNative.biometricAvailable()]);
      setPinSet(status.set);
      setBiometricAvailable(bio.available);
      setStatusLoaded(true);
    })();
  }, []);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    void onAppActiveChange((active) => {
      if (!active) {
        backgroundedAt.current = Date.now();
        return;
      }
      const since = backgroundedAt.current;
      backgroundedAt.current = null;
      if (lockEnabled && since !== null && Date.now() - since >= (lock?.lockAfterSeconds ?? 0) * 1000) {
        setOverride('locked');
      }
    }).then((u) => (unsubscribe = u));
    return () => unsubscribe?.();
  }, [lockEnabled, lock?.lockAfterSeconds]);

  const unlockWithBiometric = useCallback(async () => {
    const result = await PennyPilotNative.biometricPrompt({ title: 'Unlock MoneyMate', subtitle: 'Confirm it is you' });
    if (result.success) setOverride('unlocked');
    return result.success;
  }, []);

  const unlockWithPin = useCallback(async (pin: string) => {
    const res = await PennyPilotNative.pinVerify({ pin });
    if (res.ok) {
      setOverride('unlocked');
      return { ok: true };
    }
    if (res.lockedUntil > Date.now()) {
      const secs = Math.ceil((res.lockedUntil - Date.now()) / 1000);
      return { ok: false, message: `Too many attempts. Try again in ${secs} seconds.` };
    }
    return { ok: false, message: `Incorrect PIN. ${res.attemptsLeft} attempt${res.attemptsLeft === 1 ? '' : 's'} left before a short lockout.` };
  }, []);

  const value = useMemo<SecurityValue>(
    () => ({ checking, locked, pinSet, biometricAvailable, unlockWithBiometric, unlockWithPin }),
    [checking, locked, pinSet, biometricAvailable, unlockWithBiometric, unlockWithPin],
  );
  return <SecurityContext.Provider value={value}>{children}</SecurityContext.Provider>;
}
