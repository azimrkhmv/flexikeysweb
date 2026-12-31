# The Android app

A small app that opens the website (https://flexikeys.org) full screen. Every page, game and text is the website: a
change there is in the app at once, with no new version in the store. Only these things live here:

| What | Where |
|---|---|
| Address, app ID `org.flexikeys.app`, name | `capacitor.config.js` |
| Version (app, version code and "FlexiKeysApp/1.0.0" in the browser's name) | `package.json` → `version` |
| Start screen, back button, space for the phone's bars and keyboard | `MainActivity.java` |
| What stays in the app, what happens when a page does not open | `PageClient.java` |
| "Continue with Google": its page in a browser tab, and the way back | `GoogleLogin.java`, `AndroidManifest.xml` |
| Links with `target="_blank"`: the phone's browser or app | `WindowClient.java` |
| "Download my child's data" | `SaveFile.java` |
| The "no internet" page (uz, ru, en) | `www/offline.html` |
| Icon and colours | `android/app/src/main/res/` |

The Java files are in `android/app/src/main/java/org/flexikeys/app/`. On the website: `/app` is where the app starts
(home, the child's games, or sign in), `components/AppUpdate.tsx` shows the update window, `lib/nativeApp.ts` knows
whether the page is inside the app.

## Build a test version

Needs Node 24, Java 21 and the Android SDK (platform 37, build tools 37 and 36), with `JAVA_HOME` and `ANDROID_HOME` set.

```
npm ci
npm run sync
cd android
./gradlew assembleDebug        # Windows: .\gradlew.bat assembleDebug
```

The app is `android/app/build/outputs/apk/debug/app-debug.apk`. Install it with `adb install -r <file>`, or send the
file to the phone and open it. Another website for a test: set `FK_APP_URL` (https) before `npm run sync`, and run the
sync again without it afterwards.

## The file behind "Download the app"

The website's button (B234, `features/marketing/DownloadApp.tsx`) gives `apps/web/public/download/FlexiKeys.apk`: the
release build, signed with our own key. Set `FK_KEY_FILE` (the key file, kept outside this repository) and
`FK_KEY_PASSWORD`, run `./gradlew assembleRelease`, and copy
`android/app/build/outputs/apk/release/app-release.apk` there. Always the same key: a phone refuses an update that is
signed with another one. Never publish the debug build.

## A new version

1. Raise `version` in `package.json` (1.0.0 → 1.0.1), run `npm install --package-lock-only`, sync, build.
2. When it is in the store: `APP_LATEST_VERSION` in the server's `.env.prod` ("a newer version is ready", can wait).
3. Only when old versions no longer work: `APP_MIN_VERSION` ("please update", nothing else opens).

The winter icon (B267): `ic_launcher.xml` and `styles.xml` name `ic_winter_*` from December to the middle of January. After
that, name `ic_launcher_background` and `ic_launcher_foreground` there again and make a new version.

The key that signs the store version never goes into git (task B215).
