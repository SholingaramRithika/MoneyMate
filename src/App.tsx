import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import Layout from './components/Layout';
import Skeleton from './components/ui/Skeleton';
import { useFinance } from './context/FinanceContext';
import { useSecurity } from './context/securityState';
import LockScreen from './components/LockScreen';
import NativeShell from './components/NativeShell';

// Route-level code splitting keeps the initial bundle small; charts load with the pages that use them.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Transactions = lazy(() => import('./pages/Transactions'));
const Budgets = lazy(() => import('./pages/Budgets'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Goals = lazy(() => import('./pages/Goals'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Settings = lazy(() => import('./pages/Settings'));
const Recurring = lazy(() => import('./pages/Recurring'));
const ImportPage = lazy(() => import('./pages/Import'));
const Welcome = lazy(() => import('./pages/Welcome'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const Review = lazy(() => import('./pages/Review'));

function PageFallback() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading page">
      <Skeleton className="h-12 w-64" />
      <Skeleton className="h-72" />
    </div>
  );
}

/**
 * First-time users are sent to the welcome flow. Anyone who already has transactions (for example,
 * data from the earlier SmartSpend version) is treated as set up, so nothing is forced on them.
 */
function RequireOnboarding() {
  const { settings, transactions, loading } = useFinance();
  if (loading) return <PageFallback />;
  const done = !!settings.onboardedAt || transactions.length > 0;
  return done ? <Outlet /> : <Navigate to="/welcome" replace />;
}

/** Shows the lock screen over everything when the app is locked. */
function LockGate() {
  const { checking, locked } = useSecurity();
  // While the native status is being read, cover the app so no financial data is visible.
  if (checking) return <div className="fixed inset-0 z-[80] bg-canvas" aria-hidden="true" />;
  return locked ? <LockScreen /> : null;
}

export default function App() {
  return (
    <BrowserRouter>
      <NativeShell />
      <LockGate />
      <Suspense fallback={<div className="flex min-h-dvh items-center justify-center p-6"><PageFallback /></div>}>
        <Routes>
          <Route path="welcome" element={<Welcome />} />
          <Route path="onboarding" element={<Onboarding />} />
          <Route element={<RequireOnboarding />}>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="transactions" element={<Transactions />} />
              <Route path="budgets" element={<Budgets />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="goals" element={<Goals />} />
              <Route path="recurring" element={<Recurring />} />
              <Route path="review" element={<Review />} />
              <Route path="import" element={<ImportPage />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="settings" element={<Settings />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
