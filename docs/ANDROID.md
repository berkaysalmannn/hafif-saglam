# Android build

The Android app is the same web build wrapped with Capacitor (`android/`).

## Requirements

- JDK 21
- Android SDK with platform 37 (Gradle downloads it if the SDK licences are accepted)
- `ANDROID_HOME` pointing to the SDK, or `android/local.properties` with `sdk.dir=...`

## Debug build

```sh
npm run android:sync
cd android
./gradlew assembleDebug
```

Result: `android/app/build/outputs/apk/debug/app-debug.apk`. Install it with `adb install -r <file>`.
Run `npm run android:sync` again after every change to the web code.

## Target SDK

Checked on 19 December 2026: new apps and updates on Google Play must target Android 16 (API 36) or
higher since 31 August 2026 ([official page](https://developer.android.com/google/play/requirements/target-sdk)).
This project targets API 37 (`android/variables.gradle`), so it meets the rule. Check the page again
before each release; the requirement usually rises every August.

## Before the first upload

The application id `com.kasatlasi.app` can never change after the first Play upload. To change it, edit
`appId` in `capacitor.config.ts`, then `namespace` and `applicationId` in `android/app/build.gradle`,
`package_name` and `custom_url_scheme` in `strings.xml`, and the package of `MainActivity.java`.

## Signed bundle (AAB)

1. Create an upload key **outside the repository** and back it up:

   ```sh
   keytool -genkeypair -v -keystore ~/keys/kas-atlasi-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
   ```

2. Raise `versionCode` (by at least 1, every upload) and `versionName` in `android/app/build.gradle`.
3. Build the bundle:

   ```sh
   npm run android:sync
   cd android
   ./gradlew bundleRelease
   ```

4. Sign it. `jarsigner` asks for the password, so it never lands in a file:

   ```sh
   jarsigner -keystore ~/keys/kas-atlasi-upload.jks app/build/outputs/bundle/release/app-release.aab upload
   ```

5. In Play Console, create the app, turn on Play App Signing and upload the AAB to internal testing first.

Never commit a keystore or its password. `*.jks` and `*.keystore` are in `.gitignore`.

## Icons and splash

`npm run icons` rebuilds the launcher icons, the splash icon and the web icons from the body plate.
