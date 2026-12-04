# Limitations (Stage 1, web / PWA)

- **Single device.** Data is stored in the browser's IndexedDB. Clearing site data erases it. Use Settings → Export
  JSON regularly.
- **No automatic transaction capture.** Transactions come from manual entry or CSV import only.
- **Tracked balance, not a bank balance.** The balance is calculated from the starting amounts you enter and the
  transactions you record. It does not read your bank.
- **Storage limits.** Browsers may limit how much site data is kept, and may clear it under storage pressure. Install
  the app to the home screen to ask the browser to keep it.
- **Currency.** Amounts are formatted in the chosen currency. Exchange rates are not applied, so use one currency per
  account set.
- **No authentication.** Anyone with access to the unlocked browser profile can see the data. A PIN lock is planned for
  the Android app.
- **CSV only.** Spreadsheet files must be saved as CSV first.

## Stage 2: Android app

- **Not compiled or installed in this delivery.** The Kotlin code, Gradle configuration and resources have been
  written, but no APK was built here because the Android SDK and Google's Maven repository were unreachable from
  the build sandbox. Build it on Windows as described in `docs/ANDROID_SETUP_WINDOWS.md`.
- **No payment app is verified.** Every app is marked "Format not verified". Detections are capped at 0.6
  confidence and always need approval.
- **Parser coverage is limited to common wording.** Notifications that show the amount only in an image, use
  unusual wording, or are split across several notifications will not be detected.
- **Notification access is a broad permission.** Android grants it per app, not per payment app. The app limits
  what it reads to the selected payment apps, but users must trust that limit.
- **Google Play policy.** Apps that read notifications are subject to a review of their purpose. A public release
  may need a policy declaration, an in-app disclosure, or the removal of automatic detection.
- **Origin change.** The Android app (`https://localhost` in the WebView) does not see the data of the PWA in a
  browser. Users must export a JSON backup from the PWA and restore it in the app.
- **Backups.** Android's automatic backup is disabled, so an uninstall or a phone change loses the data unless the
  user has made a JSON backup.
- **Screenshots are not blocked.** `FLAG_SECURE` is not set, so the app can be screenshotted. This is a deliberate
  gap for now; it should be added before release.
- **PIN recovery.** There is no PIN recovery. Forgetting the PIN means clearing the app data, which deletes the
  finance data unless a backup exists.
- **Lock timing.** The lock is checked when the app returns to the foreground. A process killed by the system while
  in the background is locked on next start, so the timeout setting does not apply to that case.
- **Release signing.** Only a debug APK is documented. A release build needs a signing key that is not part of this
  project.
- **Capacitor version.** Capacitor 7 is used because the CLI version 9 needs Node 24. Upgrade when your Node version
  allows it.

## Stage 2.1: build preparation

- **Kotlin and the APK are not compile-verified in the build sandbox.** The first real compile is on your Windows
  laptop (`gradlew assembleDebug`). Expect that a first compile may still reveal a small error; send the first `e:`
  line and it can be fixed quickly.
- **Minimum Android version is 8.0 (API 26).** Android 6 and 7 devices cannot install the app. This was necessary
  because the parser and the PIN code use APIs introduced in Android 8.0. Lowering it would need extra code paths.
- **Android Studio must provide JDK 21.** Capacitor 7 requires Java 21. An older Android Studio with only JDK 17 will
  fail to build.
- **Lock screen is not blocked from screenshots** (`FLAG_SECURE` not set). Known gap.
- **Lock is only enforced while the app process is alive or when it is reopened.** If Android kills the app while it
  is in the background, the lock applies on next start, not at the moment of the timeout.
- **Notification listener and biometrics cannot be tested in Chromium.** They are only verified by the device
  checklist.
- **No payment app is verified.** See `docs/UPI_NOTIFICATION_VERIFICATION.md`.
- **Capacitor is pinned to 7.6.** The CLI 9 requires Node 24. Upgrade is a separate task.
- **Only a debug APK is documented.** Release signing and Play Store policy are outside this stage.
