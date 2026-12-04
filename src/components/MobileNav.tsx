import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { EllipsisVertical, Plus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../utils/format';
import { NAV_ITEMS } from './Sidebar';
import Modal from './ui/Modal';

// Four destinations plus the centre add button. Everything else is reachable from the "More" sheet, so no page is hidden on a phone.
const PRIMARY = ['/', '/transactions', '/analytics'];
const PRIMARY_ITEMS = NAV_ITEMS.filter((item) => PRIMARY.includes(item.to));
const MORE_ITEMS = NAV_ITEMS.filter((item) => !PRIMARY.includes(item.to));

const SHORT_LABEL: Record<string, string> = { '/': 'Home', '/transactions': 'Transactions', '/analytics': 'Insights' };

export default function MobileNav() {
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();
  const moreActive = MORE_ITEMS.some((item) => location.pathname === item.to || (item.to !== '/' && location.pathname.startsWith(item.to)));

  return (
    <>
      <nav
        aria-label="Primary"
        className="glass-solid fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 rounded-2xl border border-line shadow-elevated md:hidden"
      >
        <ul className="grid grid-cols-5 items-center">
          {PRIMARY_ITEMS.slice(0, 2).map(({ to, icon: Icon }) => (
            <li key={to}>
              <TabLink to={to} label={SHORT_LABEL[to]} icon={Icon} />
            </li>
          ))}
          <li className="relative flex justify-center">
            <Link
              to="/transactions?new=1"
              aria-label="Add transaction"
              className="action-gradient absolute -top-7 flex h-14 w-14 items-center justify-center rounded-2xl text-accent-fg shadow-glow ring-4 ring-canvas transition active:scale-95"
            >
              <Plus className="h-6 w-6" aria-hidden />
            </Link>
          </li>
          {PRIMARY_ITEMS.slice(2).map(({ to, icon: Icon }) => (
            <li key={to}>
              <TabLink to={to} label={SHORT_LABEL[to]} icon={Icon} />
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={cn(
                'flex w-full flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition focus-visible:outline-accent',
                moreActive ? 'text-accent' : 'text-fg-muted',
              )}
            >
              <EllipsisVertical className="h-5 w-5" aria-hidden />
              <span>More</span>
            </button>
          </li>
        </ul>
      </nav>

      <Modal open={moreOpen} title="More" description="Everything else in MoneyMate" onClose={() => setMoreOpen(false)} size="sm">
        <ul className="grid grid-cols-2 gap-2.5">
          {MORE_ITEMS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex h-full flex-col gap-2.5 rounded-2xl border p-4 text-sm font-medium transition focus-visible:outline-accent',
                    isActive ? 'emerald-soft border-accent/30 text-accent' : 'border-line bg-surface-2/60 text-fg hover:border-line-strong',
                  )
                }
              >
                <Icon className="h-5 w-5" aria-hidden />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}

function TabLink({ to, label, icon: Icon }: { to: string; label: string; icon: LucideIcon }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        cn(
          'flex w-full flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition focus-visible:outline-accent',
          isActive ? 'text-accent' : 'text-fg-muted',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={cn('h-5 w-5 transition', isActive && 'scale-110')} aria-hidden />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );
}
