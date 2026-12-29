# Android app

The React interface in `frontend/`, packaged with
[Capacitor](https://capacitorjs.com/). It offers the forecasting screens; the
model comparison and about pages are web only. The app holds no model: it calls
the hosted API and needs a network connection.

## Installation

Download the APK from
[Releases](https://github.com/maramoce/weather_report/releases/latest) and open
it on a device running Android 8.0 or later. Android asks for permission to
install from outside the store. If version 1.0.0 is installed, remove it first.

## Build

Requirements: Node.js, JDK 21 and the Android SDK (`platforms;android-37.0`,
`build-tools;36.0.0`), with `JAVA_HOME` and `ANDROID_HOME` set.

```powershell
cd frontend
npm ci
cd ..\mobile
npm ci
npm run web
npm run sync
cd android
.\gradlew.bat assembleDebug
```

The APK is written to `mobile/android/app/build/outputs/apk/debug/app-debug.apk`.

To use another API, run `node build-web.mjs https://api-address` instead of
`npm run web`. The app waits up to 90 seconds for a response.

`node icons.mjs` regenerates the icons and splash screen from
`frontend/public/mark.svg`. It uses the Playwright installation in `frontend/`.

The APK is debug-signed. An update installs over an existing app only if it is
signed with the same key, which is not stored in the repository.
