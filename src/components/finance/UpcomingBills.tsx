import { Link } from 'react-router-dom';
import { CalendarClock, ArrowRight } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { formatMoney, formatShortDate } from '../../utils/format';
import { todayKey } from '../../utils/dates';
import Panel from '../ui/Panel';

/** Next due dates of active recurring bills. Links to the Recurring page. */
export default function UpcomingBills() {
  const { recurring, settings } = useFinance();
  const today = todayKey();
  const upcoming = recurring
    .filter((r) => r.active)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
    .slice(0, 4);

  return (
    <Panel
      title="Upcoming bills"
      subtitle="Recurring payments and income"
      action={<Link to="/recurring" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">All <ArrowRight className="h-3.5 w-3.5" /></Link>}
    >
      {upcoming.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-fg-muted"><CalendarClock className="h-4 w-4" /> No recurring bills yet. Add rent, subscriptions or EMIs to see them here.</p>
      ) : (
        <ul className="space-y-2.5">
          {upcoming.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm text-fg">{r.name}</p>
                <p className={r.nextDate < today ? 'text-xs font-medium text-danger' : 'text-xs text-fg-muted'}>
                  {r.nextDate < today ? 'Overdue · ' : 'Due '}{formatShortDate(r.nextDate)}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-fg">{formatMoney(r.amount, settings.currency)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
