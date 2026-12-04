import { Link } from 'react-router-dom';
import { Inbox, ArrowRight } from 'lucide-react';
import { useCandidates } from '../../context/candidatesState';
import { isNativeApp } from '../../native/bridge';

/** Shows on the dashboard when payments are waiting for review, or when detection needs setting up. */
export default function DetectionBanner() {
  const { pending, accessGranted } = useCandidates();
  const native = isNativeApp();
  if (pending.length === 0 && !(native && accessGranted === false)) return null;

  const needsAccess = native && accessGranted === false;
  return (
    <Link
      to={pending.length > 0 ? '/review' : '/settings#detection'}
      className="flex items-center gap-3 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm transition hover:bg-gold/15"
    >
      <Inbox className="h-5 w-5 shrink-0 text-warning" aria-hidden />
      <span className="min-w-0 flex-1 text-fg">
        {pending.length > 0
          ? `${pending.length} detected payment${pending.length === 1 ? '' : 's'} waiting for your review. Your balance is unchanged until you approve.`
          : needsAccess ? 'Automatic detection is off. Turn on notification access to review detected payments.' : ''}
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
    </Link>
  );
}
