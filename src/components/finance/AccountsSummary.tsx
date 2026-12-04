import { Link } from 'react-router-dom';
import { Landmark, ArrowRight } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { formatMoney, cn } from '../../utils/format';
import Panel from '../ui/Panel';

/** Read-only account balances for the dashboard. Hidden when balances are hidden for privacy. */
export default function AccountsSummary() {
  const { accounts, balance, settings } = useFinance();
  const hidden = !!settings.hideBalance;
  const money = (v: number) => (hidden ? '••••' : formatMoney(v, settings.currency));

  return (
    <Panel
      title="Accounts"
      subtitle="Tracked balance per account"
      action={<Link to="/settings" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">Manage <ArrowRight className="h-3.5 w-3.5" /></Link>}
    >
      {accounts.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-fg-muted"><Landmark className="h-4 w-4" /> Add an account in Settings to see balances by account.</p>
      ) : (
        <ul className="space-y-2.5">
          {accounts.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: a.color }} aria-hidden />
                <span className="truncate text-sm text-fg">{a.name}</span>
              </span>
              <span className={cn('shrink-0 text-sm font-semibold tabular-nums', (balance.byAccount[a.id] ?? 0) < 0 ? 'text-danger' : 'text-fg')}>
                {money(balance.byAccount[a.id] ?? 0)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
