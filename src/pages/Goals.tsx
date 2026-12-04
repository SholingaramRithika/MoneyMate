import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { CalendarDays, CircleCheck, Pencil, PiggyBank, Plus, Target, Trash2, TrendingUp } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import type { SavingsGoal } from '../types';
import { cn, formatMoney } from '../utils/format';
import { goalMilestone } from '../utils/greeting';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Modal from '../components/ui/Modal';
import Skeleton from '../components/ui/Skeleton';
import StatCard from '../components/ui/StatCard';
import { ProgressBar, ProgressRing, type ProgressTone } from '../components/ui/Progress';
import { inputClass, labelClass } from '../components/ui/styles';

interface GoalState {
  percent: number;
  remaining: number;
  daysLeft: number;
  label: string;
  tone: ProgressTone;
}

function goalState(goal: SavingsGoal): GoalState {
  const percent = goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
  const daysLeft = differenceInCalendarDays(parseISO(goal.targetDate), new Date());
  if (percent >= 100) return { percent, remaining, daysLeft, label: 'Completed', tone: 'success' };
  if (daysLeft < 0) return { percent, remaining, daysLeft, label: 'Overdue', tone: 'danger' };
  if (daysLeft <= 30) return { percent, remaining, daysLeft, label: 'Due soon', tone: 'warning' };
  return { percent, remaining, daysLeft, label: 'On track', tone: 'accent' };
}

const CHIP: Record<ProgressTone, string> = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger/10 text-danger',
  accent: 'bg-accent/10 text-accent',
};

