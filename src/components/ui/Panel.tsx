import type { ReactNode } from 'react';
import { cn } from '../../utils/format';
import { panelClass } from './styles';

interface PanelProps {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
  bodyClassName?: string;
  padded?: boolean;
  children: ReactNode;
}

export default function Panel({ title, subtitle, action, className, bodyClassName, padded = true, children }: PanelProps) {
  const hasHeader = Boolean(title || action);
  return (
    <section className={cn(panelClass, 'animate-fade-up min-w-0', className)}>
      {hasHeader && (
        <header className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold tracking-tight text-fg">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-fg-muted">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cn(padded && 'p-5 sm:p-6', hasHeader && padded && 'pt-4 sm:pt-5', bodyClassName)}>{children}</div>
    </section>
  );
}
