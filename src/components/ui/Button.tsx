import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/format';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'destructive';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  block?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary: 'action-gradient text-accent-fg shadow-glow hover:brightness-110 active:scale-[0.98] active:brightness-95',
  secondary: 'glass border border-line text-fg shadow-sm hover:border-line-strong hover:bg-surface-solid',
  ghost: 'text-fg-muted hover:bg-line/60 hover:text-fg',
  danger: 'bg-danger/10 text-danger hover:bg-danger/15',
  destructive: 'bg-danger text-danger-fg shadow-[0_10px_26px_-12px_var(--danger)] hover:brightness-110 active:scale-[0.98]',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-5 text-base gap-2 rounded-xl',
};

export default function Button({ variant = 'primary', size = 'md', icon, block, className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap font-medium transition duration-200 select-none disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-accent',
        VARIANTS[variant],
        SIZES[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
