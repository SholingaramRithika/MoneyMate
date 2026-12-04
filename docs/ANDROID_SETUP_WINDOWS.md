# Build the PennyPilot Android APK on Windows (beginner guide)

This guide takes you from an empty Windows laptop to a debug APK file on your phone. Follow it in order. Each step
says what you should see. If you see something different, stop and use the **Troubleshooting** table at the end.

**What you will build:** a debug APK (`app-debug.apk`). It is for your own testing. It is not a Play Store release.

**What you need:**

- Windows 10 or 11, 64-bit, at least 16 GB RAM recommended, about 15 GB of free disk space.
- An internet connection for the first hour (downloads are large).
- An Android phone running **Android 8.0 or newer** (the app's minimum).
- A USB cable that can transfer data (not a charge-only cable).

---

## Part 1: Install the tools (about 30–60 minutes, mostly downloads)

### 1.1 Install Node.js 22 (LTS)

1. Open https://nodejs.org in your browser.
2. Download the **22.x LTS** installer for Windows (64-bit `.msi`). Do **not** choose 24 or newer.
3. Run it. Keep every default. Tick **Automatically install the necessary tools** only if asked; it is optional.
4. Close all PowerShell windows and open a new one.

Check it (type the command, press Enter):

```powershell
node -v
```

Expected: `v22.` followed by numbers, for example `v22.14.0`. Then:

```powershell
npm -v
```

Expected: a version number such as `10.9.2`. Any `10.x` is fine.

### 1.2 Install Android Studio

1. Open https://developer.android.com/studio and download **Android Studio** (the current stable release, for example
   *Ladybug 2024.2.1* or newer). This project needs Android Gradle Plugin 8.7.2, which those releases support.
2. Run the installer. Keep the defaults. When it asks for the setup type, choose **Standard**.
3. Let the **Setup Wizard** finish. It downloads the Android SDK. This takes a while.
4. On the Welcome screen choose **More Actions → SDK Manager** (or **Tools → SDK Manager** if a project is open).

### 1.3 Install the Android SDK components

In **SDK Manager**:

**SDK Platforms tab** (tick these, then click **Apply**):

- ✅ **Android 15.0 (VanillaIceCream) — API Level 35**

**SDK Tools tab** (tick these, then click **Apply**):

