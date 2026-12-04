import { NavLink } from 'react-router-dom';
import { ChartNoAxesColumn, LayoutDashboard, PanelLeftClose, PanelLeftOpen, PiggyBank, Settings, Target, ArrowLeftRight, CalendarClock, FileUp, Inbox } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../utils/format';
import { useFinance } from '../context/FinanceContext';
import { Logo } from './Logo';
import { profileInitial } from '../utils/profile';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/analytics', label: 'Analytics', icon: ChartNoAxesColumn },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/recurring', label: 'Bills & recurring', icon: CalendarClock },
  { to: '/review', label: 'Review payments', icon: Inbox },
  { to: '/import', label: 'Import CSV', icon: FileUp },
  { to: '/settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { settings } = useFinance();
  const name = settings.displayName?.trim();

  return (
    <aside
      className={cn(
        'glass sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line transition-[width] duration-300 ease-out md:flex',
        collapsed ? 'w-20' : 'w-64',
      )}
    >
      <div className={cn('flex h-[72px] items-center gap-3 px-4', collapsed && 'justify-center px-0')}>
        <Logo className="h-9 w-9" />
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-[17px] font-semibold tracking-tight text-fg">MoneyMate</p>
            <p className="text-[11px] leading-snug tracking-wide text-gold-text">Your money. Your clarity. Your control.</p>
          </div>
        )}
      </div>
      <div aria-hidden className="gold-line mx-4 h-px opacity-70" />

      <nav aria-label="Main" className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        <ul className="space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                title={collapsed ? label : undefined}
                aria-label={collapsed ? label : undefined}
                className={({ isActive }) =>
                  cn(
                    'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition duration-200 focus-visible:outline-accent',
                    collapsed && 'justify-center px-0',
                    isActive ? 'emerald-soft text-accent shadow-sm ring-1 ring-accent/15' : 'text-fg-muted hover:bg-line/50 hover:text-fg',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gold" aria-hidden />}
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-2 border-t border-line p-3">
        <NavLink
          to="/settings"
          className={cn('flex items-center gap-3 rounded-xl p-2 transition hover:bg-line/50', collapsed && 'justify-center')}
          aria-label="Profile and settings"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full emerald-gradient text-xs font-semibold text-white ring-2 ring-gold/40">
            {profileInitial(name)}
          </span>
          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-fg">{name || 'Your workspace'}</span>
              <span className="block truncate text-xs text-fg-muted">Stored on this device</span>
            </span>
          )}
        </NavLink>
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={cn(
            'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-fg-muted transition hover:bg-line/50 hover:text-fg focus-visible:outline-accent',
            collapsed && 'justify-center px-0',
          )}
        >
          {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}
