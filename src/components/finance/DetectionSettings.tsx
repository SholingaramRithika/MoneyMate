import { useState } from 'react';
import { Fingerprint, ShieldCheck, Smartphone } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useToast } from '../../context/ToastContext';
import { useCandidates } from '../../context/candidatesState';
import { useSecurity } from '../../context/securityState';
import { isNativeApp, PennyPilotNative } from '../../native/bridge';
import { PAYMENT_APPS, isValidPackageName } from '../../native/paymentApps';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import { inputClass, labelClass } from '../ui/styles';
import { cn } from '../../utils/format';

/** Permissions, privacy and app lock. Every control here changes real native state or is clearly unavailable. */
export default function DetectionSettings() {
  const { settings, updateSettings } = useFinance();
  const { accessGranted, refreshAccess, syncNow } = useCandidates();
  const { pinSet, biometricAvailable } = useSecurity();
  const { toast } = useToast();
  const native = isNativeApp();
  const selected = settings.notificationApps ?? [];
  const lock = settings.appLock ?? { pinEnabled: false, biometricEnabled: false, lockAfterSeconds: 60 };
  const [pinDialog, setPinDialog] = useState<null | 'set' | 'change' | 'remove'>(null);

  const toggleApp = async (packageName: string) => {
    const next = selected.includes(packageName) ? selected.filter((p) => p !== packageName) : [...selected, packageName];
    await updateSettings({ ...settings, notificationApps: next });
    if (native) await PennyPilotNative.setMonitoredApps({ packages: next });
  };

  const [customPkg, setCustomPkg] = useState('');
  const [customError, setCustomError] = useState('');
  // Built-in apps first, then any user-added package that is currently selected.
  const allApps = [
    ...PAYMENT_APPS.map((a) => ({ packageName: a.packageName, label: a.label })),
    ...selected.filter((p) => !PAYMENT_APPS.some((b) => b.packageName === p)).map((p) => ({ packageName: p, label: p })),
  ];

  const addCustom = async () => {
    const name = customPkg.trim();
    if (!isValidPackageName(name)) {
      setCustomError('That is not a valid package name. It looks like com.example.app: letters, digits and underscores, separated by dots.');
      return;
    }
    if (selected.includes(name)) {
      setCustomError('That app is already in the list.');
      return;
    }
    setCustomPkg('');
    setCustomError('');
    const next = [...selected, name];
    await updateSettings({ ...settings, notificationApps: next });
    if (native) await PennyPilotNative.setMonitoredApps({ packages: next });
  };

  const removeCustom = async (packageName: string) => {
    const next = selected.filter((p) => p !== packageName);
    await updateSettings({ ...settings, notificationApps: next });
    if (native) await PennyPilotNative.setMonitoredApps({ packages: next });
  };

  const saveLock = async (patch: Partial<NonNullable<typeof settings.appLock>>) => {
    await updateSettings({ ...settings, appLock: { ...lock, ...patch } });
  };

  if (!native) {
    return (
      <div className="rounded-xl border border-dashed border-line-strong p-5 text-sm text-fg-muted">
        <p className="flex items-center gap-2 font-medium text-fg"><Smartphone className="h-4 w-4 text-accent" /> Available in the MoneyMate Android app</p>
        <p className="mt-2">Automatic detection and the PIN or biometric lock need Android features that a web browser does not have. In the web app you can still paste notification text to review it, and everything you record stays on this device.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-surface-2 p-4">
        <p className="text-sm font-medium text-fg">Notification access</p>
        <p className="mt-1 text-sm text-fg-muted">
          {accessGranted === null ? 'Checking…' : accessGranted ? 'On. MoneyMate can read notifications from the apps you select below.' : 'Off. Nothing is being detected.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => PennyPilotNative.openNotificationAccessSettings()}>Open Android notification settings</Button>
          <Button size="sm" variant="secondary" onClick={async () => { await refreshAccess(); const r = await syncNow(); toast(`Checked. ${r.stored} new payment${r.stored === 1 ? '' : 's'} for review.`); }}>Check again</Button>
        </div>
        <p className="mt-3 text-xs text-fg-muted">To stop detection, turn MoneyMate off in Android's notification access list. You can also clear the apps below.</p>
      </div>

      <div className="rounded-xl border border-line p-4">
        <p className="text-sm font-medium text-fg">Set up notification access</p>
        <p className="mt-1 text-xs text-fg-muted">
          Android needs notification access for MoneyMate, and the phone must not close MoneyMate in the background. Menu names differ between phone models and Android versions, so use the names shown on your screen.
        </p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-fg-muted">
          <li>Tap <span className="font-medium text-fg">Open Android notification settings</span> above. Find MoneyMate, turn it on, and confirm if asked.</li>
          <li>Realme phones: if you cannot find it, look under Settings, then Apps or Apps &amp; notifications, then Special app access or Notification access. The path depends on your version.</li>
          <li>Keep MoneyMate running. Open Settings, then Battery, find MoneyMate under app battery management, and choose Don't optimise or Unrestricted.</li>
          <li>Allow background activity. Open Settings, then Apps, then App management, then MoneyMate, and turn on Auto-launch and Allow background activity where those options exist.</li>
          <li>Optional: in the recent apps screen, lock MoneyMate so the system does not clear it when you close other apps.</li>
          <li>Test it. Make a small payment in a selected app, then tap Check again above. The payment appears in Review. Nothing is recorded until you approve it.</li>
        </ol>
        <p className="mt-3 text-xs text-fg-muted">
          These steps follow general Android and Realme conventions and have not yet been checked on a Realme device. If a step does not match your phone, note the name shown on your screen.
        </p>
      </div>

      <div>
        <p className="text-sm font-medium text-fg">Payment apps to read</p>
        <p className="mt-1 text-xs text-fg-muted">Nothing is read until you select an app. Each app's notification wording has not yet been checked on a device, so every detection is marked "Format not verified" and needs your approval.</p>
        <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
          {allApps.map((app) => {
            const custom = !PAYMENT_APPS.some((b) => b.packageName === app.packageName);
            return (
              <li key={app.packageName} className="flex items-center justify-between gap-3 px-4 py-3">
                <label className="flex min-w-0 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[var(--accent)]"
                    checked={selected.includes(app.packageName)}
                    onChange={() => toggleApp(app.packageName)}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-fg">{app.label}</span>
                    <span className="block truncate text-xs text-fg-muted">{app.packageName}</span>
                  </span>
                </label>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="rounded-md bg-warning/10 px-2 py-0.5 text-xs text-warning">Not verified</span>
                  {custom && (
                    <button type="button" onClick={() => removeCustom(app.packageName)} className="text-xs font-medium text-danger hover:underline">
                      Remove
                    </button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 space-y-2">
          <label htmlFor="custom-app" className={labelClass}>Add another app by package name</label>
          <div className="flex flex-wrap gap-2">
            <input
              id="custom-app"
              className={cn(inputClass, 'max-w-sm flex-1')}
              placeholder="com.example.bank"
              value={customPkg}
              onChange={(e) => { setCustomPkg(e.target.value); setCustomError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') void addCustom(); }}
              aria-describedby="custom-app-hint"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
            <Button size="md" variant="secondary" onClick={() => void addCustom()}>Add app</Button>
          </div>
          <p id="custom-app-hint" className="text-xs text-fg-muted">
            Only add apps you use. The package name is shown in Android's App info screen. Notifications from an app you add are never verified.
          </p>
          {customError && <p role="alert" className="text-xs text-danger">{customError}</p>}
        </div>
      </div>

      <div className="space-y-2 text-sm text-fg-muted">
        <p className="flex items-center gap-2 font-medium text-fg"><ShieldCheck className="h-4 w-4 text-accent" /> What MoneyMate does with notifications</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Reads notifications only from apps you selected above. Other apps' notifications are dropped without being read.</li>
          <li>Looks only for completed payments. Failed, pending, offer, request and one-time-password messages are discarded.</li>
          <li>Keeps only the parsed fields (amount, payee, date, time, reference). The original notification text is not saved.</li>
          <li>Never changes your balance until you approve a payment in Review.</li>
          <li>Never reads banking app databases, passwords, PINs or OTPs, and does not send anything to a server.</li>
        </ul>
      </div>

      <div className="border-t border-line pt-6">
        <p className="flex items-center gap-2 text-sm font-medium text-fg"><Fingerprint className="h-4 w-4 text-accent" /> App lock</p>
        {!pinSet ? (
          <div className="mt-3 space-y-3">
            <p className="text-sm text-fg-muted">Protect your finances with a 4 to 6 digit PIN. The PIN is stored as a salted hash in Android's encrypted storage, never in plain text.</p>
            <Button size="sm" onClick={() => setPinDialog('set')}>Set a PIN</Button>
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            <Toggle
              label="Require biometrics to unlock"
              hint={biometricAvailable ? 'Fingerprint or face, with your PIN as the fallback.' : 'No fingerprint or face is enrolled on this device.'}
              checked={lock.biometricEnabled}
              disabled={!biometricAvailable}
              onChange={(v) => saveLock({ biometricEnabled: v })}
            />
            <div>
              <label htmlFor="lock-timeout" className={labelClass}>Lock after the app is in the background for</label>
              <select id="lock-timeout" className={cn(inputClass, 'max-w-xs')} value={lock.lockAfterSeconds} onChange={(e) => saveLock({ lockAfterSeconds: Number(e.target.value) })}>
                <option value={0}>Immediately</option>
                <option value={30}>30 seconds</option>
                <option value={120}>2 minutes</option>
                <option value={600}>10 minutes</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setPinDialog('change')}>Change PIN</Button>
              <Button size="sm" variant="danger" onClick={() => setPinDialog('remove')}>Remove PIN</Button>
            </div>
          </div>
        )}
        <p className="mt-4 text-xs text-fg-muted">Lock applies when the app opens and after the timeout. Five wrong PIN attempts cause a 30-second lockout.</p>
      </div>

      {pinDialog && (
        <PinDialog
          mode={pinDialog}
          onClose={() => setPinDialog(null)}
          onDone={async (message, patch) => {
            await saveLock(patch);
            toast(message);
            setPinDialog(null);
          }}
          currentLock={lock}
        />
      )}
    </div>
  );
}

function Toggle({ label, hint, checked, disabled, onChange }: { label: string; hint: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-fg">{label}</p>
        <p className="text-xs text-fg-muted">{hint}</p>
      </div>
      <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className={cn('relative mt-1 h-6 w-11 shrink-0 rounded-full transition disabled:opacity-40', checked ? 'bg-accent' : 'bg-line-strong')}>
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition', checked ? 'left-5.5' : 'left-0.5')} />
      </button>
    </div>
  );
}

function PinDialog({ mode, onClose, onDone, currentLock }: {
  mode: 'set' | 'change' | 'remove';
  onClose: () => void;
  onDone: (message: string, patch: Partial<NonNullable<import('../../types').Settings['appLock']>>) => Promise<void>;
  currentLock: NonNullable<import('../../types').Settings['appLock']>;
}) {
  const [current, setCurrent] = useState('');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const digits = /^\d{4,6}$/;

  const submit = async () => {
    setError('');
    if (mode === 'remove') {
      if (!digits.test(current)) return setError('Enter your current PIN.');
      setBusy(true);
      const r = await PennyPilotNative.pinClear({ pin: current });
      setBusy(false);
      if (!r.ok) return setError(r.reason ?? 'That PIN is not correct.');
      return onDone('PIN removed', { pinEnabled: false, biometricEnabled: false });
    }
    if (mode === 'change' && !digits.test(current)) return setError('Enter your current PIN.');
    if (!digits.test(pin)) return setError('Use 4 to 6 digits.');
    if (pin !== confirm) return setError('The two PINs do not match.');
    if (/^(\d)\1+$/.test(pin) || pin === '1234' || pin === '0000') return setError('Choose a less obvious PIN.');
    setBusy(true);
    const r = await PennyPilotNative.pinSet({ pin, currentPin: mode === 'change' ? current : undefined });
    setBusy(false);
    if (!r.ok) return setError(r.reason ?? 'The PIN could not be saved.');
    return onDone(mode === 'set' ? 'App lock is on' : 'PIN changed', { pinEnabled: true, lockAfterSeconds: currentLock.lockAfterSeconds });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={mode === 'set' ? 'Set a PIN' : mode === 'change' ? 'Change PIN' : 'Remove PIN'}
      size="sm"
      footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Confirm'}</Button></div>}
    >
      <div className="space-y-4">
        {(mode === 'change' || mode === 'remove') && (
          <div><label htmlFor="pin-current" className={labelClass}>Current PIN</label><input id="pin-current" type="password" inputMode="numeric" autoComplete="off" className={inputClass} value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
        )}
        {mode !== 'remove' && (
          <>
            <div><label htmlFor="pin-new" className={labelClass}>New PIN (4 to 6 digits)</label><input id="pin-new" type="password" inputMode="numeric" autoComplete="off" className={inputClass} value={pin} onChange={(e) => setPin(e.target.value)} /></div>
            <div><label htmlFor="pin-confirm" className={labelClass}>Confirm PIN</label><input id="pin-confirm" type="password" inputMode="numeric" autoComplete="off" className={inputClass} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
          </>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    </Modal>
  );
}
