import { useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Smartphone, Upload } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import { CURRENCIES } from '../utils/constants';
import { getCategoryIcon } from '../utils/categoryMeta';
import { cn, parseAmount } from '../utils/format';
import { parseBackup, restoreBackup } from '../utils/restore';
import Button from '../components/ui/Button';
import Panel from '../components/ui/Panel';
import { inputClass, labelClass } from '../components/ui/styles';
import { Logo } from '../components/Logo';

type Step = 'restore' | 'profile' | 'balance' | 'budget' | 'categories' | 'tracking' | 'done';

const STEP_ORDER: Step[] = ['profile', 'balance', 'budget', 'categories', 'tracking', 'done'];

/** Guided setup. Optional steps can be skipped; the app works fully without them. */
export default function Onboarding() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { categories, settings, completeOnboarding } = useFinance();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>(params.get('restore') === '1' ? 'restore' : 'profile');
  const [name, setName] = useState(settings.displayName ?? '');
  const [currency, setCurrency] = useState(settings.currency || 'INR');
  const [accountName, setAccountName] = useState('Main account');
  const [startingBalance, setStartingBalance] = useState('0');
  const [income, setIncome] = useState(settings.expectedMonthlyIncome ? String(settings.expectedMonthlyIncome) : '');
  const [budget, setBudget] = useState(settings.monthlyBudget ? String(settings.monthlyBudget) : '');
  const expenseCategories = useMemo(() => categories.filter((c) => c.kind !== 'income'), [categories]);
  const [picked, setPicked] = useState<string[]>(() => expenseCategories.map((c) => c.id));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [restoreError, setRestoreError] = useState('');

  const index = STEP_ORDER.indexOf(step);
  const go = (s: Step) => { setError(''); setStep(s); };
  const next = () => go(STEP_ORDER[Math.min(index + 1, STEP_ORDER.length - 1)]);
  const back = () => (index > 0 ? go(STEP_ORDER[index - 1]) : navigate('/welcome'));

  const validate = (): string => {
    if (step === 'profile' && !name.trim()) return 'Tell us what to call you.';
    if (step === 'balance') {
      if (!accountName.trim()) return 'Name the account, such as "Main account".';
      if (parseAmount(startingBalance) === null) return 'Enter the balance as a number, for example 25000 or 0.';
      if (income && parseAmount(income) === null) return 'Enter income as a number, or leave it empty.';
    }
    if (step === 'budget' && budget && (parseAmount(budget) === null || Number(budget) <= 0)) return 'Enter a budget greater than zero, or skip this step.';
    return '';
  };

  const onNext = () => {
    const message = validate();
    if (message) return setError(message);
    next();
  };

  const finish = async () => {
    setSaving(true);
    try {
      const starting = parseAmount(startingBalance) ?? 0;
      await completeOnboarding({
        displayName: name,
        accountName,
        currency,
        startingBalance: starting,
        expectedMonthlyIncome: income ? Number(income) : undefined,
        monthlyBudget: budget ? Number(budget) : undefined,
        quickCategoryIds: picked,
      });
      navigate('/', { replace: true });
    } catch {
      toast('Could not save your setup. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const onRestore = async (file: File | undefined) => {
    if (!file) return;
    setRestoreError('');
    try {
      await restoreBackup(parseBackup(await file.text()));
      window.location.assign('/');
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'That backup could not be restored.');
    }
  };

  const togglePick = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className="relative min-h-dvh overflow-hidden bg-canvas px-4 py-6 text-fg sm:px-6 sm:py-10">
      <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-accent/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-gold/15 blur-3xl" />
      <div className="relative mx-auto max-w-xl">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5"><Logo /><span className="font-semibold tracking-tight">MoneyMate</span></div>
          {step !== 'restore' && step !== 'done' && (
            <span className="text-xs font-medium text-fg-muted">Step {index + 1} of {STEP_ORDER.length - 1}</span>
          )}
        </div>

        {step !== 'done' && step !== 'restore' && (
          <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div className="action-gradient h-full rounded-full transition-all duration-500" style={{ width: `${((index + 1) / (STEP_ORDER.length - 1)) * 100}%` }} />
          </div>
        )}

        <Panel padded>
          {step === 'restore' && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-semibold">Restore your data</h1>
                <p className="mt-1 text-sm text-fg-muted">Choose a MoneyMate, PennyPilot or SmartSpend backup (.json). It replaces the data on this device.</p>
              </div>
              <Button onClick={() => fileRef.current?.click()} icon={<Upload className="h-4 w-4" />}>Choose backup file</Button>
              <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => onRestore(e.target.files?.[0])} />
              {restoreError && <p role="alert" className="text-sm text-danger">{restoreError}</p>}
              <button type="button" onClick={() => go('profile')} className="text-sm font-medium text-accent hover:underline">Start fresh instead</button>
            </div>
          )}

          {step === 'profile' && (
            <div className="space-y-5">
              <StepHead title="Welcome. Let's set you up." text="This takes about a minute. Every step after this one can be skipped or changed later in Settings." />
              <div>
                <label htmlFor="ob-name" className={labelClass}>Your name</label>
                <input id="ob-name" className={inputClass} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="e.g. Asha" autoFocus />
              </div>
              <div>
                <label htmlFor="ob-currency" className={labelClass}>Currency</label>
                <select id="ob-currency" className={inputClass} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
              </div>
            </div>
          )}

          {step === 'balance' && (
            <div className="space-y-5">
              <StepHead title="Where your money is" text="Enter the balance you have today. MoneyMate calculates the tracked balance from this figure and what you record afterwards. It is not a live bank balance." />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ob-acc" className={labelClass}>Account name</label>
                  <input id="ob-acc" className={inputClass} value={accountName} maxLength={40} onChange={(e) => setAccountName(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="ob-bal" className={labelClass}>Balance today</label>
                  <input id="ob-bal" inputMode="decimal" className={inputClass} value={startingBalance} onChange={(e) => setStartingBalance(e.target.value)} />
                </div>
              </div>
              <div>
                <label htmlFor="ob-income" className={labelClass}>Monthly income <span className="normal-case tracking-normal text-fg-muted/70">(optional)</span></label>
                <input id="ob-income" inputMode="decimal" className={inputClass} value={income} onChange={(e) => setIncome(e.target.value)} placeholder="e.g. 60000" />
              </div>
            </div>
          )}

          {step === 'budget' && (
            <div className="space-y-5">
              <StepHead title="A monthly spending budget" text="Set a total you want to stay within each month. You can add category budgets later on the Budgets page." />
              <div>
                <label htmlFor="ob-budget" className={labelClass}>Monthly budget</label>
                <input id="ob-budget" inputMode="decimal" className={inputClass} value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="e.g. 30000" />
              </div>
              {income && budget && Number(budget) > Number(income) && (
                <p className="rounded-xl bg-warning/10 p-3 text-sm text-fg">Your budget is higher than your income. That is allowed, but it means spending more than you earn.</p>
              )}
            </div>
          )}

          {step === 'categories' && (
            <div className="space-y-5">
              <StepHead title="Categories you use most" text="These appear first when you add a transaction. Every category stays available." />
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Preferred categories">
                {expenseCategories.map((c) => {
                  const Icon = getCategoryIcon(c.icon);
                  const on = picked.includes(c.id);
                  return (
                    <button key={c.id} type="button" aria-pressed={on} onClick={() => togglePick(c.id)}
                      className={cn('flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition', on ? 'border-accent bg-accent/10' : 'border-line bg-surface-2 text-fg-muted')}>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${c.color}1f`, color: c.color }}><Icon className="h-4 w-4" /></span>
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      {on && <Check className="h-4 w-4 text-accent" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 'tracking' && (
            <div className="space-y-5">
              <StepHead title="How transactions get in" text="You can always record transactions yourself or import a bank CSV. Nothing else runs in the background." />
              <ul className="space-y-3 text-sm">
                <li className="flex gap-3 rounded-xl bg-surface-2 p-3"><Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" /><span><strong className="font-medium">Manual entry and CSV import</strong> work in this web app and offline.</span></li>
                <li className="flex gap-3 rounded-xl border border-dashed border-gold/50 p-3"><Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-gold-text" /><span><strong className="font-medium">Automatic UPI detection</strong> is planned for the Android app and needs notification access that you grant there. It is not available in the web app, so there is nothing to switch on here.</span></li>
              </ul>
            </div>
          )}

          {step === 'done' && (
            <div className="space-y-5 text-center">
              <span className="action-gradient mx-auto flex h-14 w-14 items-center justify-center rounded-full text-accent-fg shadow-glow ring-4 ring-gold/25"><Check className="h-7 w-7" /></span>
              <div>
                <h1 className="text-xl font-semibold">You're all set{name.trim() ? `, ${name.trim()}` : ''}.</h1>
                <p className="mt-1 text-sm text-fg-muted">Record your first transaction from the dashboard. Your data stays on this device.</p>
              </div>
              <Button size="lg" block onClick={finish} disabled={saving}>{saving ? 'Saving…' : 'Open my dashboard'}</Button>
            </div>
          )}

          {error && <p role="alert" className="mt-4 text-sm text-danger">{error}</p>}

          {step !== 'restore' && step !== 'done' && (
            <div className="mt-6 flex items-center justify-between gap-3">
              <Button variant="ghost" onClick={back} icon={<ArrowLeft className="h-4 w-4" />}>Back</Button>
              <div className="flex items-center gap-2">
                {['budget', 'categories', 'balance'].includes(step) && (
                  <Button variant="secondary" onClick={next}>Skip</Button>
                )}
                {step === 'tracking' ? (
                  <Button onClick={() => go('done')} icon={<ArrowRight className="h-4 w-4" />}>Continue</Button>
                ) : (
                  <Button onClick={step === 'categories' ? () => { setError(''); next(); } : onNext} icon={<ArrowRight className="h-4 w-4" />}>
                    {step === 'categories' ? 'Finish setup' : 'Continue'}
                  </Button>
                )}
              </div>
            </div>
          )}
        </Panel>
        <p className="mt-4 text-center text-xs text-fg-muted">Step {step === 'restore' ? 'backup' : index + 1}</p>
      </div>
    </div>
  );
}

function StepHead({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{text}</p>
    </div>
  );
}
