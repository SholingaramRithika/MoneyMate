# Phase 2: rebrand from PennyPilot to MoneyMate

## Kept on purpose (identity and data)

- Android `appId`, `namespace`, `applicationId`: `com.pennypilot.app`. Existing installs update in place.
- Kotlin package names and the native plugin name `PennyPilotNative`.
- IndexedDB name `smartspend-db` and the schema/migrations. Existing data is preserved.
- Encrypted preferences file `pennypilot_secure_prefs`. Changing it would lose the stored PIN.
- Backup format identifier `app: 'PennyPilot'`. Older files and older app versions keep working.

## Changed

- App name: MoneyMate (Android launcher label, Capacitor `appName`, PWA manifest, page title, sidebar, headers, welcome, onboarding, dashboard, settings, lock screen, detection settings, native biometric prompt title).
- Tagline: "Your money. Your clarity. Your control." (welcome page, PWA description, page meta, README).
- Download filenames: `moneymate-transactions-*.csv`, `moneymate-import-template.csv`.
- Backup messages now say "MoneyMate, PennyPilot or SmartSpend backup".
- npm package name and lockfile root name: `moneymate`.

## Not yet changed

- Visual identity (Emerald Luxury, champagne-gold accents, gradients): Phase 3.
- Most files under `docs/` still use the old name. They are updated in Phase 8.
- The internal Kotlin/TypeScript identifiers listed above.
