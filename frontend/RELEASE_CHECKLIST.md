# Release Build Checklist — SmartMart (React Native 0.86)

## Prerequisites (both platforms)

- [ ] Bump version number & build number in `package.json` (`version`, `build`)
- [ ] Run `npx tsc --noEmit` — zero type errors
- [ ] Run `npm test` — all tests green
- [ ] Run linter: `npx eslint . --max-warnings 0`
- [ ] Confirm `react-native.config.js` exists and lists all native libs that need linking
- [ ] Delete `node_modules` and `package-lock.json`, re-install with `npm ci`, then run Android + iOS dev builds to confirm clean install

---

## Android

### 1. Generate / locate signing keystore
- [ ] Place `android/app/upload-keystore.jks` (or your `.keystore` file)
- [ ] Store keystore password, key alias, and key password in a secure vault (never commit)

### 2. Configure Gradle signing
- [ ] Create or update `android/keystore.properties`:
```
storeFile=upload-keystore.jks
storePassword=***
keyAlias=upload
keyPassword=***
```
- [ ] In `android/app/build.gradle`, add `signingConfigs.release` that reads from `keystore.properties`
- [ ] Point `buildTypes.release.signingConfig` to `signingConfigs.release`
- [ ] Verify `android/app/build.gradle` has the correct `applicationId` matching the Google Play console

### 3. Update version & build number (Gradle)
- [ ] `android/app/build.gradle` → `versionName` matches `package.json`
- [ ] `android/app/build.gradle` → `versionCode` incremented (integer, must be higher than last store build)

### 4. Build the APK / AAB
```bash
cd android
./gradlew bundleRelease    # AAB — recommended for Play Store
# or ./gradlew assembleRelease   # APK — for side-loading
```

### 5. Verify the artifact
- [ ] Locate the AAB at `android/app/build/outputs/bundle/release/app-release.aab`
- [ ] (Optional) Install APK on a device to smoke-test: `npx react-native run-android --variant=release`
- [ ] Side-load the APK onto a **second, different device** (not the one used for `npm run android` during development) and confirm the launcher icon shows correctly — some OEM launchers (Samsung OneUI, MIUI, etc.) render a blank/generic icon for a sideloaded app if the adaptive-icon resources (`res/mipmap-anydpi-v26/`) are ever missing or malformed, and this is the one class of icon bug that a same-device dev install won't catch

### 6. Upload to Google Play Console
- [ ] Sign in to [Google Play Console](https://play.google.com/console/)
- [ ] Create / select the app
- [ ] Go to **Production** → **Create new release**
- [ ] Upload the `.aab` file
- [ ] Fill in release notes (what's new)
- [ ] Roll out (staged or full)

---

## iOS

### 1. Apple Developer & Certificates
- [ ] Valid Apple Developer Program membership ($99/year)
- [ ] Create or download **Distribution Certificate** from [Apple Developer Certificates](https://developer.apple.com/account/resources/certificates/)
- [ ] Double-click `.cer` to install in Keychain, export as `.p12` (or use Xcode-managed signing)

### 2. App ID & Bundle Identifier
- [ ] Register the App ID (exact `bundleIdentifier` from `ios/`) in [Apple Developer Identifiers](https://developer.apple.com/account/resources/identifiers/)
- [ ] Enable **Push Notifications** capability (if using FCM)

### 3. Provisioning Profile
- [ ] Create an **App Store Distribution** provisioning profile for the App ID
- [ ] Download and double-click to install (or let Xcode auto-manage)

### 4. Update Xcode project
- [ ] Open `ios/SmartMart.xcworkspace` in Xcode (not `.xcodeproj`)
- [ ] Select the **SmartMart** target → **Signing & Capabilities**
- [ ] Check **Automatically manage signing** OR manually select the distribution profile
- [ ] Verify `Bundle Identifier` matches the App ID
- [ ] Bump `Version` and `Build` in Xcode's target summary (or update `ios/SmartMart/Info.plist` / `project.pbxproj`)

### 5. Update version & build number (plist)
- [ ] `ios/SmartMart/Info.plist` → `CFBundleShortVersionString` (version)
- [ ] `ios/SmartMart/Info.plist` → `CFBundleVersion` (build number, must be higher)

### 6. Archive
- [ ] In Xcode: **Product** → **Scheme** → **Edit Scheme** → **Build Configuration** = **Release**
- [ ] Select **Any iOS Device (arm64)** as the build target
- [ ] **Product** → **Archive**
- [ ] Wait for the archive to finish (Xcode Organizer opens)

### 7. Upload to App Store Connect
- [ ] In Organizer, click **Distribute App**
- [ ] Choose **App Store Connect** → **Upload**
- [ ] Select distribution certificate & provisioning profile
- [ ] Upload — wait for Xcode to finish
- [ ] Go to [App Store Connect](https://appstoreconnect.apple.com/) → **Apps** → select app
- [ ] Find the new build under **TestFlight** or **App Store** → **iOS App**

### 8. TestFlight (internal test)
- [ ] In App Store Connect, enable the build for **TestFlight**
- [ ] Add internal testers (Apple ID email addresses)
- [ ] Install via TestFlight app and smoke-test

### 9. App Store submission
- [ ] Fill in **App Information**, **Pricing**, **Rating**, **Privacy Policy URL**
- [ ] Provide **screenshots** for required device sizes (6.5", 5.5", 12.9" iPad)
- [ ] Submit for **Review**
- [ ] Wait for Apple Review (usually 1–3 days)

---

## Post-release

- [ ] Tag the release commit in git: `git tag vX.Y.Z && git push --tags`
- [ ] Monitor Crashlytics / Sentry for new crashes
- [ ] Check analytics for adoption / errors
