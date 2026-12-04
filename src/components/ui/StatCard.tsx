import type { LucideIcon } from 'lucide-react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn, formatSignedPercent } from '../../utils/format';
import { panelClass } from './styles';

export type Tone = 'accent' | 'success' | 'danger' | 'warning' | 'violet';

// Icon tiles use a soft tint of the semantic colour. The "violet" tone is the champagne-gold highlight.
const TONE: Record<Tone, string> = {
  accent: 'bg-accent/10 text-accent',
  success: 'bg-success/10 text-success',
  danger: 'bg-danger/10 text-danger',
  warning: 'bg-warning/10 text-warning',
  violet: 'bg-gold/15 text-gold-text',
};

interface StatCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  tone?: Tone;
  /** Percent change. null means there is nothing to compare against yet. */
  change?: number | null;
  /** When true, a rise is bad (for example, expenses). */
  invert?: boolean;
  changeHint?: string;
  footnote?: string;
}

export default function StatCard({ label, value, icon: Icon, tone = 'accent', change, invert, changeHint, footnote }: StatCardProps) {
  const hasChange = change !== undefined && change !== null;
  const isGood = hasChange && (invert ? change! <= 0 : change! >= 0);
  const TrendIcon = hasChange && change! < 0 ? ArrowDownRight : ArrowUpRight;

  return (
    <div
      className={cn(
        panelClass,
        'animate-fade-up group min-w-0 overflow-hidden p-4 transition duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-elevated sm:p-5',
      )}
    >
      <span aria-hidden className="gold-line pointer-events-none absolute inset-x-6 top-0 h-px opacity-0 transition duration-500 group-hover:opacity-100" />
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-fg-muted sm:text-sm">{label}</p>
        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10', TONE[tone])}>
          <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" aria-hidden />
        </span>
      </div>
      <p className="mt-2 truncate text-lg font-semibold tracking-tight text-fg tabular-nums sm:mt-3 sm:text-[28px]">{value}</p>
      <div className="mt-1.5 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:mt-2 sm:text-xs">
        {hasChange ? (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium tabular-nums',
              isGood ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger',
            )}
          >
            <TrendIcon className="h-3.5 w-3.5" aria-hidden />
            {formatSignedPercent(change!)}
          </span>
        ) : null}
        {changeHint && <span className="text-fg-muted">{changeHint}</span>}
        {!changeHint && footnote && <span className="text-fg-muted">{footnote}</span>}
      </div>
    </div>
  );
}
