# VaxInfo Android APK deployment

This guide prepares the Expo mobile app for a directly installable Android APK. The APK is intended for sideloading or a GitHub Release; it is not uploaded to Render and this workflow does not publish to Google Play.

## Current configuration

- Framework: Expo SDK 58 / React Native JavaScript managed workflow.
- Mobile project: `mobile/`.
- Android application ID: `com.VaxInfo.mobile`.
- App version: `1.0.6`.
- Android version code: `8`.
- Production API: `https://vaxinsight-api.onrender.com/api/v1`.
- Android permissions: `INTERNET` for API connectivity.
- Deep-link scheme: `VaxInfo://`.
- Splash/adaptive background: `#F3EEE3`.

No approved square app icon was present in the repository, so the manifest intentionally does not invent or reuse a photographic hero image as the launcher icon. Before distributing publicly, add an approved 1024×1024 `mobile/assets/icon.png`, set `expo.icon`, and add it as the adaptive icon foreground image in `mobile/app.json`.

There is no native `android/` directory in this repository. EAS Build is therefore the supported way to create the signed APK without committing generated native projects or signing keys.

## Build a production APK

Run these commands from the mobile project:

```powershell
cd "D:\PROGRAMMING\INTERN PROJECT\vaccine-ai\mobile"
npm install
npm test
npx expo config --json
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile production
```

The `production` profile deliberately creates an APK (`android.buildType: apk`) and injects the hosted Render API URL. The build will ask EAS to create or reuse Android signing credentials. Keep those credentials in EAS; do not commit a keystore, password, access token, or database connection string.

When the cloud build finishes, EAS prints a download URL. Download the APK from that URL, or use the build page in the Expo dashboard. The generated APK is the installable artifact; an Expo development server is not required on the target device.

To install on a connected Android device with Android Platform Tools:

```powershell
adb install -r .\path\to\VaxInfo.apk
```

For a non-production test APK, use the same command with `--profile preview`.

## Release through GitHub

1. Build and download the APK from EAS.
2. Create a GitHub Release for the commit that was built. Use a tag such as `mobile-v1.0.6`.
3. Attach the APK to that release. Do not commit the binary into the source tree and do not upload it to Render.
4. Include the Android application ID, version, API environment, and installation instructions in the release notes.

The GitHub web flow is: repository → **Releases** → **Draft a new release** → choose/create the tag → attach the `.apk` file → **Publish release**. The GitHub CLI equivalent is:

```powershell
gh release create mobile-v1.0.6 .\path\to\VaxInfo.apk --title "VaxInfo Android v1.0.6" --notes-file .\release-notes.md
```

Use the same Android application ID and signing credentials for future updates. Increase `android.versionCode` for every new APK; keep the user-facing `version` aligned with the release.

## Production checks

Before distribution, verify:

- Registration, email verification, login, refresh, logout, password reset, and invitation flows against the hosted API.
- Auth tokens remain in SecureStore, not AsyncStorage or source code, and are cleared on logout.
- Role-based navigation works for community health workers, reviewers, and administrators.
- Offline/timeout/error states show a recoverable message and do not expose credentials.
- The APK points to Render, not `localhost` or `10.0.2.2`.
- The Render API has `EXPO_PUSH_ENABLED=true`, the notification migration is applied,
  and an hourly Cron Job runs `python -m app.cli send-daily-analysis-reminders` from
  the backend directory.
- After enabling notifications on a native build, a completed analysis arms the
  daily reminder; the Expo push ticket must be accepted by the backend job.
- The approved launcher icon and splash artwork are present and recognizable at Android launcher sizes.
- A fresh install and an upgrade over the previous APK both start successfully.
- The APK is installed only on trusted devices because sideloaded releases do not receive Play Store-managed updates.

The Render API has already been checked at `/api/v1/health` and `/api/v1/health/database`. Render may sleep on its free plan, so the mobile client allows up to 60 seconds for the first request after inactivity.

## Remaining manual release actions

EAS authentication, Android signing approval, the cloud build, APK download, device installation, and GitHub Release publication require the account owner to complete or approve them. This repository contains no signing keys and no production secrets.
