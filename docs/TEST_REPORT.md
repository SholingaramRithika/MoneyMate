# Final test report (Stage 2.1: build preparation)

Sandbox date: 2 December 2026. This report separates **executed**, **statically checked**, and **not run**.
Nothing is described as passing unless it was executed.

## 1. Executed in the build sandbox

| Check | How | Result |
| --- | --- | --- |
| TypeScript type check | `tsc -b` | **Pass**, 0 errors |
| Unit and storage tests | Vitest, 7 files | **Pass**, 85 of 85 |
| Production web build | `npm run build` | **Pass**, 48 precached files |
| Capacitor sync | `npx cap sync android` | **Pass** |
| Capacitor doctor | `npx cap doctor` | **Pass**, "Android looking great" (it notes the CLI 9 is newer; this project deliberately uses 7 for Node 22) |
| Lint | `oxlint` | **0 errors, 17 warnings. All 17 are in Phase 1 files.** The Stage 2 files have no warnings. |
| Browser: Stage 1 smoke test | Headless Chromium on the production build, `e2e/smoke.py` | **Pass**, 9 of 9 |
| Browser: review queue | Headless Chromium, `e2e/review_flow.py` | **Pass**, 7 of 7 |
| Clean unpack of the Android source ZIP, then install, typecheck, test, build, sync, doctor | Empty folder | **Pass** (run again on the final ZIP, see section 5) |

Browser tests ran after the security and candidate refactors, so the review queue and the lock logic were exercised
together with the Stage 1 flows.

## 2. Statically checked (no compiler available)

These checks were done by reading and searching the source. They do **not** prove the code compiles.

| Check | Method | Result |
| --- | --- | --- |
| Capacitor API calls used by the Kotlin plugin | Compared with the real Capacitor 7.6 source in `node_modules/@capacitor/android`: `getContext()`, `getActivity()` (returns `AppCompatActivity`), `getString`, `getArray` (returns `JSArray`), `JSObject.put` overloads, `BridgeActivity.registerPlugin`, `@CapacitorPlugin` and `@PluginMethod` | Signatures match |
| Java target consistency | Capacitor's generated `capacitor.build.gradle` sets Java 21. Kotlin `jvmTarget` now also 21. | **Fixed.** It was 17 and would have failed the build with "Inconsistent JVM-target compatibility". |
| Android resource references | Script checked every `@color`, `@string`, `@style`, `@drawable`, `@mipmap`, `@xml` reference in `res/` and the manifest against definitions | **Fixed.** `colors.xml` was missing, so `@color/colorPrimary` would not have resolved. Now all resolve. |
| Manifest notification listener | Checked `exported`, `permission`, and the intent-filter action | **Fixed.** It was `exported="false"`, so Android could not bind the listener. Now `true`, protected by `BIND_NOTIFICATION_LISTENER_SERVICE`. |
| API levels | Searched for APIs newer than the minimum | **Fixed.** `java.time`, `java.util.Base64` and `PBKDF2WithHmacSHA256` need Android 8.0 (API 26). `minSdkVersion` changed from 23 to 26. |
| Gradle versions | Read `gradle-wrapper.properties` and root `build.gradle` | Gradle 8.11.1 with AGP 8.7.2 and Kotlin 2.0.21. This combination is standard. |
| Braces and parentheses balance, package declarations match folders | Script over all `.kt` files | **Pass** for all 11 Kotlin files |
| Removed a redundant dependency | `androidx.fragment:fragment-ktx` removed; `biometric` brings the fragment library | Done |

## 3. Not run (these need your Windows laptop or a phone)

| Check | Why not run here | Where it is run |
| --- | --- | --- |
| Kotlin compilation | Maven Central and Google's Maven repository are unreachable from this sandbox (re-checked for this stage) | `gradlew assembleDebug` |
| JVM unit tests: `UpiNotificationParserTest` (shared fixtures, confidence), `PinHasherTest` | Gradle and JUnit could not be downloaded | `gradlew testDebugUnitTest` |
| **APK generation** | Android SDK and Gradle distribution unreachable | `gradlew assembleDebug` |
| Startup, splash, icon, status bar, rotation | No device or emulator | Device checklist SPL-1 to SPL-6 |
| Dashboard, transactions, accounts, transfers, CSV, backup | Ran in desktop Chromium, not the Android WebView | Device checklist DSH, TXN, ACC, TRF, CSV, BKP |
| Local persistence and offline inside the WebView | Not run on Android | PER, OFF |
| PIN lock, lockout, timeout | Native code not executed | PIN-1 to PIN-10 |
| Biometric unlock | No device with an enrolled biometric | BIO-1 to BIO-4 |
| Notification access flow | No device | NTF-1 to NTF-6 |
| Pending review, approval, duplicates, reconciliation on a device | The web logic is tested in Chromium; the native queue is not | REV, DUP, REC |
| Real payment notifications from any UPI app | No device, no accounts, no real notifications | `docs/UPI_NOTIFICATION_VERIFICATION.md` |

## 4. Bugs found and fixed in this stage

| # | Bug | Severity | Fix |
| --- | --- | --- | --- |
| 1 | Kotlin target 17 vs Capacitor target 21 | Build-breaking | Kotlin `jvmTarget = '21'`; removed my conflicting `compileOptions` |
| 2 | `colors.xml` missing; theme referenced `@color/colorPrimary` | Build-breaking | Added `colors.xml` with brand colours |
| 3 | Notification listener `exported="false"` | Functional: listener would never bind | `exported="true"`, protected by permission |
| 4 | `minSdk` 23 with APIs needing 26 (`java.time`, `Base64`, PBKDF2-SHA256) | Crash on Android 6–7 when setting a PIN or parsing | `minSdk` 26 (Android 8.0). This drops Android 6 and 7; see limitations. |
| 5 | `Plugin.getActivity()` cast to `FragmentActivity` | Warning only | Typed without a cast |
| 6 | `JSObject.NULL` used rather than `JSONObject.NULL` | Risk | Uses `JSONObject.NULL` |
| 7 | Lock could show with no working unlock method (PIN not set and no biometric) | Lockout risk | Lock only shown when an unlock method exists |
| 8 | Lock state set inside an effect; brief unlocked view before native status known | Privacy window | Cover shown while status is read |
| 9 | Adaptive icon background white (mark invisible) and template theme colours | Visual | Emerald background and brand colours |
| 10 | `Modal` wrote a ref during render | Lint, React rule | Ref updated in an effect |
| 11 | Stage 2 hook exports mixed with components; `setState` synchronous in effects | Lint | Moved to `securityState.ts` and `candidatesState.ts`; `sourceName` moved to `src/native/sourceName.ts` |

## 5. Final clean-unpack verification

Performed on the final source ZIP in an empty folder (see the result line in the final message). Steps:
unpack, `npm install`, `npx tsc -b`, `npx vitest run`, `npm run build`, `npx cap sync android`, `npx cap doctor`.

## 6. Verdict

- The **web app** is built, type-checked, tested (85 tests) and browser-tested (16 browser checks).
- The **Android project** has been reviewed and corrected. Its configuration is consistent with Capacitor 7's own
  build files and its APIs match the Capacitor source.
- The **Kotlin code has not been compiled** and the **APK has not been generated**. Do not treat this project as
  compile-verified until `gradlew assembleDebug` succeeds on your machine.
