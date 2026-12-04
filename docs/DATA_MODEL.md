# Data model (IndexedDB `smartspend-db`, version 2)

| Store | Key | Contents |
| --- | --- | --- |
| `transactions` | `id` | Amount, type (`income`, `expense`, `transfer`), kind (`refund`), category, account, optional destination account, date, time, payment method, reference, notes, tags, source, recurring link |
| `categories` | `id` | Name, icon, colour, optional monthly budget, kind |
| `accounts` | `id` | Name, type, starting balance, colour |
| `recurring` | `id` | Name, amount, type, category, account, frequency, next date, end date, active flag |
| `goals` | `id` | Name, target, current amount, target date |
| `settings` | `key` (`app`) | Display name, currency, budgets, thresholds, hide-balance, onboarding time, quick categories |
| `notifications` | `id` | In-app messages (not used for automatic detection in Stage 1) |

Version 1 had every store except `accounts` and `recurring`. The migration adds those two stores and keeps all other
data.
