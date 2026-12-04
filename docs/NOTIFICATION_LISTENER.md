# Notification listener

## Status by app (honest)

| App | Package name (to be confirmed on a device) | Format checked on a device | Status |
| --- | --- | --- | --- |
| PhonePe | com.phonepe.app | No | **Not verified.** Detections are marked "Format not verified" and capped at 0.6 confidence. |
| Google Pay | com.google.android.apps.nbu.paisa.user | No | **Not verified.** |
| Paytm | net.one97.paytm | No | **Not verified.** |
| BHIM | in.org.npci.upiapp | No | **Not verified.** |
| Amazon (Amazon Pay) | in.amazon.mShop.android.shopping | No | **Not verified.** |

**No app is claimed as supported.** The parser uses generic UPI-style wording (for example "You paid ₹450 to X").
Real notifications may use different wording, may show the amount only in an image, or may not match at all.
The fixtures in `fixtures/notification-cases.json` are synthetic test wording written for this project. They are
not copies of real notifications.

## How to verify an app (required before it can be called supported)

1. Install the app on a test Android device with a test UPI account.
2. Make a small payment and a refund, and trigger a failed and a pending payment if the app allows it.
3. Copy the exact title and text of each notification from the notification shade, using a notification-log app
   on the test device only. Do not use real payee names or account numbers in fixtures; replace them.
4. Add the anonymised cases to `fixtures/notification-cases.json`, with the expected verdict.
5. Run the shared tests (`npm test` and the JVM tests in Android Studio). Fix the parser until every case passes.
6. Set `verified: true` for that app in both `src/native/paymentApps.ts` and `PaymentApps.kt`.
7. Record the device model, Android version, app version and date in `docs/TEST_REPORT.md`.

## Pipeline

```
Notification posted
  → PaymentNotificationListener.onNotificationPosted
      1. not on the user's list?  → dropped, not read
      2. read title and text
      3. UpiNotificationParser.parse  → rejected (not a completed payment) → dropped
      4. DetectionQueue.append (fingerprint repeat check within 10 minutes)
  → web app (on open, on resume, every 30 seconds)
      5. readPendingDetections
      6. ingestDetections: duplicate of a transaction, a pending item or a rejected item → dropped
      7. store as a pending candidate
      8. ackPendingDetections (only after storage succeeds)
  → user review
      approve → one transaction, balance changes once
      edit    → fields change, still pending
      reject  → closed, fingerprint remembered
      mark duplicate → closed, balance unchanged
```

## Failure behaviour

- A malformed notification is caught and ignored. It cannot stop the listener.
- If the app is closed, detections stay in the native queue until the app opens. The queue keeps the newest 500.
- If the web layer crashes between reading and storing, nothing is lost, because records are removed from the
  native queue only after they have been acknowledged.
- A repeated notification (for example, when the app updates the same payment) is dropped natively within 10 minutes
  and again in the web layer by fingerprint.
