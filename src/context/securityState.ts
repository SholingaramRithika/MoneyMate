import { createContext, useContext } from 'react';

export interface SecurityValue {
  /** True while the lock is being requested but the native unlock methods have not been read yet. Shows a blank cover. */
  checking: boolean;
  locked: boolean;
  pinSet: boolean;
  biometricAvailable: boolean;
  unlockWithBiometric: () => Promise<boolean>;
  unlockWithPin: (pin: string) => Promise<{ ok: boolean; message?: string }>;
}

export const SecurityContext = createContext<SecurityValue | undefined>(undefined);

export function useSecurity(): SecurityValue {
  const ctx = useContext(SecurityContext);
  if (!ctx) throw new Error('useSecurity must be used inside SecurityProvider');
  return ctx;
}
