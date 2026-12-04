# Permissions and privacy

## Permissions the Android app requests

| Permission | Why it is needed | When it is used | Can be revoked |
| --- | --- | --- | --- |
| `INTERNET` | Required by the WebView to load the app's assets from the device. **PennyPilot sends no financial data to any server.** The permission is also present in the template. | Not used for finance data. | Not applicable |
| Notification access (`BIND_NOTIFICATION_LISTENER_SERVICE`, granted by the user in Android settings) | To read notifications from the payment apps the user selects, so completed payments can be proposed for review. | Only for apps in the user's selected list. Other notifications are dropped without being read. | Yes: Android settings → Notification access, or the "Open Android notification settings" button |
| `USE_BIOMETRIC` | To offer fingerprint or face unlock for the app lock. | Only when the user enables biometric unlock. | Yes, by turning biometric unlock off, or by revoking the permission in Android |

PennyPilot does not request contacts, SMS, location, storage, camera or microphone access.

## What notification access allows, and what it does not

PennyPilot's listener:

- **Reads** the title and text of a notification only if its app is on the user's selected list.
- **Parses** the text for a completed payment: amount, payee, date, time, optional reference and optional account
  hint. Anything else is discarded.
- **Stores** only the parsed fields in a local queue. The original title and text are not saved.
- **Never** reads other apps' databases, files, or storage. It uses only the notification data that Android gives
  to a notification listener.
- **Never** stores or logs one-time passwords, PINs, passwords or card numbers. Messages that look like these are
  rejected by the parser before anything is stored.
- **Never** changes a balance. A detected payment is a *candidate* and counts only after the user approves it in
  the Review screen.
- **Never** sends data off the device.

## Data stored on the device

| Data | Where | Protection |
| --- | --- | --- |
| Transactions, accounts, budgets, goals, categories | WebView IndexedDB (app private storage) | Protected by Android's app sandbox. Not included in Android backups (`allowBackup=false`). |
| Pending detections | App private files directory, JSON lines | Sandbox. Removed after the web layer stores them. |
| PIN hash, failed-attempt count, lockout time, selected payment apps | Encrypted SharedPreferences (AES-256-GCM, keys in Android Keystore) | Encrypted at rest. The PIN itself is never stored. |
| PIN hash format | PBKDF2-HMAC-SHA256, 210,000 iterations, 16-byte random salt, constant-time comparison | Standard password hashing. |

Backups: Android's automatic backup is disabled (`allowBackup=false`), so app data is not copied to Google Drive
or other cloud backups. Users keep their own backup with Settings → Export JSON.

## Security controls

- **PIN:** 4 to 6 digits. Five wrong attempts cause a 30-second lockout. Obvious PINs such as 1234 or 0000 are refused.
- **Biometrics:** Android's `BiometricPrompt` with strong biometrics only. The PIN is the fallback.
- **Lock timing:** on cold start, and after the app has been in the background for the chosen time (immediately, 30 seconds, 2 minutes or 10 minutes).
- **Screen content:** the app does not block screenshots. This is a known gap (see LIMITATIONS).
- **Logs:** the listener and the plugin do not log notification content, amounts or PINs.

## Privacy information shown in the app

Settings → Automatic detection and security shows the list above in plain language. The same text is in this file.

## What the app does not do

- It does not read messages (SMS) or call logs.
- It does not connect to a bank or payment provider.
- It does not show a balance from a bank. The balance is a tracked balance from the starting amounts and recorded transactions.
- It does not identify which account a payment came from unless the notification states the last four digits and the user matches them.
