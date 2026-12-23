// The Android app opens the website; only www/offline.html is inside the app. The version lives in package.json: here it
// goes into the browser name ("FlexiKeysApp/1.0.0", read by apps/web/src/lib/nativeApp.ts), in android/app/build.gradle
// into the app itself. FK_APP_URL: another address for a test build only (`npm run sync` again without it afterwards).
const { version } = require("./package.json");
const site = new URL(process.env.FK_APP_URL || "https://flexikeys.org");

module.exports = {
  appId: "org.flexikeys.app",
  appName: "FlexiKeys",
  webDir: "www",
  appendUserAgent: `FlexiKeysApp/${version}`,
  backgroundColor: "#EEF7FF",
  server: {
    url: `${site.origin}/app`, // apps/web/src/app/app: home, or sign in
    // offline.html gets the website's own address (not https://localhost): it reads the language chosen there.
    hostname: site.host,
    androidScheme: site.protocol.slice(0, -1),
    errorPath: "offline.html",
  },
  plugins: {
    // MainActivity keeps the page clear of the phone's own bars (the website does not leave room for them on every page).
    SystemBars: { insetsHandling: "disable", style: "LIGHT" },
  },
};