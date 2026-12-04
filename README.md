# MoneyMate (formerly PennyPilot 2.0)

Stage 1 (web / PWA) is approved and tagged `stage1-approved`. Stage 2 (Android app with Kotlin notification
listener, review queue, PIN and biometric lock) is delivered as source. Read `docs/TEST_REPORT.md` for exactly what was
run and what was not.

## Android app (Stage 2)

- Architecture and Expo comparison: `docs/STAGE2_ARCHITECTURE.md`
- Permissions and privacy: `docs/PERMISSIONS_AND_PRIVACY.md`
- Notification listener and app verification: `docs/NOTIFICATION_LISTENER.md`
- **Build the APK on Windows (beginner guide): `docs/ANDROID_SETUP_WINDOWS.md`**
- **Device test checklist: `docs/DEVICE_TEST_CHECKLIST.md`**
- **UPI notification verification procedure: `docs/UPI_NOTIFICATION_VERIFICATION.md`**
- Final test report (executed vs not run): `docs/TEST_REPORT.md`
- Quick start: `npm install && npm run build && npx cap sync android`, then open the `android` folder in Android Studio.

No APK is included in this delivery. It was not built in the environment used to produce this source. The Kotlin
code has not been compiled here either. Both are verified only when you build on Windows.

---

## Web / PWA (Stage 1)

**Your money. Your clarity. Your control.**

PennyPilot is a local-first personal finance tracker. It runs in the browser, stores everything on the
device, works offline once installed, and can be added to an Android home screen as an app.

This repository is **Stage 1: the web / PWA version**. It is built on the SmartSpend v3 codebase and keeps its
data layer, charts, budgets, analytics and savings goals. Stage 2 (React Native / Expo Android app) and Stage 3
(native Android notification listener for UPI detection) have **not been started**. See `docs/ROADMAP.md`.

## Features (implemented and tested)

| Area | What works |
| --- | --- |
| Landing & onboarding | Welcome page, guided setup (name, currency, starting balance, income, budget, quick categories), every optional step skippable, restore from backup on first launch |
| Dashboard | Tracked balance (hideable), income / expenses / savings for the month, today's budget and monthly budget with progress, accounts, upcoming bills, insights, recent transactions |
| Transactions | Add, edit, delete, search, filter, sort, pagination. Types: income, expense, **refund**, **transfer** between accounts. Payment methods, reference, notes, tags |
| Accounts & balance | Multiple accounts with starting balances. Tracked balance = starting balances + income + refunds − expenses. Transfers move money without changing the total |
| Budgets | Fixed or adaptive daily limit (adaptive = remaining monthly budget ÷ days left), monthly budget, category budgets, warning / critical / exceeded states |
| Analytics | Daily, weekly and monthly charts, income vs expenses, savings trend, category breakdown, category comparison, insights |
| Savings goals | Targets, dates, contributions, progress (goal contributions are not counted as expenses) |
| Bills & recurring | Weekly / monthly / yearly rules, next due date, overdue state, mark paid (records a transaction and advances the date), pause, end date |
| CSV import | Pick a file, auto-detect columns, change the mapping, preview every row, duplicate and error detection, import only ready rows atomically |
| CSV export | All transactions with account, reference and notes. Cells that start with `= + - @` are neutralised against spreadsheet formula injection |
| Backup | JSON backup and restore, validated before anything is written. Accepts both the old SmartSpend and the new PennyPilot format |
| Appearance | Light, dark and match-device themes. Emerald / white / tangerine palette |
| Offline & install | Service worker precaches the app and bundled fonts. Installable as a PWA. No external requests at runtime |
| Privacy | Data stays in IndexedDB on the device. No sign-up, no analytics, no network calls for data |

## Not implemented in Stage 1 (stated plainly; Stage 2 changes some of these, see the Android section)

- **Automatic UPI / bank transaction detection.** A browser cannot read other apps' notifications or SMS. This is
  planned for the Android app (Stage 3) and is not faked in the web app.
- **PIN and biometric lock.** Not part of the Stage 1 scope. Planned with the Android app, where the OS provides
  secure storage and biometrics.
- **Cloud sync and multi-device use.** Not implemented. The data lives on one device.
- **Push notifications.** Reminders appear in the app only.
- **Payment method management.** The list of payment methods is fixed.
- **Spreadsheet (.xlsx) import.** Only CSV is supported. Export to a spreadsheet and save as CSV first.

## Getting started

Requirements: Node.js 20.19+ or 22+, npm 10+.

```bash
npm install
npm run dev          # development server at http://localhost:5173
npm run build        # type check + production build into dist/
npm run preview      # serve dist/ to test the PWA and offline behaviour
npm test             # unit and storage tests (Vitest)
npm run lint         # oxlint
```

### Install on a phone

1. Deploy `dist/` to any static host (Vercel config is included: `vercel.json`). Or run `npm run preview` on your
   network and open it from the phone.
2. Open the site in Chrome on Android. Use the menu and choose **Install app** (or **Add to Home screen**).
3. The app then opens full-screen and works without a connection.

## Testing

Run `npm test`. The suite covers:

- **Ledger rules** (`src/__tests__/ledger.test.ts`): income, expense, refund and transfer effects; per-account balances;
  unlinked transactions; duplicate detection; recurring schedules; category suggestions.
- **CSV** (`src/__tests__/csv.test.ts`): quoted fields, byte-order mark, day-first dates, amount formats, column
  detection, row validation, duplicates within and across files, formula-injection protection on export.
- **Storage** (`src/__tests__/persistence.test.ts`): data survives a reconnect, atomic bulk import, reset clears every
  store, and a **migration test** that upgrades a version 1 database without losing transactions.

Browser smoke test: `e2e/smoke.py` (Playwright, Python). It runs against the production build and checks first
launch, onboarding, expense and transfer entry, balance totals, reload persistence, CSV import with duplicates,
phone layout without horizontal overflow, zero page errors, and an active service worker. It was run successfully
in headless Chromium as part of this release.

Not covered by the automated tests yet: marking a recurring bill paid in the browser (the date logic is tested,
the UI path is not), the savings-goal screens, and the restore-from-backup file picker in the browser.

## Project structure

```
src/
  App.tsx                 routes, onboarding gate, lazy-loaded pages
  context/                FinanceContext (data + actions), ToastContext, ThemeContext
  services/dataService.ts CRUD for every store (IndexedDB)
  storage/idb.ts          database schema, versioned migrations
  utils/ledger.ts         ledger rules: balances, duplicates, recurring, presentation (pure, tested)
  utils/calculations.ts   totals, buckets, category breakdowns (built on ledger rules)
  utils/csv.ts            CSV parsing, mapping, validation, export (pure, tested)
  utils/restore.ts        backup parsing and atomic restore
  components/             layout, forms, UI primitives, finance panels
  charts/                 Recharts components
  pages/                  Welcome, Onboarding, Dashboard, Transactions, Budgets, Analytics, Goals, Recurring, Import, Notifications, Settings
docs/                     architecture, data model, limitations, roadmap
```

## Data and upgrades

The IndexedDB database keeps the name `smartspend-db` so that data from the earlier SmartSpend version is kept
when the app updates. The schema is at version 2 (adds `accounts` and `recurring`). The upgrade path is covered
by a test.

## Licence

Add your licence here before publishing.
