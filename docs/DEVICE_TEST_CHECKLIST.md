# Device test checklist (Android APK)

Use this on a real Android phone (Android 8.0 or newer) after installing the debug APK. Tick each box.
For any failure, write the **test ID**, what you did, what you saw, and a screenshot. Send those to whoever is helping.

**Before you start**

- Install the APK (see `ANDROID_SETUP_WINDOWS.md`, Part 6).
- Note your phone model, Android version and the date: ______________________
- Start from a clean install: uninstall PennyPilot first if an old version is present.
- Result key: ✅ pass · ❌ fail · ⚠️ partly works · ⏭ not tested (say why).

---

## A. Application startup and splash (SPL)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| SPL-1 | Tap the PennyPilot icon for the first time | Emerald splash screen with the PennyPilot mark appears, then fades to the welcome page. No crash. | ☐ | |
| SPL-2 | Force-close the app (Recent apps → swipe away), then reopen | Splash shows briefly, then the app opens where it was or at the start. | ☐ | |
| SPL-3 | Look at the icon on the home screen and in the app drawer | Emerald rounded icon with the white line and tangerine dot. Not the default Capacitor icon. | ☐ | |
| SPL-4 | Look at the top status bar while the app is open | Emerald status bar with white icons (readable). | ☐ | |
| SPL-5 | Rotate the phone to landscape and back | Layout adjusts; no crash; no content cut off. | ☐ | |
| SPL-6 | Check the app name in Settings → Apps | "PennyPilot". | ☐ | |

## B. Onboarding and dashboard (DSH)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| DSH-1 | Tap **Get started**, enter a name, set starting balance 25000, skip optional steps, finish | Dashboard shows balance ₹25,000. | ☐ | |
| DSH-2 | Tap **Hide balance** on the dashboard, then **Show balance** | Balance masked with dots, then shown again. | ☐ | |
| DSH-3 | Open the navigation (bottom bar on phone, or menu) and visit each page: Transactions, Budgets, Analytics, Goals, Bills & recurring, Import CSV, Review payments, Settings | Each page opens. No blank screens, no crash. | ☐ | |
| DSH-4 | Add an expense from the **+** / Add transaction button | Expense appears in Transactions; balance drops; dashboard updates without restart. | ☐ | |
| DSH-5 | Scroll the dashboard on a small phone | No text cut off, no horizontal scrolling. | ☐ | |

## C. Transactions (TXN)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| TXN-1 | Add an expense ₹450 "Lunch", category Food | Appears with the right category and −₹450. | ☐ | |
| TXN-2 | Add an income ₹5,000 "Client" | Appears green with +₹5,000. | ☐ | |
| TXN-3 | Add a refund ₹100 | Labelled **Refund**; increases balance; reduces spending. | ☐ | |
| TXN-4 | Edit a transaction (change amount) | Balance and totals update. | ☐ | |
| TXN-5 | Delete a transaction (confirm) | Removed; balance restored. | ☐ | |
| TXN-6 | Try to save with empty amount, zero amount, letters, or a future date | Clear error message; nothing saved. | ☐ | |
| TXN-7 | Search for a word from a description | Only matching transactions shown. | ☐ | |
| TXN-8 | Filter by type and by category | List narrows correctly. | ☐ | |

## D. Multiple accounts (ACC)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| ACC-1 | Settings → Accounts → add "Bank" (starting 10000) and "UPI wallet" (starting 500) | Both listed with the right starting balances. | ☐ | |
| ACC-2 | Dashboard → Accounts panel | Shows each account's balance. | ☐ | |
| ACC-3 | Add an expense linked to "UPI wallet" ₹200 | Wallet balance drops to ₹300; total drops by ₹200. | ☐ | |
| ACC-4 | Edit an account name | Name changes everywhere. | ☐ | |
| ACC-5 | Delete an account that has transactions | Confirmation shown; transactions kept; total unchanged. | ☐ | |

## E. Transfers (TRF)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| TRF-1 | Note the total balance. Transfer ₹1,000 from Bank to UPI wallet | Bank −₹1,000; wallet +₹1,000. | ☐ | |
| TRF-2 | Check the total balance after TRF-1 | **Unchanged.** A transfer is not income or spending. | ☐ | |
| TRF-3 | Check Analytics → spending and income totals | Transfer does **not** appear as spending or income. | ☐ | |
| TRF-4 | Try a transfer from an account to itself | Error: "Choose two different accounts." | ☐ | |

