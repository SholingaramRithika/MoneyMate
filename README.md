# MoneyMate
### Your money. Your clarity. Your control.

**A smarter way to understand, organise, and manage your money.**

MoneyMate is a personal finance management application designed to bring everyday financial activities into one organised space. From tracking transactions and managing budgets to monitoring savings and understanding spending patterns, MoneyMate helps users take a more informed approach to their finances.

Combining a responsive web experience, offline-first data management, and native Android capabilities, MoneyMate aims to make personal finance tracking simpler, more accessible, and more intuitive.

---

## ✨ What is MoneyMate?

Managing money involves more than recording expenses. It means understanding where money goes, planning where it should go, and making better decisions along the way.

MoneyMate brings these activities together through a unified financial workspace.

Whether you want to monitor daily expenses, manage multiple accounts, plan monthly budgets, track savings goals, or explore automated transaction detection, MoneyMate provides tools to keep your financial activity organised.

**Our vision:** Make personal finance management accessible, insightful, and effortless.

---

## 🚀 Key Features

### 📊 Financial Dashboard
Get a clear overview of your financial activity.

- Track available balances.
- Monitor monthly income and expenses.
- View savings summaries.
- Follow daily and monthly budget progress.
- Review recent transactions.
- Explore upcoming bills and financial insights.

### 💳 Smart Transaction Management
Keep financial records organised in one place.

- Add, edit, and delete transactions.
- Categorise income and expenses.
- Manage refunds and account transfers.
- Search, filter, sort, and paginate transactions.
- Maintain payment references, notes, and tags.

### 🏦 Multiple Account Management
Organise financial activity across different accounts.

- Create and manage multiple accounts.
- Configure starting balances.
- Track individual account balances.
- View consolidated financial balances.
- Maintain accurate transfer calculations.

### 🎯 Budget Planning
Build better spending habits with structured budgets.

- Create monthly budgets.
- Set category-specific spending limits.
- Configure fixed or adaptive daily budgets.
- Monitor remaining allowances.
- Identify budget warnings and spending limits.

### 📈 Financial Analytics
Understand your spending through interactive visualisations.

- Daily, weekly, and monthly trends.
- Income versus expense comparisons.
- Savings trends.
- Category-wise expense analysis.
- Spending comparisons and financial insights.

### 💰 Savings Goals
Turn financial plans into measurable progress.

- Create personalised savings goals.
- Set target amounts and dates.
- Record contributions.
- Monitor progress towards targets.

### 🔔 Recurring Bills
Stay organised with scheduled financial commitments.

- Weekly, monthly, and yearly recurring schedules.
- Upcoming and overdue bill tracking.
- Pause or end recurring schedules.
- Record payments and automatically advance due dates.

### 📂 Import, Export, and Backup
Maintain control over financial information.

- Import transactions through CSV files.
- Automatically detect CSV columns.
- Preview records before importing.
- Identify duplicates and invalid entries.
- Export transaction history.
- Create and restore JSON backups.

### 📱 Offline-First Experience
Access your financial workspace conveniently.

- Installable Progressive Web App.
- Responsive desktop and mobile layouts.
- Offline access after application caching.
- Local data persistence through IndexedDB.
- Light, dark, and system appearance modes.

### 🤖 Android Transaction Detection
Reduce manual transaction entry through notification-based detection.

- Native Kotlin notification listener.
- Configurable payment-application monitoring.
- Transaction information extraction from eligible notifications.
- Duplicate notification detection.
- Transaction review and correction workflow.
- Custom notification source configuration.

*Detection depends on the notification content provided by each payment application and is subject to platform limitations.*

### 🔐 Application Security
Designed with privacy and user control in mind.

- PIN-based application lock.
- Biometric authentication where supported.
- Android secure preference storage.
- User-controlled notification permissions.
- Local-first financial data management.

---

## 🎨 Designed with Purpose

MoneyMate follows an **Emerald Luxury** visual identity.

| Design Element | Direction |
|---|---|
| Primary identity | Deep emerald |
| Supporting tones | Charcoal and refined neutrals |
| Accent | Champagne gold |
| Visual language | Selective glassmorphism and elegant gradients |
| Typography | Clean and readable |
| Experience | Responsive, consistent, and intuitive |
| Appearance | Light, dark, and system themes |

The goal is to create a financial application that feels modern and premium while keeping essential information easy to understand.

---

## 🛠️ Technology Stack

MoneyMate brings together modern web technologies and native Android development.

| Technology | Purpose |
|---|---|
| React | User interface |
| TypeScript | Application logic and type safety |
| Vite | Development and production build |
| Tailwind CSS | Styling and responsive design |
| Recharts | Financial visualisations |
| IndexedDB | Local data persistence |
| Capacitor | Web-to-Android integration |
| Kotlin | Native Android functionality |
| AndroidX Security Crypto | Secure preference storage |
| Vitest | Unit and storage testing |
| Playwright | Browser testing |
| Python | Browser test automation |

---

## 🏗️ System Architecture

MoneyMate separates the user interface, financial logic, local persistence, and native Android functionality into distinct application modules.

```text
                       MoneyMate
                           |
             +-------------+-------------+
             |                           |
       Web Application              Android Layer
             |                           |
       React + TypeScript              Capacitor
             |                           |
       UI Components                 Native Kotlin
             |                           |
       Finance Context            Notification Listener
             |                           |
       Financial Services          Notification Parser
             |                           |
       Ledger and Utilities        Duplicate Detection
             |                           |
          IndexedDB                  Review Queue
                                         |
                                  Secure Storage
```