export default function Goals() {
  const { goals, settings, addGoal, updateGoal, deleteGoal, loading } = useFinance();
  const { toast } = useToast();
  const currency = settings.currency;

  const [formGoal, setFormGoal] = useState<SavingsGoal | 'new' | null>(null);
  const [contributeTo, setContributeTo] = useState<SavingsGoal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);

  const totals = useMemo(
    () =>
      goals.reduce(
        (acc, g) => ({ saved: acc.saved + g.currentAmount, target: acc.target + g.targetAmount, completed: acc.completed + (g.currentAmount >= g.targetAmount ? 1 : 0) }),
        { saved: 0, target: 0, completed: 0 },
      ),
    [goals],
  );
  const overallPercent = totals.target ? (totals.saved / totals.target) * 100 : 0;

  const handleSave = async (values: { name: string; targetAmount: number; targetDate: string; description: string }) => {
    try {
      if (formGoal && formGoal !== 'new') {
        // Only the editable fields are written, so the saved amount is never reset by an edit.
        await updateGoal(formGoal.id, values);
        toast('Goal updated');
      } else {
        await addGoal({ ...values, currentAmount: 0 });
        toast('Goal created');
      }
      setFormGoal(null);
    } catch {
      toast('Could not save the goal.', 'error');
    }
  };

  const handleContribute = async (goal: SavingsGoal, amount: number) => {
    try {
      await updateGoal(goal.id, { currentAmount: goal.currentAmount + amount });
      const after = goal.currentAmount + amount;
      toast(after >= goal.targetAmount ? `Goal reached: ${goal.name}` : `Added ${formatMoney(amount, currency)} to ${goal.name}`);
      setContributeTo(null);
    } catch {
      toast('Could not add the contribution.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteGoal(deleteTarget.id);
      toast('Goal deleted');
    } catch {
      toast('Could not delete the goal.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm text-fg-muted">{goals.length ? `${goals.length} active ${goals.length === 1 ? 'goal' : 'goals'}` : 'Plan what you are saving for'}</p>
        <h2 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">Savings goals</h2>
      </div>
      {goals.length > 0 && (
        <Button onClick={() => setFormGoal('new')} icon={<Plus className="h-4 w-4" />}>
          New goal
        </Button>
      )}
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-5">
        {header}
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}

      {goals.length === 0 ? (
        <section className="glass relative overflow-hidden rounded-hero border border-line px-5 py-10 text-center shadow-card sm:px-10 sm:py-14">
          <div aria-hidden className="pointer-events-none absolute -top-28 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-accent/15 blur-3xl" />
          <span aria-hidden className="gold-line absolute inset-x-12 top-0 h-px" />
          <div className="relative mx-auto flex max-w-2xl flex-col items-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-3xl emerald-gradient text-white shadow-glow ring-4 ring-gold/25">
              <Target className="h-9 w-9" aria-hidden />
            </span>
            <h3 className="mt-6 text-xl font-semibold tracking-tight sm:text-2xl">No savings goals yet</h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-fg-muted">
              Set a target amount and a date. Add contributions as you save and watch the progress grow.
            </p>
            <ul className="mt-8 grid w-full gap-3 text-left sm:grid-cols-3">
              {[
                { icon: Target, title: 'Set a target', text: 'Choose an amount and the date you are working toward.' },
                { icon: PiggyBank, title: 'Add contributions', text: 'Record each saving. Contributions are not counted as spending.' },
                { icon: TrendingUp, title: 'Track your pace', text: 'Progress, milestones and a monthly pace update as you save.' },
              ].map(({ icon: Icon, title, text }) => (
                <li key={title} className="rounded-2xl border border-line bg-surface-2/60 p-4">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold/15 text-gold-text">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <p className="mt-3 text-sm font-semibold">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-fg-muted">{text}</p>
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <Button size="lg" onClick={() => setFormGoal('new')} icon={<Plus className="h-4 w-4" />}>Create your first goal</Button>
            </div>
          </div>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <StatCard label="Total saved" value={formatMoney(totals.saved, currency)} icon={PiggyBank} tone="success" footnote={`of ${formatMoney(totals.target, currency)} targeted`} />
            <StatCard label="Overall progress" value={`${Math.round(overallPercent)}%`} icon={TrendingUp} tone="accent" footnote="Across all active goals" />
            <div className="col-span-2 sm:col-span-1"><StatCard label="Goals completed" value={`${totals.completed} / ${goals.length}`} icon={CircleCheck} tone="violet" footnote="Keep the momentum going" /></div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {goals.map((g) => {
              const st = goalState(g);
              const dueText =
                st.daysLeft < 0
                  ? `Due ${Math.abs(st.daysLeft)} day${Math.abs(st.daysLeft) === 1 ? '' : 's'} ago`
                  : st.daysLeft === 0
                    ? 'Due today'
                    : `${st.daysLeft} day${st.daysLeft === 1 ? '' : 's'} left`;
              return (
                <article key={g.id} className="animate-fade-up glass flex flex-col rounded-2xl border border-line p-5 shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-elevated">
                  <div className="flex items-start gap-4">
                    <div className="relative shrink-0">
                      <ProgressRing percent={st.percent} size={84} stroke={8} tone={st.tone} />
                      <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums">{Math.min(100, Math.round(st.percent))}%</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate font-semibold">{g.name}</h3>
                        <div className="flex shrink-0 gap-0.5">
                          <button
                            type="button"
                            aria-label={`Edit ${g.name}`}
                            onClick={() => setFormGoal(g)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition hover:bg-line/60 hover:text-fg"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${g.name}`}
                            onClick={() => setDeleteTarget(g)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition hover:bg-danger/10 hover:text-danger"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <span className={cn('mt-1 inline-flex rounded-md px-2 py-0.5 text-xs font-medium', CHIP[st.tone])}>{st.label}</span>
                      <p className="mt-2 text-xs font-medium text-fg">{goalMilestone(st.percent)}</p>
                      {g.description && <p className="mt-1 line-clamp-2 text-xs text-fg-muted">{g.description}</p>}
                    </div>
                  </div>

                  <div className="mt-5 space-y-3">
                    <ProgressBar percent={st.percent} tone={st.tone} />
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-fg-muted">Saved</p>
                        <p className="font-semibold tabular-nums">{formatMoney(g.currentAmount, currency)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-fg-muted">Target</p>
                        <p className="font-semibold tabular-nums">{formatMoney(g.targetAmount, currency)}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-fg-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {format(parseISO(g.targetDate), 'd MMM yyyy')} · {dueText}
                      </span>
                      <span className="tabular-nums">
                        {st.remaining <= 0
                          ? 'Target reached'
                          : `${formatMoney(st.remaining, currency)} to go${st.daysLeft > 0 ? ` · ${formatMoney(st.remaining / Math.max(1, Math.ceil(st.daysLeft / 30)), currency, { compact: true })}/mo` : ''}`}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <Button className="flex-1" size="sm" onClick={() => setContributeTo(g)} disabled={st.percent >= 100} icon={<Plus className="h-4 w-4" />}>
                      {st.percent >= 100 ? 'Goal reached' : 'Add contribution'}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {formGoal !== null && (
        <GoalFormModal
          key={formGoal === 'new' ? 'new' : formGoal.id}
          goal={formGoal === 'new' ? undefined : formGoal}
          onClose={() => setFormGoal(null)}
          onSave={handleSave}
        />
      )}

      <ContributeModal
        goal={contributeTo}
        currency={currency}
        onClose={() => setContributeTo(null)}
        onSave={(amount) => contributeTo && handleContribute(contributeTo, amount)}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete goal?"
        message={deleteTarget ? `Delete "${deleteTarget.name}"? Its saved amount of ${formatMoney(deleteTarget.currentAmount, currency)} will no longer be tracked.` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

interface GoalFormValues {
  name: string;
  targetAmount: number;
  targetDate: string;
  description: string;
}

function GoalFormModal({
  goal,
  onClose,
  onSave,
}: {
  goal?: SavingsGoal;
  onClose: () => void;
  onSave: (values: GoalFormValues) => Promise<void>;
}) {
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal?.targetAmount ? String(goal.targetAmount) : '');
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? format(new Date(), 'yyyy-MM-dd'));
  const [description, setDescription] = useState(goal?.description ?? '');
  const [errors, setErrors] = useState<Partial<Record<'name' | 'target' | 'date', string>>>({});
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(target);
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Give the goal a name.';
    if (!target || Number.isNaN(parsed) || parsed <= 0) next.target = 'Enter a target above zero.';
    if (!targetDate) next.date = 'Pick a target date.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    await onSave({ name: name.trim(), targetAmount: parsed, targetDate, description: description.trim() });
    setSaving(false);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={goal ? 'Edit goal' : 'New savings goal'}
      description={goal ? 'Changes here do not touch the amount you have already saved.' : 'Choose a target and a date to aim for.'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="goal-form" disabled={saving}>
            {saving ? 'Saving…' : goal ? 'Save changes' : 'Create goal'}
          </Button>
        </div>
      }
    >
      <form id="goal-form" onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label htmlFor="goal-name" className={labelClass}>
            Name
          </label>
          <input id="goal-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Emergency fund" maxLength={60} className={cn(inputClass, errors.name && 'border-danger')} />
          {errors.name && <p className="mt-1.5 text-xs text-danger">{errors.name}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="goal-target" className={labelClass}>
              Target amount
            </label>
            <input id="goal-target" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="50000" className={cn(inputClass, errors.target && 'border-danger')} />
            {errors.target && <p className="mt-1.5 text-xs text-danger">{errors.target}</p>}
          </div>
          <div>
            <label htmlFor="goal-date" className={labelClass}>
              Target date
            </label>
            <input id="goal-date" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={cn(inputClass, errors.date && 'border-danger')} />
            {errors.date && <p className="mt-1.5 text-xs text-danger">{errors.date}</p>}
          </div>
        </div>
        <div>
          <label htmlFor="goal-description" className={labelClass}>
            Description <span className="normal-case tracking-normal text-fg-muted/70">(optional)</span>
          </label>
          <textarea id="goal-description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={cn(inputClass, 'resize-none')} />
        </div>
      </form>
    </Modal>
  );
}

function ContributeModal({
  goal,
  currency,
  onClose,
  onSave,
}: {
  goal: SavingsGoal | null;
  currency: string;
  onClose: () => void;
  onSave: (amount: number) => void;
}) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  if (!goal) return null;

  const parsed = parseFloat(amount);
  const valid = !Number.isNaN(parsed) && parsed > 0;
  const projected = goal.currentAmount + (valid ? parsed : 0);
  const projectedPercent = goal.targetAmount ? Math.min(100, (projected / goal.targetAmount) * 100) : 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return setError('Enter an amount above zero.');
    setError('');
    onSave(parsed);
    setAmount('');
  };

  return (
    <Modal
      open
      onClose={() => {
        setAmount('');
        setError('');
        onClose();
      }}
      title={`Contribute to ${goal.name}`}
      description={`${formatMoney(goal.currentAmount, currency)} saved of ${formatMoney(goal.targetAmount, currency)}`}
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="contribute-form" disabled={!valid}>
            Add to goal
          </Button>
        </div>
      }
    >
      <form id="contribute-form" onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label htmlFor="contrib-amount" className={labelClass}>
            Amount
          </label>
          <input
            id="contrib-amount"
            autoFocus
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
            placeholder="0.00"
            className={cn(inputClass, 'text-lg font-semibold tabular-nums', error && 'border-danger')}
          />
          {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
        </div>
        <div className="rounded-xl border border-line bg-surface-2 p-4">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-fg-muted">After this contribution</span>
            <span className="font-semibold tabular-nums">{formatMoney(projected, currency)}</span>
          </div>
          <ProgressBar percent={projectedPercent} tone={projectedPercent >= 100 ? 'success' : 'accent'} />
        </div>
      </form>
    </Modal>
  );
}
