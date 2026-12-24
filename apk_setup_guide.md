Analyzed .gitignore:L1-48

Here are the exact steps to build an installable **`.apk`** for your client's Android phone using your **same-Wi-Fi `http://` / `ws://` backend** (and keep it ready for Google Play Store `.aab` later).

---

### Step 1: Allow `http://` & `ws://` in Android Release APKs
Android blocks non-HTTPS (`http://` and `ws://`) traffic in standalone APKs by default. Enable cleartext traffic for your local HTTP testing:

1. Install `expo-build-properties`:
   ```powershell
   npx expo install expo-build-properties
   ```
2. Add it to the `plugins` array in [app.json](file:///d:/projects/FoleyGuardMonitor-App/app.json#L28-L30):
   ```json
   "plugins": [
     "expo-sharing",
     [
       "expo-build-properties",
       {
         "android": {
           "usesCleartextTraffic": true
         }
       }
     ]
   ]
   ```
   *(Later, when you deploy your backend with `https://` / `wss://` for Play Store, remove `usesCleartextTraffic: true`.)*

---

### Step 2: Verify Same-Wi-Fi Backend & Firewall
1. Confirm your PC's Wi-Fi IPv4 address (`ipconfig`) matches [.env](file:///d:/projects/FoleyGuardMonitor-App/.env) (currently `10.152.215.11`):
   ```env
   EXPO_PUBLIC_API_URL=http://10.152.215.11:8000
   EXPO_PUBLIC_WS_URL=ws://10.152.215.11:8000
   ```
2. Keep FastAPI running on all interfaces (`0.0.0.0:8000`):
   ```powershell
   cd backend
   venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```
3. Ensure Windows Defender Firewall allows inbound **TCP port 8000** on your current Wi-Fi network profile (Public/Private), and connect your client's phone to the **same Wi-Fi** (test by opening `http://10.152.215.11:8000/health` in the phone's browser — it should return `{"status":"ok",...}`).

---

### Step 3: Build the `.apk`

#### Option A: EAS Cloud Build (Easiest on Windows — no Android Studio needed)
1. Install EAS CLI and log in to an Expo account:
   ```powershell
   npm install -g eas-cli
   eas login
   ```
2. Create an `eas.json` file in the project root (`d:\projects\FoleyGuardMonitor-App\eas.json`).
   > **Important:** Because `.env` is ignored in [.gitignore](file:///d:/projects/FoleyGuardMonitor-App/.gitignore#L23), EAS Cloud Build does **not** upload `.env`. Put your `EXPO_PUBLIC_*` URLs inside `eas.json` under `build.preview.env` (or via `eas env:create`):
   ```json
   {
     "cli": {
       "version": ">= 12.0.0"
     },
     "build": {
       "preview": {
         "android": {
           "buildType": "apk"
         },
         "env": {
           "EXPO_PUBLIC_API_URL": "http://10.152.215.11:8000",
           "EXPO_PUBLIC_WS_URL": "ws://10.152.215.11:8000"
         }
       },
       "production": {
         "android": {
           "buildType": "app-bundle"
         },
         "env": {
           "EXPO_PUBLIC_API_URL": "https://your-live-domain.com",
           "EXPO_PUBLIC_WS_URL": "wss://your-live-domain.com"
         }
       }
     }
   }
   ```
3. Build the APK:
   ```powershell
   eas build --platform android --profile preview
   ```
4. When the build finishes, EAS gives you a QR code / download link for the `.apk`.

#### Option B: Local Build (If you have Android Studio + Android SDK + JDK installed)
1. Generate native Android files and build a release APK locally:
   ```powershell
   npx expo prebuild --platform android
   cd android
   .\gradlew assembleRelease
   ```
2. Your APK will be created at `android\app\build\outputs\apk\release\app-release.apk`.

---

### Step 4: Install on Client Mobile & Later Play Store
1. **Install locally:** Copy/download the `.apk` onto the client's Android phone, tap it, and allow **"Install unknown apps"** when prompted. Open **FoleyGuard Monitor** and check the bottom of the login card to verify it says `Backend connected · http://10.152.215.11:8000`.
2. **Later for Play Store:** Put your live `https://` / `wss://` backend URLs in `eas.json` -> `production`, remove `usesCleartextTraffic: true`, increment `"version"` / `android.versionCode` in [app.json](file:///d:/projects/FoleyGuardMonitor-App/app.json), and run `eas build --platform android --profile production` to generate the `.aab` for Google Play Console.

If you'd like, I can install `expo-build-properties` and update [app.json](file:///d:/projects/FoleyGuardMonitor-App/app.json) + create `eas.json` for you right now.