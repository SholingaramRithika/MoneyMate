import { cn } from '../../utils/format';

export type ProgressTone = 'accent' | 'success' | 'warning' | 'danger';

const BAR: Record<ProgressTone, string> = {
  accent: 'bg-gradient-to-r from-accent to-accent-strong',
  success: 'bg-gradient-to-r from-success/70 to-success',
  warning: 'bg-gradient-to-r from-warning/70 to-warning',
  danger: 'bg-gradient-to-r from-danger/70 to-danger',
};

export function ProgressBar({ percent, tone = 'accent', className }: { percent: number; tone?: ProgressTone; className?: string }) {
  const width = Math.max(0, Math.min(100, percent));
  return (
    <div
      className={cn('h-2 w-full overflow-hidden rounded-full bg-line', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(width)}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-700 ease-out', BAR[tone])} style={{ width: `${width}%` }} />
    </div>
  );
}

export function ProgressRing({ percent, size = 88, stroke = 8, tone = 'accent' }: { percent: number; size?: number; stroke?: number; tone?: ProgressTone }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const strokeClass = {
    accent: 'stroke-accent',
    success: 'stroke-success',
    warning: 'stroke-warning',
    danger: 'stroke-danger',
  }[tone];
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-line" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        className={cn('transition-[stroke-dashoffset] duration-1000 ease-out', strokeClass)}
        strokeDasharray={circumference}
        strokeDashoffset={circumference - (clamped / 100) * circumference}
      />
    </svg>
  );
}