## F. CSV import and export (CSV)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| CSV-1 | Settings → Export CSV | A file is saved or shared; open it on a laptop. Columns: Date, Time, Type, Amount, Category, Description, Account, Payment method, Reference, Notes. | ☐ | |
| CSV-2 | Import CSV → choose a file with 3 valid rows, 1 duplicate of an existing row, 1 row with date `31/02/2026` | Preview shows Ready, Duplicate, Error. Only ready rows imported after confirming. | ☐ | |
| CSV-3 | Check that the imported rows match the file | Amounts and dates correct; no change to unrelated transactions. | ☐ | |
| CSV-4 | Export after import and compare counts | Count increased by the number imported. | ☐ | |
| CSV-5 | Import a file that is not CSV (for example a `.jpg`) | Clear message; nothing imported. | ☐ | |

## G. Backup and restore (BKP)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| BKP-1 | Settings → Export JSON backup | File saved. | ☐ | |
| BKP-2 | Settings → Reset all data (type RESET) | Data cleared; onboarding returns. | ☐ | |
| BKP-3 | Restore the JSON backup | Data returns: transactions, accounts, categories. | ☐ | |

## H. Local persistence (PER)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| PER-1 | Note the balance. Force-close the app. Reopen it. | Same balance; same transactions. | ☐ | |
| PER-2 | Restart the phone. Open the app. | Same data. | ☐ | |
| PER-3 | Make a change, then close the app within 2 seconds | Change is still there after reopening. | ☐ | |

## I. Offline mode (OFF)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| OFF-1 | Turn on **Airplane mode** (Wi-Fi and mobile data off). Open the app from the icon. | App opens; dashboard shows data. | ☐ | |
| OFF-2 | With airplane mode on, add a transaction and open Analytics | Transaction saved; charts show it. | ☐ | |
| OFF-3 | Turn airplane mode off. Reopen the app. | Data still present. No error. | ☐ | |

## J. PIN lock (PIN)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| PIN-1 | Settings → Automatic detection and security → App lock → **Set a PIN**. Enter `2580` twice. | "App lock is on". | ☐ | |
| PIN-2 | Try to set PIN `1234` or `0000` or `1111` | Refused: "Choose a less obvious PIN." | ☐ | |
| PIN-3 | Set lock timeout to **Immediately**. Press the Home button. Reopen PennyPilot. | Lock screen shows. | ☐ | |
| PIN-4 | Enter a wrong PIN once | "Incorrect PIN. 4 attempts left…". | ☐ | |
| PIN-5 | Enter a wrong PIN five times in total | "Too many attempts. Try again in 30 seconds." Keypad blocked for about 30 seconds. | ☐ | |
| PIN-6 | Wait 30 seconds, enter `2580` | Unlocks; dashboard shows. | ☐ | |
| PIN-7 | Set timeout to **30 seconds**. Background the app for 10 seconds, then reopen. | No lock screen. | ☐ | |
| PIN-8 | Background for more than 30 seconds, reopen | Lock screen shows. | ☐ | |
| PIN-9 | Change PIN with the wrong current PIN | Refused: "The current PIN is not correct." | ☐ | |
| PIN-10 | Remove PIN with the correct PIN | Lock off; app opens without a PIN. | ☐ | |

## K. Biometric authentication (BIO)

Requires a fingerprint or face enrolled in Android settings. If not, mark ⏭ and say so.

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| BIO-1 | With a PIN set, turn on **Require biometrics to unlock** | Switch turns on. If biometrics are not enrolled, switch is disabled with the explanation. | ☐ | |
| BIO-2 | Lock the app, tap the fingerprint icon on the lock screen, and use your finger or face | App unlocks. | ☐ | |
| BIO-3 | Lock the app, tap the fingerprint icon, then tap **Use PIN** / cancel | Message: "Biometric unlock was cancelled. Enter your PIN…". PIN still works. | ☐ | |
| BIO-4 | Use a wrong finger several times | Prompt says it does not match; eventually falls back; PIN still works. | ☐ | |

