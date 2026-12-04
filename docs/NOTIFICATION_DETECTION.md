# Notification-based payment detection

Status at the end of Phase 5: the parsing rules, duplicate handling, review routing and per-app controls are
implemented and tested with synthetic fixtures. **No notification format has been verified on a real device.**
Until a format is verified, every detection from it is marked unverified, its confidence is capped at 0.6, and it
waits in the review queue.

## What MoneyMate can and cannot do

- It reads only notifications posted by apps that you have selected, and only after you grant Android notification
  access. Notifications from other apps are dropped before their text is read.
- It cannot read SMS messages. The app has no SMS permission and does not read the SMS inbox.
- It cannot read OTPs, UPI PINs, passwords or banking app data. Messages that look like an OTP or password request
  are rejected by the parser, and their text is not stored.
- It does not support every bank or payment app. Only the apps listed below have a built-in entry. You can add any
  other app by its package name, but its wording is then unverified and is not guaranteed to be parsed.
- It records nothing automatically. Every detection goes to the review queue, where you approve, edit, mark as a
  duplicate or reject it. Only approved payments change your balance.

## Supported apps

| App | Package name | Built-in entry | Wording verified on a device |
|---|---|---|---|
| PhonePe | `com.phonepe.app` | Yes | **No** |
| Google Pay | `com.google.android.apps.nbu.paisa.user` | Yes | **No** |
| Paytm | `net.one97.paytm` | Yes | **No** |
| BHIM UPI | `in.org.npci.upiapp` | Yes | **No** |
| Amazon Pay (Amazon shopping app) | `in.amazon.mShop.android.shopping` | Yes | **No** |
| Any bank app | the bank's package name | No: add it yourself in Settings | **No** |

Package names are the Play Store identifiers. Confirm them on your phone with
`adb shell pm list packages | grep -i <name>`, or in Android's App info screen, before you rely on them.

Banking apps are not listed because their package names have not been checked here. Add one in Settings by typing
its package name. The entry is validated, labelled with the package name, and marked unverified.

## Notification wording the parser recognises

These rules were written from typical payment-notification wording, and they are tested with synthetic fixtures in
`fixtures/notification-cases.json`. The real wording of each app may differ.

**Outgoing payments (expense):** "paid ₹X to Y", "sent ₹X to Y", "payment of ₹X to Y successful", "debited",
"spent", "withdrawn", "deducted", "transferred to".

**Incoming payments (income):** "received ₹X from Y", "credited", "deposited", "paid you ₹X", "sent you ₹X".

**Refunds:** "refunded", "reversed", "reversal".

**Rejected, never stored:**
- OTP, one-time password, passcode, CVV, password, or "do not share" wording (`sensitive_or_otp`)
- failed, declined, unsuccessful, not completed (`failed_or_declined`)
- pending, processing, initiated, in progress (`pending`)
- offers, cashback offers, rewards, discounts, sales (`promotional`)
- requests to pay, "wants to pay you", reminders, bills due (`payment_request`)
- messages that say both paid and paid-you (`no_direction`)
- no amount, or no completion wording (`no_amount`, `not_completed`)

**Extracted fields:**

| Field | How it is found | If absent |
|---|---|---|
| Amount | ₹, Rs, Rs., INR followed by a number, commas allowed | Rejected |
| Debit or credit | The direction wording above | Rejected if none or both |
| Merchant or recipient | The word after "to", "at" or "from", up to a stop word such as "on", "via", "ref" | Left empty. A review candidate shows "Unknown payee". |
| Date | "05-12-2026" or "05 Dec 2026" in the message; otherwise the time the notification was posted | Posted date |
| Time | "19:45" or "07:45 PM" in the message; otherwise the time the notification was posted | Posted time |
| Source app | The app that posted the notification | Always present |
| Reference | "Ref", "Transaction ID", "UTR", "txn" followed by at least six letters or digits that include a digit | Left empty |
| Account hint | "A/c XX1234", "account ending 1234" | Left empty |

When a message has no date or time of its own, the time the notification was posted is used. On the phone this is read
in the phone's timezone (Asia/Kolkata on a phone set to India). The web reference uses Asia/Kolkata explicitly, so its
results do not depend on the computer's timezone.

## Duplicate detection

