import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BellOff, CircleAlert, CircleCheck, Info, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { notificationService } from '../services/notificationService';
import type { AppNotification } from '../types';
import { useToast } from '../context/ToastContext';
import { useFinance } from '../context/FinanceContext';
import { cn } from '../utils/format';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Panel from '../components/ui/Panel';
import SegmentedControl from '../components/ui/SegmentedControl';
import Skeleton from '../components/ui/Skeleton';

const TYPE_STYLE: Record<string, { icon: LucideIcon; className: string }> = {
  danger: { icon: CircleAlert, className: 'bg-danger/10 text-danger' },
  warning: { icon: TriangleAlert, className: 'bg-warning/10 text-warning' },
  success: { icon: CircleCheck, className: 'bg-success/10 text-success' },
  info: { icon: Info, className: 'bg-accent/10 text-accent' },
};

export default function Notifications() {
  const { toast } = useToast();
  const { settings } = useFinance();
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const load = useCallback(async () => {
    setItems(await notificationService.getAll());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: string) => {
    await notificationService.markRead(id);
    await load();
  };

  const markAllRead = async () => {
    const unread = (items ?? []).filter((n) => !n.read);
    await Promise.all(unread.map((n) => notificationService.markRead(n.id)));
    await load();
    toast(unread.length ? 'All notifications marked as read' : 'Nothing unread');
  };

  const clearAll = async () => {
    await notificationService.clearAll();
    await load();
    setConfirmClear(false);
    toast('Notifications cleared');
  };

  const unreadCount = items?.filter((n) => !n.read).length ?? 0;
  const visible = (items ?? []).filter((n) => filter === 'all' || !n.read);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-fg-muted">{unreadCount ? `${unreadCount} unread` : 'You are all caught up'}</p>
          <h2 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">Notifications</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            label="Filter notifications"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'unread', label: `Unread${unreadCount ? ` (${unreadCount})` : ''}` },
            ]}
          />
          <Button variant="secondary" size="md" onClick={markAllRead} disabled={!unreadCount}>
            Mark all read
          </Button>
          <Button variant="ghost" size="md" onClick={() => setConfirmClear(true)} disabled={!items?.length}>
            Clear all
          </Button>
        </div>
      </div>

      <AlertSummary
        warning={settings.alertThresholds?.warning ?? 75}
        critical={settings.alertThresholds?.critical ?? 90}
        appsCount={settings.notificationApps?.length ?? 0}
      />

      {items === null ? (
        <Skeleton className="h-64" />
      ) : visible.length === 0 ? (
        <section className="glass relative overflow-hidden rounded-hero border border-line px-6 py-12 text-center shadow-card">
          <span aria-hidden className="gold-line absolute inset-x-10 top-0 h-px" />
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl emerald-soft text-accent ring-1 ring-accent/20">
            <BellOff className="h-7 w-7" aria-hidden />
          </span>
          <h3 className="mt-5 text-lg font-semibold tracking-tight">{filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}</h3>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-fg-muted">
            Budget alerts show up here when your daily spending approaches or passes its limit.
          </p>
          {filter === 'unread' && (
            <div className="mt-6">
              <Button variant="secondary" onClick={() => setFilter('all')}>Show all notifications</Button>
            </div>
          )}
        </section>
      ) : (
        <div className="glass rounded-2xl border border-line p-2 shadow-card sm:p-3">
          <ul className="space-y-2">
            {visible.map((n) => {
              const style = TYPE_STYLE[n.type] ?? TYPE_STYLE.info;
              const Icon = style.icon;
              return (
                <li
                  key={n.id}
                  className={cn('flex items-start gap-3.5 rounded-xl border p-3.5 transition sm:p-4', n.read ? 'border-transparent hover:bg-line/30' : 'border-accent/20 emerald-soft')}
                >
                  <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', style.className)}>
                    <Icon className="h-[18px] w-[18px]" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn('flex items-start gap-2 text-sm', n.read ? 'text-fg-muted' : 'font-medium text-fg')}>
                      {!n.read && <span className="mt-[7px] h-2 w-2 shrink-0 rounded-full bg-gold" aria-hidden />}
                      {!n.read && <span className="sr-only">Unread: </span>}
                      <span className="min-w-0">{n.message}</span>
                    </p>
                    <p className="mt-1 text-xs text-fg-muted">{format(parseISO(n.createdAt), 'd MMM yyyy, h:mm a')}</p>
                  </div>
                  {!n.read ? (
                    <Button variant="ghost" size="sm" onClick={() => markRead(n.id)}>
                      Mark read
                    </Button>
                  ) : (
                    <span className="mt-2 shrink-0 text-xs text-fg-muted">Read</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Clear all notifications?"
        message="This removes every notification from your history. Your transactions and budgets are not affected."
        confirmLabel="Clear all"
        onCancel={() => setConfirmClear(false)}
        onConfirm={clearAll}
      />
    </div>
  );
}

function AlertSummary({ warning, critical, appsCount }: { warning: number; critical: number; appsCount: number }) {
  return (
    <Panel
      title="Alert and detection settings"
      subtitle="Budget alerts trigger at these levels. Change them in Settings. Automatic detection runs in the Android app."
      action={
        <Link to="/settings" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> Open settings <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      }
    >
      <dl className="grid gap-3 sm:grid-cols-3">
        <SettingTile label="Warning at" value={`${warning}% of budget`} tone="warning" />
        <SettingTile label="Critical at" value={`${critical}% of budget`} tone="danger" />
        <SettingTile label="Detection apps" value={appsCount ? `${appsCount} selected` : 'None selected'} tone="accent" />
      </dl>
    </Panel>
  );
}

function SettingTile({ label, value, tone }: { label: string; value: string; tone: 'warning' | 'danger' | 'accent' }) {
  const dot = tone === 'warning' ? 'bg-warning' : tone === 'danger' ? 'bg-danger' : 'bg-accent';
  return (
    <div className="rounded-xl border border-line bg-surface-2/60 p-4">
      <dt className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-fg-muted">
        <span className={cn('h-2 w-2 rounded-full', dot)} aria-hidden /> {label}
      </dt>
      <dd className="mt-1.5 text-base font-semibold tabular-nums text-fg">{value}</dd>
    </div>
  );
}