## L. Notification access (NTF)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| NTF-1 | Settings → Automatic detection → **Open Android notification settings** | Android's "Notification access" screen opens. PennyPilot is listed. | ☐ | |
| NTF-2 | Turn PennyPilot **on** in that screen, confirm, return to the app | Notification access shows **On**. | ☐ | |
| NTF-3 | Turn PennyPilot **off** in that screen, return | Shows **Off**; banner on dashboard asks to turn it on. | ☐ | |
| NTF-4 | With access on, select no payment apps | Nothing is read. Test UPI-2 (below) produces no entry. | ☐ | |
| NTF-5 | Tick one app (for example PhonePe) | Saved; still shown as **Not verified**. | ☐ | |
| NTF-6 | Tap **Check again** | Message shows the number of new payments for review (may be 0). | ☐ | |

## M. Pending transaction review (REV)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| REV-1 | Review payments → Paste a notification. Paste: `You paid ₹320.00 to Blinkit on <today's date> via UPI. Ref 9988776655` → **Check and add to review** | "Added to Waiting for review." Card shows Blinkit, ₹320, Pasted text, Not verified. | ☐ | |
| REV-2 | Check the dashboard balance | **Unchanged.** Pending items do not change the balance. | ☐ | |
| REV-3 | Tap **Edit** on the card, change the amount to 350, tap **Save changes** | Card shows ₹350; balance still unchanged. | ☐ | |
| REV-4 | Tap **Approve**, check the form, tap **Approve and add** | Card leaves the list; transaction appears in Transactions; balance drops by ₹350 once. | ☐ | |
| REV-5 | Paste a different notification and tap **Reject** | Removed from list; balance unchanged; pasting the same text again says it was handled. | ☐ | |
| REV-6 | Paste the pending notification `Payment of ₹600 to Zomato is pending. Ref 1122334455` | Refused: "It describes a payment that is still pending." | ☐ | |
| REV-7 | Paste an OTP message `Your OTP is 448812 to pay ₹900.` | Refused: "…sensitive message, so it was not stored." Nothing appears in review. | ☐ | |

## N. Duplicate detection (DUP)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| DUP-1 | Paste the Blinkit notification from REV-1 again after approving it | "Already known." No second entry. | ☐ | |
| DUP-2 | Add a manual expense ₹200 "Chai", then paste `You paid ₹200 to Chai on <today> via UPI. Ref 5555555` | Review item created **or** flagged as possible duplicate. Record which happened and whether the balance changed. | ☐ | |
| DUP-3 | On a pending card, tap **Mark as duplicate** and choose the matching transaction | Card closes; balance unchanged; status shown in history. | ☐ | |
| DUP-4 | Try to approve a candidate that matches an existing transaction | Refused: "This matches a transaction you already have. Use 'Mark as duplicate' instead." | ☐ | |

## O. Balance reconciliation (REC)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| REC-1 | Review payments → "How your balance is reconciled" card | Shows approved-from-notifications total, waiting-for-review total, and handled count. | ☐ | |
| REC-2 | Add pending items of ₹100 and ₹200, approve one | Approved total changes by only the approved amount; waiting total shows the other. | ☐ | |
| REC-3 | Compare: total balance change since start = (income − expenses + refunds) from the Transactions list | The two agree. | ☐ | |
| REC-4 | Accounts panel total equals the dashboard total (accounts + unlinked transactions) | Matches. | ☐ | |

## P. Stability and general (GEN)

| ID | Step | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| GEN-1 | Use the app for 15 minutes normally | No crash, no freeze. | ☐ | |
| GEN-2 | Press the phone's Back button on each page | Goes back a page; on the Dashboard, minimises the app (does not close abruptly). | ☐ | |
| GEN-3 | Press Back while a dialog is open | Dialog closes first. | ☐ | |
| GEN-4 | Battery saver on, then use the app | Still works. | ☐ | |

---

## Summary

| Area | Tests | Passed | Failed | Not tested (reason) |
| --- | --- | --- | --- | --- |
| Startup/splash | 6 | | | |
| Dashboard | 5 | | | |
| Transactions | 8 | | | |
| Multiple accounts | 5 | | | |
| Transfers | 4 | | | |
| CSV | 5 | | | |
| Backup | 3 | | | |
| Persistence | 3 | | | |
| Offline | 3 | | | |
| PIN lock | 10 | | | |
| Biometric | 4 | | | |
| Notification access | 6 | | | |
| Review | 7 | | | |
| Duplicates | 4 | | | |
| Reconciliation | 4 | | | |
| General | 4 | | | |

Tester: ______________________   Date: ______________   Device and Android version: ______________________
