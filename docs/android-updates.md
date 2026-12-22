# VaxInfo Android releases

Install [VaxInfo.apk](https://github.com/gabiro1/VaxInsight/releases/latest/download/VaxInfo.apk) once to move from 1.0.8 to a build supporting EAS Update. The download URL remains the same as long as the public repository and latest release asset keep those names.

## Compatible changes

Push mobile JavaScript, styling and compatible asset changes to main. The Android workflow runs from mobile, uses the production API and publishes to the Expo production channel. It needs a valid EXPO_TOKEN in GitHub Actions repository secrets, never in an app environment file. Only trusted maintainers should be able to push to main.

The installed app checks on cold launch. Let the download finish, then fully close and reopen the app. Refreshing a screen alone does not activate a pending update. Offline use continues with the cached or embedded bundle. Web-only and backend-only commits do not publish Android updates.

## Native changes

For changes to native libraries, permissions, Expo SDK, plugins, app config or native code, increase expo.version and android.versionCode in mobile/app.json. Keep the package and lockfile versions aligned. The version sets the update runtime. A version change starts an EAS production APK build and publishes VaxInfo.apk plus its SHA-256 checksum to GitHub Releases. Users must install the replacement APK to receive updates for that runtime.

The initial 1.0.9 release uses a prebuilt signed EAS artifact. Future versions normally omit mobile/releases/<version>.url. A file at that path is only for importing a previously built matching EAS APK at version change. The release job verifies package, version and signing certificate before publishing.

## Verification

Check GitHub Actions > VaxInfo Android for each production push. Use Run workflow > update to republish the current compatible build after fixing authentication. Use a new version for a new release. To revert an OTA change, revert its JavaScript commit on main and publish the compatible version again. The Expo dashboard tracks production update groups.