Each payment has a fingerprint made of: type, amount to two decimals, date, the merchant name in lower case with only
ASCII letters and digits kept, and the reference. Notifications are often re-posted when they update. Re-posts of the
same payment therefore produce the same fingerprint and are not stored twice.

The check runs in two places:
1. **On the phone**, in the queue, a notification with the same fingerprint seen within 10 minutes is dropped.
2. **In the app**, a candidate is compared against pending candidates, approved candidates, rejected candidates and
   existing transactions, using the same rules as CSV import. A payment you rejected stays rejected when its
   notification is re-posted.

The fingerprint is built the same way on Android and in the web layer. A test checks the same literal strings on both
sides, and a German-locale test checks that decimal commas do not change the result.

## Review queue

Every detection becomes a candidate with status "Waiting for review", and it changes no balance until you approve it.
Each candidate shows the source app, the verification status, the amount, the date and time, the reference when
present, and a confidence level. For an unverified app, confidence cannot exceed 60%.

## Per-app controls

In Settings, each app has its own switch. Nothing is read from an app until its switch is on. A user-added package
can be removed from the list at any time. Turning an app off stops its notifications being read immediately.

## Setup on a Realme phone

Realme phones run realme UI, which is based on ColorOS. Menu names differ by version. Use the names shown on your
screen.

1. In MoneyMate, open Settings, then the notification detection section, and tap "Open Android notification settings".
   Turn on MoneyMate and confirm.
2. If you cannot find it: Settings, then Apps or Apps & notifications, then Special app access or Notification access.
3. Keep MoneyMate running: Settings, then Battery, find MoneyMate under app battery management, and choose Don't
   optimise or Unrestricted.
4. Allow background activity: Settings, then Apps, then App management, then MoneyMate, and turn on Auto-launch and
   Allow background activity where those options exist.
5. Optional: lock MoneyMate in the recent apps screen.
6. Test it with a small payment, then tap "Check again".

Realme and other ColorOS-based phones may stop background services aggressively. If detections stop arriving, check
steps 3 and 4 first.

## Testing on your Realme phone (not yet done)

No detection has been tested on a real device. The steps below are the procedure to follow.

1. Install the debug APK built from this source, and open it once.
2. Complete the setup steps above, and select only the apps you want to test.
3. Make a small payment in one selected app, such as a ₹1 transfer. Note the exact notification title and text
   shown on the phone. Redact any account numbers, phone numbers and references before you share them.
4. Tap "Check again" in MoneyMate. Note whether the payment appears in Review, and check each field against the
   notification: amount, direction, payee, date, time, reference.
5. Repeat the same payment's notification, for example by opening the app's notification again if it updates. Check
   that it is not listed twice.
6. Make an outgoing payment, an incoming one, and a failed or pending one. A failed or pending payment must not
   appear in Review.
7. Record the results per app in a table: app, version, wording, what was extracted, what was wrong. Send the
   redacted notification text for any wording that did not parse as expected, so the rules can be checked against it.

Only after a format has been checked on a device should it be marked verified in `paymentApps.ts` and
`PaymentApps.kt`. Those flags currently read false for every app.

## Verification status

| Check | Environment | Result |
|---|---|---|
| Parser and fingerprint, Kotlin, against shared fixtures | Kotlin compiler (kotlin-compiler 2.5.0), run here with `android/verify/verify-kotlin-parser.sh` | 131 checks, 0 failures, 7 fingerprints checked |
| Parser, TypeScript reference, against shared fixtures | Vitest | Pass, 28 tests |
| Duplicate detection, pending-only candidates, package rules, timezone, fixture sync | Vitest | Pass, 25 tests |
| Detection settings panel, rendered | Vitest with mocked bridge | Pass, 7 tests |
| JUnit tests in `android/app/src/test` | Not run. Needs Gradle, which cannot reach Maven here. | Run with `./gradlew testDebugUnitTest` on Windows |
| Listener, queue, plugin | Not compiled. Needs the Android SDK. | Build with `./gradlew assembleDebug` on Windows |
| Any real notification from any app | Not tested. | Pending your Realme test |

## Known limitations

- Wording differs between app versions and languages. Only English wording is handled.
- A payment with no payee is accepted with the payee shown as "Unknown payee", and its confidence is capped.
- A message that mentions an offer, even alongside a real payment, is rejected as promotional. This is deliberate.
- Multiple currencies are not handled. Only rupee amounts are recognised.
- Notifications are the only source. A payment that posts no notification is not detected.
