import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Download, Monitor, Moon, Sun, Trash2, FileUp, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import AccountsManager from '../components/finance/AccountsManager';
import DetectionSettings from '../components/finance/DetectionSettings';
import { buildExportCsv } from '../utils/csv';
import { downloadText } from '../utils/download';
import { parseBackup, restoreBackup } from '../utils/restore';
import { useFinance } from '../context/FinanceContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import type { Settings as AppSettings, ThemeMode } from '../types';
import { CURRENCIES } from '../utils/constants';
import { cn, formatMoney } from '../utils/format';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Panel from '../components/ui/Panel';
import SegmentedControl from '../components/ui/SegmentedControl';
import { inputClass, labelClass } from '../components/ui/styles';

const THEME_OPTIONS = [
  { value: 'light' as ThemeMode, label: 'Light', icon: Sun },
  { value: 'dark' as ThemeMode, label: 'Dark', icon: Moon },
  { value: 'system' as ThemeMode, label: 'System', icon: Monitor },
];

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <Panel title={title} subtitle={description}>
      {children}
    </Panel>
  );
}

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {description && <p className="mt-0.5 text-xs text-fg-muted">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200', checked ? 'bg-accent' : 'bg-fg-muted/35')}
      >
        <span className={cn('inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200', checked ? 'translate-x-5' : 'translate-x-0.5')} />
      </button>
    </div>
  );
}

function ProfileSection({ displayName, onSave }: { displayName: string; onSave: (name: string) => void }) {
  const [name, setName] = useState(displayName);
  useEffect(() => setName(displayName), [displayName]);
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || 'M';
  return (
    <Panel title="Profile" subtitle="Used for your greeting. Stays on this device.">
      <form
        className="flex flex-col gap-4 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(name.trim().slice(0, 40));
        }}
      >
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl emerald-gradient text-lg font-semibold text-white shadow-glow ring-2 ring-gold/40">{initials}</span>
        </div>
        <div className="min-w-0 flex-1">
          <label htmlFor="display-name" className={labelClass}>Your name</label>
          <input id="display-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. Aarav" className={inputClass} />
        </div>
        <Button type="submit" disabled={name.trim() === displayName.trim()}>Save name</Button>
      </form>
    </Panel>
  );
}