- ✅ **Android SDK Build-Tools 35** (use version **35.0.0**)
- ✅ **Android SDK Platform-Tools** (this gives you `adb`, needed to install the APK)
- ✅ **Android SDK Command-line Tools (latest)**
- ✅ **Google USB Driver** (only if your phone's manufacturer is Google; other phones usually do not need it)

Click **OK** when the install finishes.

**Do not** install the NDK or CMake. They are not needed.

### 1.4 Check the Java version (JDK 21)

Android Studio includes its own Java, called **JBR** (JetBrains Runtime). The project needs **Java 21**. Confirm it:

1. In Android Studio go to **File → Settings** (or **Ctrl+Alt+S**).
2. Go to **Build, Execution, Deployment → Build Tools → Gradle**.
3. Look at **Gradle JDK**. Choose **jbr-21** (it may say *"Embedded JDK, version 21"*).
4. Click **Apply** and **OK**.

If you do not see jbr-21, update Android Studio to the latest stable version through **Help → Check for Updates**.

### 1.5 Environment variables (set these once)

You need these so PowerShell can find the SDK's `adb` tool. Open **PowerShell** as your normal user (no admin needed)
and run:

```powershell
[Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LOCALAPPDATA\Android\Sdk", "User")
$platformTools = "$env:LOCALAPPDATA\Android\Sdk\platform-tools"
$path = [Environment]::GetEnvironmentVariable("Path", "User")
if ($path -notlike "*platform-tools*") {
  [Environment]::SetEnvironmentVariable("Path", "$path;$platformTools", "User")
}
```

Close PowerShell and open a new one. Check it:

```powershell
echo $env:ANDROID_HOME
adb version
```

Expected: the first line prints `C:\Users\<YourName>\AppData\Local\Android\Sdk`, and `adb version` prints
`Android Debug Bridge version ...`.

If `adb` is "not recognized", the SDK Platform-Tools were not installed (step 1.3). Install them, then open a new
PowerShell.

**JAVA_HOME** is not required when you build from Android Studio. If you run `gradlew` from plain PowerShell and see
"JAVA_HOME is not set", run this in that same window before the build (adjust the path if you installed Android Studio
elsewhere):

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
```

---

## Part 2: Get the project and prepare the web app (about 10 minutes)

### 2.1 Unzip the project

1. Unzip `PennyPilot-2.0-Android-source.zip` to a folder with **no spaces and not inside OneDrive**. Use:

   ```
   C:\Projects\PennyPilot
   ```

   Create `C:\Projects` first if it does not exist. Right-click the ZIP → **Extract All…** → set the destination to
   `C:\Projects` → Extract. The unzipped folder is named `PennyPilot-2.0-Android-source`; rename it to `PennyPilot`.

2. Check the folder has these items: `package.json`, `src`, `android`, `docs`, `fixtures`.

### 2.2 Install the web dependencies

Open PowerShell and run:

```powershell
cd C:\Projects\PennyPilot
npm install
```

Expected: it ends with a line like `added 547 packages` and takes 1–3 minutes. Warnings about deprecated packages are
normal. An error that says `ERR!` means something failed. See Troubleshooting.

If PowerShell says *"running scripts is disabled on this system"*, run this once and then repeat `npm install`:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### 2.3 Build the web app and copy it into the Android project

```powershell
npm run build
npx cap sync android
```

Expected for `npm run build`: a line `✓ built in ...` and `precache 48 entries`.
Expected for `npx cap sync android`: `Sync finished`.

**Important:** you must repeat these two commands after any change to the web code. The Android app shows whatever was
last synced.

---

## Part 3: Open the Android project and let Gradle set up (first time: 10–20 minutes)

1. Open **Android Studio**. On the Welcome screen click **Open**.
2. Browse to **`C:\Projects\PennyPilot\android`**. Select the **`android`** folder itself (the one that contains
   `settings.gradle`). Click **OK**.
3. If asked *"Trust project?"*, click **Trust Project**.
4. If Android Studio asks to **upgrade the Gradle plugin or Kotlin**, click **Don't Upgrade**. The project is set to
   specific versions that work together.
5. Watch the bottom of the window. It says **Gradle sync in progress…** The first sync downloads Gradle 8.11.1 and all
   libraries. Wait until it says **Gradle sync finished** and the warning count is small.

   Expected: the **Build** window at the bottom shows `BUILD SUCCESSFUL`.

If you see *"SDK location not found"*, Android Studio will offer **Create local.properties**; click it, or create the
file yourself (see Troubleshooting).

---

## Part 4: Run the unit tests (about 5 minutes)

Open the **Terminal** tab at the bottom of Android Studio (it starts in the `android` folder). Or use PowerShell:

```powershell
cd C:\Projects\PennyPilot\android
.\gradlew.bat testDebugUnitTest
```

The first run downloads more files. Expected last lines:

```
BUILD SUCCESSFUL in ...
```

The tests cover the notification parser (against the shared fixtures) and the PIN hashing. To see the detailed
results, open `app\build\reports\tests\testDebugUnitTest\index.html` in a browser. Every test should show a green tick.

**If a test fails**, do not install the APK yet. Copy the first failing test name and its message and send them to
whoever is helping you.

---

## Part 5: Build the debug APK (about 5–15 minutes)

In the same terminal:

```powershell
.\gradlew.bat assembleDebug
```

Expected last lines:

```
BUILD SUCCESSFUL in ...
```

### Where the APK is

```
C:\Projects\PennyPilot\android\app\build\outputs\apk\debug\app-debug.apk
```

Check it exists:

```powershell
dir C:\Projects\PennyPilot\android\app\build\outputs\apk\debug\
```

You should see `app-debug.apk` and a size of at least a few megabytes (typically 5–15 MB).

If the build fails, the **Build** panel in Android Studio shows the first error in red. Copy the first red line (the
first one that says `e: ` or `FAILURE`) and send it for help. **Do not** guess at fixes in the Gradle files.

---

## Part 6: Install the APK on your phone (about 10 minutes)

### 6.1 Prepare the phone (once)

1. **Settings → About phone** (on some phones: **Settings → About phone → Software information**).
2. Tap **Build number** seven times until it says *"You are now a developer"*.
3. Go back to **Settings → System → Developer options** (the name varies; search "developer" in Settings).
4. Turn on **USB debugging**.

### 6.2 Connect the phone

1. Plug the phone into the laptop with the USB cable.
2. On the phone, when *"Allow USB debugging?"* appears, tick **Always allow from this computer** and tap **Allow**.
3. If the phone asks how to use USB, choose **File transfer** (or "Transfer files").

Check the connection in PowerShell:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices
```

Expected: a line with your phone's serial number followed by the word `device`. If it says `unauthorized`, unlock the
phone and accept the prompt. If it says nothing, try another USB port or cable.

### 6.3 Install the APK

```powershell
cd C:\Projects\PennyPilot\android
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r "app\build\outputs\apk\debug\app-debug.apk"
```

Expected: `Performing Streamed Install` then `Success`.

**Alternative without USB:** copy `app-debug.apk` to the phone (for example through Google Drive or a USB file copy),
open it on the phone, and allow installation from that source when asked. Then tap **Install**.

### 6.4 Open PennyPilot

Find **PennyPilot** in your app drawer and open it. The splash screen shows, then the welcome page. Continue with the
device testing checklist in `docs/DEVICE_TEST_CHECKLIST.md`.

---

## Rebuilding after a change

Whenever you change web code (or a script tells you to):

```powershell
cd C:\Projects\PennyPilot
npm run build
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```

Then reinstall with the `adb install -r` command from step 6.3. The `-r` keeps your data.

**Reinstalling replaces the app but keeps its data** only if the APK is signed with the same key. Debug builds on the
same laptop share a key, so this works.

---

## Troubleshooting

| What you see | What it means | What to do |
| --- | --- | --- |
| `node` is not recognised | Node is not on the PATH | Reinstall Node 22 and open a new PowerShell |
| Running scripts is disabled | PowerShell policy | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `npm install` ends with `ERR!` | Network or proxy problem | Check the internet connection, try again, then send the error |
| `Unsupported class file major version 65` | Gradle is using Java 21 when it needs a different version, or an older JDK | Set Gradle JDK to **jbr-21** (step 1.4) |
| `Unsupported Java version` or JDK mismatch | Wrong JDK selected | Same as above |
| `SDK location not found` | Android Studio does not know where the SDK is | Create `android\local.properties` with the line `sdk.dir=C\:\\Users\\<YourName>\\AppData\\Local\\Android\\Sdk` (use your real user name) |
| `Failed to find Build Tools revision 35.0.0` | Build-Tools not installed | SDK Manager → SDK Tools → Build-Tools 35.0.0 |
| `Failed to find target with hash string 'android-35'` | Platform 35 not installed | SDK Manager → SDK Platforms → Android 15 (API 35) |
| `Could not resolve ...` or `Could not GET ...` | Gradle cannot download libraries | Check internet, proxy, antivirus blocking. Try again. |
| `adb` shows `unauthorized` | Phone did not accept the debugging prompt | Unlock the phone, accept the prompt, run `adb devices` again |
| `adb` shows nothing | Cable or driver problem | Try another cable and port; use a data-capable cable |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | An older PennyPilot signed with a different key is installed | Uninstall PennyPilot from the phone (this deletes its data), then install again |
| `INSTALL_FAILED_OLDER_SDK` | The phone is older than Android 8.0 | Use a phone with Android 8.0 or newer |
| App opens with a blank white screen | The web app was not synced | Run `npm run build` and `npx cap sync android`, rebuild, reinstall |
| Red `e:` error mentioning Kotlin | A code error in the Kotlin files | Copy the first `e:` line and send it for help |

If something is not in this table, copy the **first red error line** from Android Studio's Build panel and the output
of the command that failed. Those two things are enough to diagnose almost any build problem.
