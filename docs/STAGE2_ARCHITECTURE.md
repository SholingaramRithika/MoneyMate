# Stage 2 architecture decision

## Decision

Use **Capacitor 7** to wrap the existing React + TypeScript PWA in an Android WebView, and add **Kotlin** code for the
parts that the web platform cannot do: the notification listener, the PIN store, biometrics and the bridge.

Reasons:

1. **The existing app is reused, not rewritten.** The ledger rules, calculations, CSV code, backup and restore,
   the IndexedDB schema and migrations, the UI and the tests are all kept. A rewrite would have to rebuild and
   re-verify every financial rule.
2. **The native parts are small and well-defined.** There are five things that need Android APIs: notification
   access, the detection queue, PIN storage, biometrics and the back button. Capacitor's plugin model gives a
   narrow bridge for them.
3. **Android-only APIs are available directly.** `NotificationListenerService`, `EncryptedSharedPreferences`
   and `BiometricPrompt` are first-class Android APIs. Writing them in Kotlin means no third-party plugin is needed
   for the security-sensitive parts.
4. **Build path.** Capacitor generates a standard Gradle project that opens in Android Studio, so the APK is built
   with the normal Android toolchain.

## Comparison with React Native / Expo

| Criterion | Capacitor + Kotlin (chosen) | React Native / Expo |
| --- | --- | --- |
| **Reusable code** | Entire React app, all TypeScript domain logic, all 85 tests, all CSS and layout. | Domain logic (TypeScript) reusable. UI must be rewritten with React Native components. Tailwind-based screens, Recharts charts and the CSS theme must be replaced. |
| **Database migration** | None. The same IndexedDB schema runs in the WebView, with migrations v1→v3 unchanged. | Data must be moved to SQLite (expo-sqlite). A new migration path and an export/import bridge from IndexedDB are needed. |
| **Existing IndexedDB data** | Stays in the browser profile of the PWA origin. The Android WebView uses its own origin (`https://localhost`), so PWA data does not carry over automatically. Users move data with the existing JSON backup. The same is true for Expo, where the data must be read from the PWA by a separate path. | Same problem, plus a schema change. The PWA's IndexedDB cannot be read by a React Native app at all. |
| **SQLite compatibility** | Not needed. IndexedDB is persistent in the WebView. SQLite would be an optional later step. | SQLite is native to Expo and supports larger datasets and SQL queries. This is a real advantage for very large histories. |
| **Native notification listener** | Kotlin `NotificationListenerService` in the Android module, plus a Capacitor plugin for the bridge. Standard Android code. | Requires a custom Expo native module (Kotlin) or a development build. Expo Go cannot run it. Same Kotlin code, extra module wiring. |
| **Development complexity** | Low for the app; medium for the native bridge. Two languages (TypeScript, Kotlin). Gradle project is standard. | Higher to start: a new UI layer, new navigation, new charting, new testing setup. Expo adds EAS and config plugins for native work. |
| **APK generation** | `./gradlew assembleDebug` in Android Studio. No cloud service required. | Local `expo prebuild` plus Gradle, or EAS Build (cloud, needs an Expo account). |
| **Risk to Stage 1** | None. The PWA build is unchanged and continues to deploy. | High. Two code bases to keep in step. |

## Trade-offs accepted

- **WebView performance.** Heavy charts and long lists run in a WebView. On mid-range Android devices this is
  acceptable for this app's data volumes. Virtualised lists are an option if large histories appear.
- **Two runtimes.** The native code and the web code communicate through the bridge only. Each native method is
  listed in `src/native/bridge.ts` and implemented in `PennyPilotNativePlugin.kt`.
- **Offline.** In the WebView the app loads from local assets, so it works offline without the service worker.
  The service worker still registers inside the WebView and is harmless.
- **Origin change.** The Android app and the PWA are different origins, so their local data is separate.
  This is handled by the JSON backup and restore, which is already part of Stage 1.

## Why not a full rewrite now

A rewrite would replace working, tested financial code with new code that has not been verified. The approval for
Stage 2 asked to preserve Stage 1 and not to start a rewrite without explaining the trade-offs. This decision
document is that explanation. If Stage 3 or later needs SQLite or very large datasets, the React Native option
can be re-evaluated for that change alone.