export default function SettingsPage() {
  const { settings, updateSettings, transactions, categories, goals, accounts, recurring, resetAllData } = useFinance();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [dailyBudget, setDailyBudget] = useState(settings.dailyBudget?.toString() || '');
  const [monthlyBudget, setMonthlyBudget] = useState(settings.monthlyBudget?.toString() || '');
  const [adaptive, setAdaptive] = useState(!!settings.adaptiveDaily);
  const [warning, setWarning] = useState(settings.alertThresholds?.warning?.toString() || '75');
  const [critical, setCritical] = useState(settings.alertThresholds?.critical?.toString() || '90');
  const [error, setError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const restoreRef = useRef<HTMLInputElement>(null);

  // Keep the form in step if settings change elsewhere (for example, a budget set from the Budgets page).
  useEffect(() => {
    setDailyBudget(settings.dailyBudget?.toString() || '');
    setMonthlyBudget(settings.monthlyBudget?.toString() || '');
    setAdaptive(!!settings.adaptiveDaily);
    setWarning(settings.alertThresholds?.warning?.toString() || '75');
    setCritical(settings.alertThresholds?.critical?.toString() || '90');
  }, [settings]);

  const handleSaveBudgets = async (e: FormEvent) => {
    e.preventDefault();
    const w = parseFloat(warning);
    const c = parseFloat(critical);
    if (Number.isNaN(w) || Number.isNaN(c) || w <= 0 || c > 100 || w >= c) {
      setError('Alert thresholds must be between 1 and 100, and the warning must be lower than the critical level.');
      return;
    }
    setError('');
    const next: AppSettings = {
      ...settings,
      dailyBudget: dailyBudget ? parseFloat(dailyBudget) : undefined,
      monthlyBudget: monthlyBudget ? parseFloat(monthlyBudget) : undefined,
      adaptiveDaily: adaptive,
      alertThresholds: { warning: w, critical: c },
    };
    try {
      await updateSettings(next);
      toast('Budget and alert settings saved');
    } catch {
      toast('Could not save settings.', 'error');
    }
  };

  const handleCurrency = async (code: string) => {
    try {
      await updateSettings({ ...settings, currency: code });
      toast(`Currency set to ${code}`);
    } catch {
      toast('Could not change currency.', 'error');
    }
  };

  const exportData = () => {
    const payload = {
      app: 'PennyPilot',
      version: 2,
      exportedAt: new Date().toISOString(),
      settings,
      categories,
      transactions,
      goals,
      accounts,
      recurring,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smartspend-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Data exported');
  };

  const handleReset = async () => {
    try {
      await resetAllData();
      toast('All data has been reset');
    } catch {
      toast('Could not reset data.', 'error');
    } finally {
      setConfirmReset(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-fg-muted">Preferences and data</p>
        <h2 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">Settings</h2>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ProfileSection displayName={settings.displayName ?? ''} onSave={async (name) => {
          try {
            await updateSettings({ ...settings, displayName: name || undefined });
            toast(name ? 'Profile saved' : 'Name removed');
          } catch {
            toast('Could not save profile.', 'error');
          }
        }} />
        <Section title="Appearance" description="Choose how MoneyMate looks. System follows your device.">
          <SegmentedControl
            label="Theme"
            fullWidth
            value={theme}
            onChange={setTheme}
            options={THEME_OPTIONS.map(({ value, label, icon }) => ({ value, label, icon }))}
          />
        </Section>

        <Section title="Currency" description="Used for every amount in the app. Existing amounts keep their values.">
          <div className="space-y-3">
            <label htmlFor="currency" className={labelClass}>
              Display currency
            </label>
            <select id="currency" value={settings.currency} onChange={(e) => handleCurrency(e.target.value)} className={inputClass}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-fg-muted">
              Preview: <span className="font-medium text-fg tabular-nums">{formatMoney(12345.5, settings.currency)}</span>
            </p>
          </div>
        </Section>

        <Section title="Budgets and alerts" description="Daily and monthly limits, plus when warnings appear.">
          <form onSubmit={handleSaveBudgets} className="space-y-5" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="daily-budget" className={labelClass}>
                  Daily budget
                </label>
                <input id="daily-budget" inputMode="decimal" value={dailyBudget} onChange={(e) => setDailyBudget(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="Not set" className={inputClass} />
              </div>
              <div>
                <label htmlFor="monthly-budget-settings" className={labelClass}>
                  Monthly budget
                </label>
                <input id="monthly-budget-settings" inputMode="decimal" value={monthlyBudget} onChange={(e) => setMonthlyBudget(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="Not set" className={inputClass} />
              </div>
            </div>

            <Toggle checked={adaptive} onChange={setAdaptive} label="Adaptive daily budget" description="Adjust the daily allowance based on how you have been spending." />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="warning-threshold" className={labelClass}>
                  Warning at (%)
                </label>
                <input id="warning-threshold" inputMode="numeric" value={warning} onChange={(e) => setWarning(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="critical-threshold" className={labelClass}>
                  Critical at (%)
                </label>
                <input id="critical-threshold" inputMode="numeric" value={critical} onChange={(e) => setCritical(e.target.value)} className={inputClass} />
              </div>
            </div>

            {error && <p className="text-sm text-danger">{error}</p>}

            <div className="flex justify-end">
              <Button type="submit">Save changes</Button>
            </div>
          </form>
        </Section>

        <div id="detection" className="scroll-mt-24">
          <Section title="Automatic detection and security" description="Choose which payment apps MoneyMate may read, see what it does with them, and protect the app with a PIN or biometrics.">
            <DetectionSettings />
          </Section>
        </div>

        <Section title="Accounts" description="Track balances per account. Transfers move money between your own accounts and are never counted as spending.">
          <AccountsManager />
        </Section>

        <Section title="Data management" description="Your data stays in this browser. Export a backup or reset the app.">
          <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Transactions', value: transactions.length },
              { label: 'Categories', value: categories.length },
              { label: 'Goals', value: goals.length },
              { label: 'Currency', value: settings.currency },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-line bg-surface-2 px-3.5 py-3">
                <dt className="text-xs text-fg-muted">{item.label}</dt>
                <dd className="mt-0.5 text-base font-semibold tabular-nums">{item.value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
            <Button variant="secondary" onClick={() => {
              downloadText(`moneymate-transactions-${new Date().toISOString().slice(0, 10)}.csv`, buildExportCsv(transactions, categories, accounts), 'text/csv');
              toast('Transactions exported as CSV');
            }} icon={<Download className="h-4 w-4" />}>
              Export CSV
            </Button>
            <Link to="/import" className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-fg hover:bg-line/40"><FileUp className="h-4 w-4" /> Import CSV</Link>
            <Button variant="secondary" onClick={exportData} icon={<Download className="h-4 w-4" />}>
              Export as JSON
            </Button>
            <Button variant="secondary" onClick={() => restoreRef.current?.click()} icon={<Upload className="h-4 w-4" />}>
              Restore backup
            </Button>
            <input
              ref={restoreRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try {
                  await restoreBackup(parseBackup(await file.text()));
                  window.location.assign('/');
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'That backup could not be restored.', 'error');
                }
              }}
            />
            <Button variant="danger" onClick={() => setConfirmReset(true)} icon={<Trash2 className="h-4 w-4" />}>
              Reset all data
            </Button>
          </div>
        </Section>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all data?"
        message="This deletes every transaction, goal, budget and category, and restores the default categories. Export a backup first if you want to keep your data. This cannot be undone."
        confirmLabel="Reset everything"
        onCancel={() => setConfirmReset(false)}
        onConfirm={handleReset}
      />
    </div>
  );
}
