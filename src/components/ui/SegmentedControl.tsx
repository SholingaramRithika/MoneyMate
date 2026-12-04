import type { LucideIcon } from 'lucide-react';
import { cn } from '../../utils/format';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
  fullWidth?: boolean;
}

export default function SegmentedControl<T extends string>({ options, value, onChange, label, className, fullWidth }: SegmentedControlProps<T>) {
  return (
    <div role="group" aria-label={label} className={cn('inline-flex rounded-xl border border-line bg-surface-2 p-1', fullWidth && 'flex w-full', className)}>
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'whitespace-nowrap',
              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition duration-200 focus-visible:outline-accent',
              active ? 'bg-surface-solid text-fg shadow-sm ring-1 ring-line' : 'text-fg-muted hover:text-fg',
            )}
          >
            {Icon && <Icon className="h-4 w-4" aria-hidden />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
