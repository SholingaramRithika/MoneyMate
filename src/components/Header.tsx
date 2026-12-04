import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Check, Monitor, Moon, Plus, Search, Sun } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useFinance } from '../context/FinanceContext';
import { notificationService } from '../services/notificationService';
import type { ThemeMode } from '../types';
import { cn } from '../utils/format';
import { iconButtonClass, inputClass } from './ui/styles';
import { Logo } from './Logo';
import { profileInitial } from '../utils/profile';

const TITLES: Record<string, string> = {
  '/recurring': 'Bills & recurring',
  '/import': 'Import CSV',
  '/review': 'Review payments',
  '/': 'Dashboard',
  '/transactions': 'Transactions',
  '/analytics': 'Analytics',
  '/budgets': 'Budgets',
  '/goals': 'Savings goals',
  '/notifications': 'Notifications',
  '/settings': 'Settings',
};

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, resolved, setTheme } = useTheme();
  const { settings } = useFinance();
  const [query, setQuery] = useState('');
  const [mobileSearch, setMobileSearch] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  // Refresh the unread badge whenever the user changes page, since new alerts are created during normal use.
  useEffect(() => {
    let active = true;
    notificationService.getAll().then((all) => {
      if (active) setUnread(all.filter((n) => !n.read).length);
    });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const title = TITLES[location.pathname] ?? 'MoneyMate';
  const ThemeIcon = THEME_OPTIONS.find((o) => o.value === theme)?.icon ?? Monitor;

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/transactions?q=${encodeURIComponent(q)}` : '/transactions');
    setMobileSearch(false);
  };

  return (
    <header className="glass sticky top-0 z-30 border-b border-line">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 md:hidden" aria-label="MoneyMate home">
          <Logo className="h-8 w-8" />
        </Link>
        <h1 className="hidden min-w-0 truncate text-[17px] font-semibold tracking-tight text-fg sm:block md:min-w-40">{title}</h1>
        <h1 className="min-w-0 truncate text-base font-semibold text-fg sm:hidden">{title}</h1>

        <form onSubmit={onSearch} role="search" className="ml-auto hidden max-w-md flex-1 md:block">
          <label htmlFor="global-search" className="sr-only">
            Search transactions
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden />
            <input
              id="global-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search transactions, notes, categories…"
              className={cn(inputClass, 'h-10 rounded-xl py-0 pl-10 pr-3 [&::-webkit-search-cancel-button]:appearance-none')}
            />
          </div>
        </form>
        {location.pathname !== '/transactions' && (
        <Link
          to="/transactions?new=1"
          className="action-gradient hidden shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold text-accent-fg shadow-glow transition hover:brightness-110 md:inline-flex"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Add transaction
        </Link>
        )}

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <button
            type="button"
            onClick={() => setMobileSearch((v) => !v)}
            aria-label="Search"
            className={cn(iconButtonClass, 'md:hidden')}
          >
            <Search className="h-[18px] w-[18px]" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setThemeOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={themeOpen}
              aria-label={`Theme: ${theme === 'system' ? `System (${resolved})` : theme}`}
              className={iconButtonClass}
            >
              <ThemeIcon className="h-[18px] w-[18px]" />
            </button>
            {themeOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setThemeOpen(false)} aria-hidden />
                <div role="menu" className="glass-solid absolute right-0 z-50 mt-2 w-44 animate-fade-up rounded-xl border border-line bg-surface-solid p-1.5 shadow-elevated">
                  {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
                    <button
                      key={value}
                      role="menuitemradio"
                      aria-checked={theme === value}
                      type="button"
                      onClick={() => {
                        setTheme(value);
                        setThemeOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-fg transition hover:bg-line/60"
                    >
                      <Icon className="h-4 w-4 text-fg-muted" />
                      <span className="flex-1 text-left">{label}</span>
                      {theme === value && <Check className="h-4 w-4 text-accent" />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <Link to="/notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} className={cn(iconButtonClass, 'relative')}>
            <Bell className="h-[18px] w-[18px]" />
            {unread > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </Link>

          <Link
            to="/settings"
            aria-label="Profile and settings"
            className="ml-1 flex h-9 w-9 items-center justify-center rounded-full emerald-gradient text-xs font-semibold text-white ring-2 ring-gold/40 transition hover:ring-gold"
          >
            {profileInitial(settings.displayName)}
          </Link>
        </div>
      </div>

      {mobileSearch && (
        <form onSubmit={onSearch} role="search" className="border-t border-line px-4 py-3 md:hidden">
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search transactions…"
            aria-label="Search transactions"
            className={cn(inputClass, 'h-10 rounded-xl py-0')}
          />
        </form>
      )}
    </header>
  );
}