### Core Modules

- **Components:** Reusable interface elements and layouts.
- **Context:** Financial state, security state, and theme management.
- **Pages:** Dashboard, transactions, budgets, analytics, goals, bills, and settings.
- **Services:** Financial data operations and notification services.
- **Storage:** IndexedDB persistence and data management.
- **Native:** Capacitor bridge and Android integrations.
- **Utilities:** Ledger calculations, formatting, CSV processing, and backup operations.
- **Android:** Kotlin notification processing and security functionality.

---

## ⚙️ Getting Started

### Prerequisites

- Node.js 20.19+ or Node.js 22+
- npm 10+
- Git
- Android Studio (for Android development)
- JDK 21 (for the current Android build configuration)
- Android SDK

### 1. Clone the Repository

```bash
git clone https://github.com/SholingaramRithika/MoneyMate.git
cd MoneyMate
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Start the Development Server

```bash
npm run dev
```

Open the local URL displayed in your terminal.

### 4. Create a Production Build

```bash
npm run build
```

The production files are generated in the `dist/` directory.

### 5. Preview the Production Build

```bash
npm run preview
```

### 6. Synchronise Android

```bash
npx cap sync android
```

### 7. Build the Android APK on Windows

Open the project in Android Studio or use Windows CMD:

```cmd
cd android
gradlew.bat assembleDebug
```

The generated APK is available at:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

For complete Windows configuration and installation instructions, see:

**[Android Setup Guide](docs/ANDROID_SETUP_WINDOWS.md)**

---

## 🧪 Testing and Verification

MoneyMate uses automated tests, browser checks, parser verification, and physical-device testing.

| Verification | Result |
|---|---|
| TypeScript checks | Passed |
| Web production build | Passed |
| Web unit and storage tests | Passed in the reported run |
| Browser smoke tests | Passed in the reported run |
| Notification parser tests | Passed in the reported run |
| Kotlin parser verification harness | 131 checks passed |
| Capacitor synchronisation | Passed |
| Windows Android debug APK build | Successful |
| FamApp notification detection | Tested on a physical Realme device |
| Android unit-test suite | Further investigation required |

### Physical Android Testing

The Android application was installed on a physical Realme device.

Notification access was enabled, a custom FamApp package source was configured, and a transaction notification was successfully detected and reflected in MoneyMate.

**Current improvement area:** A credited transaction was incorrectly classified as an expense during testing. Credit/debit direction handling requires correction and further verification.

The Android unit-test task also reported failing tests. These remain outstanding.

A successful APK build should not be interpreted as confirmation that all Android tests have passed.

For detailed results, refer to `docs/TEST_REPORT.md`.

---

## 🔒 Privacy and Data Management

MoneyMate follows a local-first data management approach.

- Financial records are stored locally using IndexedDB.
- Account registration is not currently required.
- Cloud synchronisation is not currently implemented.
- JSON backup and restore functionality is available.
- Notification access is explicitly controlled by the user.
- PIN and biometric security capabilities are included in the Android implementation.

MoneyMate does not require users to provide UPI PINs, OTPs, or banking passwords.

Read more in `docs/PERMISSIONS_AND_PRIVACY.md`.

---

## 🗺️ What's Next?

MoneyMate is an evolving project. The next development priorities focus on improving reliability, expanding device compatibility, and strengthening the overall experience.

| Planned Enhancement | Priority |
|---|---|
| Improve credit/debit classification | High |
| Investigate Android unit-test failures | High |
| Expand payment-application testing | High |
| Improve notification parsing reliability | High |
| Complete broader Android device testing | Medium |
| Accessibility and screen-reader evaluation | Medium |
| Optional secure cloud synchronisation | Future |
| Multi-device financial data synchronisation | Future |

The long-term goal is to develop MoneyMate into a dependable personal finance platform that combines intelligent transaction tracking, useful financial insights, and privacy-conscious data management.

---

## 📁 Project Structure

```text
MoneyMate/
│
├── android/
│   ├── app/
│   │   └── src/
│   │       ├── main/
│   │       │   ├── java/com/pennypilot/app/
│   │       │   │   ├── notifications/
│   │       │   │   ├── plugin/
│   │       │   │   └── security/
│   │       │   └── res/
│   │       └── test/
│   ├── gradle/
│   └── verify/
│
├── docs/
├── e2e/
├── fixtures/
├── public/
│
├── src/
│   ├── components/
│   ├── context/
│   ├── native/
│   ├── pages/
│   ├── services/
│   ├── storage/
│   ├── test/
│   ├── types/
│   ├── utils/
│   └── __tests__/
│
├── .gitignore
├── capacitor.config.json
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vercel.json
└── vite.config.ts
```

---

## 📚 Documentation

Technical documentation is maintained in the `docs/` directory.

| Document | Description |
|---|---|
| `ARCHITECTURE.md` | System architecture |
| `DATA_MODEL.md` | Financial data model |
| `ANDROID_SETUP_WINDOWS.md` | Android setup on Windows |
| `DEVICE_TEST_CHECKLIST.md` | Physical-device testing |
| `NOTIFICATION_DETECTION.md` | Notification detection design |
| `PERMISSIONS_AND_PRIVACY.md` | Permissions and privacy |
| `UPI_NOTIFICATION_VERIFICATION.md` | UPI notification verification |
| `TEST_REPORT.md` | Test execution and verification results |
| `ROADMAP.md` | Development roadmap |

---

<div align="center">

### MoneyMate

**Your money. Your clarity. Your control.**

*Bringing clarity to everyday financial decisions.*

</div>