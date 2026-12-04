import { cn } from '../utils/format';

/** MoneyMate mark: an emerald tile with a champagne-gold waypoint on a rising line. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn('relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow-glow emerald-gradient', className)}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 17l5-5 4 4 7-8" />
      </svg>
      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-gold ring-2 ring-canvas" />
    </span>
  );
}
