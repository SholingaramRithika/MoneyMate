# Roadmap

## Stage 1 — Web / PWA (this release)

Complete for the scope listed in the README. Verified with unit tests, storage tests and a headless browser run
against the production build.

## Stage 2 — Android app (source complete, device verification pending)

Delivered as a Capacitor 7 Android project with Kotlin code (see `docs/STAGE2_ARCHITECTURE.md`). The React Native / Expo option was evaluated and not chosen. Verification status is in `docs/TEST_REPORT.md`.

Still to do before this stage is complete: build the APK on Windows, run the JVM tests, check the app on a device, and verify at least one payment app's notification format.

### (Original plan, superseded)

Planned scope: the same features and the same data model, with native storage (SQLite), native notifications and
biometric lock. Reusable from Stage 1: the ledger rules, calculations, CSV code, restore format and their tests,
which are pure TypeScript with no browser dependencies. Components will be rewritten for React Native.

Platform notes:

- Expo Go cannot run native modules. The Android app needs a development build or EAS Build.
- The APK must be built on your machine (Android Studio) or with EAS Build. Build tooling was not available in
  the environment used for Stage 1.

## Stage 3 — Automatic UPI detection hardening (foundation built in Stage 2)

The listener, queue, parser and review screens exist. What remains: verifying each app's real notification format on a device (see `docs/NOTIFICATION_LISTENER.md`), adding `FLAG_SECURE`, and deciding on Google Play policy.

Planned design, to be implemented and documented in `docs/notification_tracking.md`:

- A Kotlin `NotificationListenerService`, enabled by the user in Android settings.
- Filters limited to a list of supported payment apps chosen by the user. Other notifications are ignored and
  not stored.
- Parsing with per-app patterns and a confidence score. Low-confidence items go to a review queue and do not change
  balances.
- Duplicate detection by reference and by amount, time and merchant, shared with the web rules.
- Nothing is stored for OTPs, PINs or passwords. Notification text is not kept after it is parsed.

Limitations to expect: message formats change without notice, some apps show amounts only in images, and Google Play
policy restricts notification and SMS access, so the store listing may need a declaration or an alternative
(manual import) for public release.
