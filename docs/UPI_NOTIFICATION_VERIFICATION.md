# UPI notification verification procedure

**Status of every payment app in PennyPilot: NOT VERIFIED.** This document lets you verify them yourself, on your own
phone, with your own payments. Until a test in this procedure passes for an app, PennyPilot must not be described as
supporting that app.

## 1. Ground rules

- Use **your own** accounts and **small amounts** (₹1–₹20 where possible).
- Pay only accounts you own, or a merchant you already plan to pay anyway. Do not pay strangers for testing.
- Do not record or share anyone else's name, phone number, UPI ID, account number or OTP.
- Before saving any notification text anywhere, **replace real names, UPI IDs, phone numbers and account digits** with
  placeholders, for example `Test Merchant`, `XXXX1234`, `ref 1111111111`.
- **Never** type your UPI PIN into PennyPilot. PennyPilot never asks for it and must never receive it.
- Every detection stays **pending** until you approve it. Nothing changes your balance without you tapping Approve.

## 2. What you need

- The PennyPilot APK installed and the device testing checklist's onboarding complete (DSH-1).
- The payment app(s) you want to test, logged in, with a working bank account.
- Notification access granted to PennyPilot (checklist NTF-2), and the target app ticked (NTF-5).
- A pen and paper, or a notes file on your laptop, for the verification log in section 6.
- Screenshots: the notification shade (pull down the status bar) and the PennyPilot review card, redacted as above.

## 3. Scenarios to run, per app

Run each scenario on **each app you want to verify**. Record the result in the log.

| Code | Scenario | How to make it happen | What PennyPilot should do |
| --- | --- | --- | --- |
| S1 | Completed payment to a person (debit) | Send ₹5 to your own second UPI account or a friend who agrees | Candidate: **expense**, amount ₹5, payee = the person's name as shown, date and time of payment |
| S2 | Completed payment to a merchant (debit) | Pay a small bill or a merchant you already plan to use | Candidate: **expense**, merchant name, amount, date and time |
| S3 | Money received (credit) | Ask for ₹5 from your second account | Candidate: **income**, payer name, amount, date and time |
| S4 | Refund | Only if the app supports a refund: refund a test payment | Candidate: **refund** (not income). If the app says "Refund", record what appears. |
| S5 | Failed payment | Try a payment to an invalid UPI ID, or with insufficient balance | **No candidate.** Rejected as failed. |
| S6 | Pending payment | Only if the app shows a pending state | **No candidate.** Rejected as pending. |
| S7 | Promotional notification | Wait for or trigger an offer notification | **No candidate.** Rejected as promotional. |
| S8 | Payment request | Ask someone to request money from you, or request from your second account | **No candidate.** Rejected as a request. |
| S9 | OTP or login notification | Trigger a login or OTP message | **No candidate.** Never stored. |
| S10 | Same payment notification shown twice (for example, updated or re-posted) | Open the notification again after S1 | **One** candidate only, or a duplicate. |

If the app cannot produce a scenario (for example, no refund option), write "cannot produce" in the log. Do not skip
silently.

## 4. Step by step, for one scenario

1. Note the time on the phone.
2. Make the payment or trigger the event (table above).
3. Wait for the notification. Pull down the status bar and read it.
4. **Copy the exact title and text** of the notification from the shade into the log (redacted per section 1). Also take
   a screenshot.
5. Open PennyPilot. Wait up to 30 seconds (the app checks for new detections when it opens, when it returns to the
   foreground, and every 30 seconds while open). Open **Review payments**.
6. Compare what PennyPilot shows with what you know. Fill in the log:
   - **Source application** (the card's badge)
   - **Merchant** (the card's name)
   - **Amount** (the card's amount)
   - **Date and time** (the card's date and time, compared with your phone clock)
   - **Transaction type** (Expense, Income or Refund)
   - **Parsing confidence** (Low, Medium or High, and the bar)
   - **Account** (the account hint, if the notification shows digits)
7. Check the dashboard balance. It must be **unchanged** while the item is pending.
8. Do not approve yet unless the scenario is S1–S4 and every field is correct. Approve only then, and record it.

## 5. Duplicate handling checks

- **D1:** after approving S1, paste the same notification text again (Review → Paste). Expected: "Already known."
- **D2:** after approving S1, open the same notification again on the phone, or wait for the app to re-post it.
  Expected: no second card.
- **D3:** add the same payment manually (same amount, date, description) as a transaction, then detect it. Expected:
  it is flagged as a duplicate or not created. Record which happened.
- **D4:** reject a card, then trigger the same payment again. Expected: it does not come back.

## 6. Verification log (copy this table for each app)

**App:** ______________  **Package name** (from Settings → Apps → app → App info, or `adb shell pm list packages | findstr -i <name>`): ______________________
**Device model:** ______________  **Android version:** ______________  **App version:** ______________  **Date:** ______________

| Code | Notification title (redacted) | Notification text (redacted) | Expected type | Shown type | Merchant ok? | Amount ok? | Date/time ok? | Confidence shown | Balance unchanged while pending? | Pass / Fail / Cannot produce | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S1 | | | Expense | | ☐ | ☐ | ☐ | | ☐ | | |
| S2 | | | Expense | | ☐ | ☐ | ☐ | | ☐ | | |
| S3 | | | Income | | ☐ | ☐ | ☐ | | ☐ | | |
| S4 | | | Refund | | ☐ | ☐ | ☐ | | ☐ | | |
| S5 | | | No candidate | | | | | | | | |
| S6 | | | No candidate | | | | | | | | |
| S7 | | | No candidate | | | | | | | | |
| S8 | | | No candidate | | | | | | | | |
| S9 | | | No candidate, never stored | | | | | | | | |
| S10 / D1–D4 | | | One candidate / duplicate | | | | | | | | |

**Source application shown on card:** ______________  **Correct?** ☐ yes ☐ no

## 7. Decision rule: when may an app be called "verified"?

An app may be marked verified only when **all** of these are true:

1. S1, S2 and S3 pass for that app (fields correct, pending, not counted until approved).
2. S5, S6 and S9 produce no candidate, and S7 and S8 produce no candidate.
3. D1 and D2 pass.
4. At least one merchant name and one amount come from the real notification, not from the defaults.
5. The redacted real notification texts are added to `fixtures/notification-cases.json` with the expected result, and
   `npm test` and the JVM tests still pass.

Then, and only then:

- set `verified: true` for that app in `src/native/paymentApps.ts` and in `PaymentApps.kt`;
- rebuild and resync (`npm run build`, `npx cap sync android`);
- update `docs/NOTIFICATION_LISTENER.md` and `docs/TEST_REPORT.md` with the date, device and test results.

Until then, the app shows **"Format not verified"** and caps confidence at 0.6. That is intentional.

## 8. What a failure means

- **Wrong amount or merchant:** the regex does not match this app's wording. Add the redacted text to the fixtures and
  change the parser in both TypeScript and Kotlin, then rerun the tests.
- **A failed payment becomes a candidate:** the wording contains a word the rejection list does not cover. Add a
  fixture and a rejection rule.
- **No candidate at all for a real payment:** the listener did not see the notification. Check that PennyPilot is
  turned on in notification access and that the app is ticked. Some apps show payments only in a custom view that
  Android does not expose to listeners. Record "no notification exposed" as the result.
- **Balance changed before approval:** this is a serious bug. Stop and report it immediately.
