# Guli Mar Android build

The Android wrapper uses Capacitor 9.2.0, Java 21 and Android SDK API 37.
The web source remains at the repository root. The build copies runtime files
into `www/` and injects the Android back-button adapter into that copy only.
The launcher icon is the game logo (mascot + গুলিমার wordmark + ribbon), rendered
from `scripts/icon.html` by `node scripts/make-icon.js`, then resized into the
mipmaps by `scripts/generate-launcher.ps1` (needs PowerShell). The guided tour
screenshots in `assets/tour-hud.png` and `assets/tour-map.png` are captured from
the real game by `node scripts/make-tour-shots.js` (needs Microsoft Edge).

## Rebuild on Windows

From PowerShell in the repository root

```powershell
. .\scripts\android-env.ps1
node -v
java -version
npm ci
npm run apk
```

The APK is written to `build\GuliMar-debug.apk`. The command builds the web
bundle, runs Capacitor sync, invokes `gradlew.bat assembleDebug`, and copies the
debug APK. For a sync without building an APK, run `npm run sync`.

## Tool locations

- JDK directory under `D:\Software\android-tools\jdk`
- SDK at `D:\Software\android-tools\sdk`
- Command-line tools at `sdk\cmdline-tools\latest\bin`
- ADB at `sdk\platform-tools\adb.exe`

The environment script sets variables for the current PowerShell session.
If the SDK location changes, update the ignored `android/local.properties`
with the escaped Windows path. For example

```properties
sdk.dir=D\:\\Software\\android-tools\\sdk
```

The SDK packages are `platform-tools`, `build-tools/36.0.0` and
`platforms/android-37.0`. Install them using the Google command-line tools
under the SDK directory. The current `sdkmanager` delegates to the Android
CLI and may report that `--licenses` is no longer needed.

```powershell
. .\scripts\android-env.ps1
sdkmanager "--sdk_root=$env:ANDROID_HOME" --licenses
android sdk install "platform-tools" --sdk "$env:ANDROID_HOME"
android sdk install "build-tools/36.0.0" --sdk "$env:ANDROID_HOME"
android sdk install "platforms/android-37.0" --sdk "$env:ANDROID_HOME"
```

Official sources are the [Capacitor upgrade guide](https://capacitorjs.com/docs/updating/9-0),
[Android SDK tools](https://developer.android.com/tools/sdkmanager),
[Android Gradle requirements](https://developer.android.com/build/releases/gradle-plugin)
and [Temurin downloads](https://adoptium.net/temurin/releases/).

## Install on a phone

Enable USB debugging, connect the phone and authorize the computer, then run

```powershell
. .\scripts\android-env.ps1
adb devices
adb install -r .\build\GuliMar-debug.apk
```

Alternatively transfer the APK to the phone, open it and allow **Install unknown
apps** for the file manager when Android asks. This is a debug-signed APK.

## Troubleshooting

- **JAVA_HOME is invalid** — dot-source the environment script and check
  `java -version` and `javac -version`.
- **SDK location not found** — check `ANDROID_HOME` and
  `android/local.properties`.
- **Failed to find target android-37** — install the API 37 platform with the
  SDK manager and confirm it appears under `sdk\platforms`.
- **Gradle download or dependency resolution fails** — check network access
  to Gradle, Google Maven and Maven Central, then rerun `npm run apk`.
- **App shows a blank screen** — rebuild with `npm run sync`, check the files
  in `www/`, and update Android System WebView on the phone.
- **INSTALL_FAILED_UPDATE_INCOMPATIBLE** — the installed app has a different
  signing key. Back up any app data before manually uninstalling it.

The local WebView uses HTTP and permits cleartext traffic as requested for
future LAN connections. Review that policy before a public release.
