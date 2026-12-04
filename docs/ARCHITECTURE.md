# Architecture (Stage 1)

## Layers

1. **Domain rules** (`utils/ledger.ts`, `utils/calculations.ts`, `utils/csv.ts`, `utils/restore.ts`). Pure
   functions. No React, no storage. These are the parts reused in the Android version.
2. **Storage** (`storage/idb.ts`, `services/dataService.ts`). IndexedDB through the `idb` wrapper. Versioned
   migrations in `openDB`. Multi-record writes (import, restore, reset) run in one transaction, so they succeed
   completely or not at all.
3. **State** (`context/FinanceContext.tsx`). Loads everything once, exposes data and actions. Each action writes to
   storage first, then updates memory, so the UI never shows an unsaved change as saved.
4. **UI** (`pages/`, `components/`, `charts/`). Reads the context and calls actions. Totals come from the calculation
   functions, never from ad hoc sums in components.

## Key rules

- A transfer changes account balances, but not the overall total, and it is never income or spending.
- A refund adds to the balance and reduces spending. It is not income.
- Income, expenses and refunds are counted in the same way on every screen, through `spendingEffect`,
  `incomeEffect` and `balanceEffect`.
- Duplicate detection: two different references mean two different payments. The same reference means the same
  payment. Without references, the same type, amount, date and normalised description mean a duplicate.
- Onboarding gate: a user with no onboarding flag and no transactions is sent to `/welcome`. Existing data is
  treated as set up.

## Offline

`vite-plugin-pwa` generates a service worker that precaches the built app, the self-hosted Inter font and the icons.
The app makes no runtime network requests, so it works offline after the first visit.
