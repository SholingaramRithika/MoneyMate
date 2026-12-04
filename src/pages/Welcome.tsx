import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, PiggyBank, Receipt, Smartphone, Upload, Wallet } from 'lucide-react';
import { parseBackup, restoreBackup } from '../utils/restore';
import Button from '../components/ui/Button';
import { Logo } from '../components/Logo';

/** First-launch landing page. Local-first: no account is needed to start. */
export default function Welcome() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [restoreError, setRestoreError] = useState('');
  const [restoring, setRestoring] = useState(false);

  const onRestore = async (file: File | undefined) => {
    if (!file) return;
    setRestoreError('');
    setRestoring(true);
    try {
      const data = parseBackup(await file.text());
      await restoreBackup(data);
      // Reload so every provider reads the restored data from storage.
      window.location.assign('/');
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'That backup could not be restored.');
      setRestoring(false);
    }
  };

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-canvas text-fg">
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-accent/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-32 h-[28rem] w-[28rem] rounded-full bg-gold/15 blur-3xl" />
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <Logo />
          <span className="text-lg font-semibold tracking-tight">MoneyMate</span>
        </div>
        <Link to="/onboarding" className="text-sm font-medium text-accent hover:underline">Skip intro</Link>
      </header>

      <main className="relative mx-auto grid max-w-6xl gap-12 px-5 pb-16 pt-6 sm:px-8 lg:grid-cols-2 lg:items-center lg:pt-14">
        <section className="animate-fade-up">
          <p className="inline-flex items-center gap-2 rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gold-text ring-1 ring-gold/30">
            Your money. Your clarity. Your control.
          </p>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">Take control of <span className="text-gold-gradient">every rupee.</span></h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-fg-muted sm:text-lg">
            Track your money, understand your spending, and build better financial habits — all in one place.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" onClick={() => navigate('/onboarding')} icon={<ArrowRight className="h-4 w-4" />}>Get started</Button>
            <Button size="lg" variant="secondary" disabled={restoring} onClick={() => fileRef.current?.click()} icon={<Upload className="h-4 w-4" />}>
              {restoring ? 'Restoring…' : 'I already have a backup'}
            </Button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => onRestore(e.target.files?.[0])} />
          </div>
          {restoreError && <p role="alert" className="mt-3 text-sm text-danger">{restoreError}</p>}
          <p className="mt-6 text-xs text-fg-muted">No sign-up. Your data stays in this browser and works offline once installed.</p>
        </section>

        <section aria-label="Feature preview" className="animate-fade-up relative">
          <div className="absolute -inset-6 -z-10 rounded-[32px] bg-gradient-to-br from-accent/25 via-accent/5 to-gold/25 blur-2xl" aria-hidden />
          <div className="glass-solid rounded-hero border border-line p-5 shadow-elevated sm:p-6">
            <div className="emerald-gradient relative overflow-hidden rounded-2xl p-5 text-white ring-1 ring-gold/20">
              <span aria-hidden className="gold-line absolute inset-x-6 top-0 h-px" />
              <p className="text-xs font-medium text-white/75">Example balance</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">₹1,24,500</p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20">
                <div className="h-full w-[62%] rounded-full bg-gold" />
              </div>
              <p className="mt-2 text-xs text-white/80">62% of this month's budget used</p>
            </div>
            <ul className="mt-4 space-y-3">
              {[
                { icon: Receipt, label: 'Expense tracking', text: 'Log spending in seconds, with categories and refunds.' },
                { icon: Wallet, label: 'Budgets', text: 'Monthly and category limits with early warnings.' },
                { icon: BarChart3, label: 'Analytics', text: 'See trends, categories and month-to-month change.' },
                { icon: PiggyBank, label: 'Savings goals', text: 'Track progress toward the things you are saving for.' },
              ].map(({ icon: Icon, label, text }) => (
                <li key={label} className="flex items-start gap-3 rounded-xl bg-surface-2 p-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent"><Icon className="h-4.5 w-4.5" /></span>
                  <div>
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs text-fg-muted">{text}</p>
                  </div>
                </li>
              ))}
              <li className="flex items-start gap-3 rounded-xl border border-dashed border-gold/50 p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gold/15 text-gold-text"><Smartphone className="h-4.5 w-4.5" /></span>
                <div>
                  <p className="text-sm font-medium">Automatic UPI detection</p>
                  <p className="text-xs text-fg-muted">Planned for the MoneyMate Android app. It is not active in the web app, and nothing is read from your notifications here.</p>
                </div>
              </li>
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}
