import { useState } from 'react';
import { Fingerprint, Delete } from 'lucide-react';
import { useSecurity } from '../context/securityState';
import { Logo } from './Logo';
import { cn } from '../utils/format';

/** Full-screen lock shown on cold start and after the timeout. Biometric first when enabled, PIN always available. */
export default function LockScreen() {
  const { pinSet, biometricAvailable, unlockWithBiometric, unlockWithPin } = useSecurity();
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const press = (digit: string) => {
    if (pin.length >= 6) return;
    setPin((p) => p + digit);
    setMessage('');
  };

  const submit = async (value: string) => {
    if (value.length < 4 || busy) return;
    setBusy(true);
    const res = await unlockWithPin(value);
    setBusy(false);
    if (!res.ok) {
      setMessage(res.message ?? 'Incorrect PIN');
      setPin('');
    }
  };

  const tryBiometric = async () => {
    setBusy(true);
    const ok = await unlockWithBiometric();
    setBusy(false);
    if (!ok) setMessage('Biometric unlock was cancelled. Enter your PIN to continue.');
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'];

  return (
    <div role="dialog" aria-modal="true" aria-label="MoneyMate is locked" className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-canvas px-6 py-10 text-fg">
      <Logo className="h-14 w-14 rounded-2xl [&>svg]:h-7 [&>svg]:w-7" />
      <h1 className="mt-5 text-xl font-semibold">MoneyMate is locked</h1>
      <p className="mt-1 text-sm text-fg-muted">{pinSet ? 'Enter your PIN to continue.' : 'Unlock with your fingerprint or face.'}</p>

      <div className="mt-8 flex h-4 items-center gap-3" aria-label={`${pin.length} digits entered`}>
        {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
          <span key={i} className={cn('h-3.5 w-3.5 rounded-full border-2 border-line-strong transition', i < pin.length && 'border-accent bg-accent')} />
        ))}
      </div>
      <p role="alert" className="mt-4 min-h-10 max-w-xs text-center text-sm text-danger">{message}</p>

      {pinSet && (
        <div className="grid w-full max-w-[280px] grid-cols-3 gap-3" role="group" aria-label="PIN keypad">
          {keys.map((k) => {
            if (k === 'bio') {
              return (
                <button key={k} type="button" disabled={!biometricAvailable || busy} onClick={tryBiometric} aria-label="Use fingerprint or face"
                  className="flex h-16 items-center justify-center rounded-2xl text-accent disabled:opacity-30">
                  <Fingerprint className="h-7 w-7" />
                </button>
              );
            }
            if (k === 'del') {
              return (
                <button key={k} type="button" aria-label="Delete last digit" onClick={() => setPin((p) => p.slice(0, -1))}
                  className="flex h-16 items-center justify-center rounded-2xl text-fg-muted hover:bg-surface-2">
                  <Delete className="h-6 w-6" />
                </button>
              );
            }
            return (
              <button key={k} type="button" onClick={() => press(k)} disabled={busy}
                className="h-16 rounded-2xl border border-line bg-surface text-2xl font-medium hover:bg-surface-2 disabled:opacity-50">
                {k}
              </button>
            );
          })}
        </div>
      )}
      {pinSet && (
        <button type="button" onClick={() => submit(pin)} disabled={pin.length < 4 || busy}
          className="action-gradient mt-6 rounded-xl px-6 py-2.5 text-sm font-semibold text-accent-fg shadow-glow disabled:opacity-40">
          Unlock
        </button>
      )}
      {!pinSet && biometricAvailable && (
        <button type="button" onClick={tryBiometric} disabled={busy} className="action-gradient mt-6 rounded-xl px-6 py-2.5 text-sm font-semibold text-accent-fg shadow-glow">
          Unlock with biometrics
        </button>
      )}
    </div>
  );
}
