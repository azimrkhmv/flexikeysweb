package org.flexikeys.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

/** "Continue with Google" (B232). Google refuses to sign anyone in inside an app's web view, so its page opens in a
 * browser tab over the app. From there our server's page opens org.flexikeys.app://google?… (AndroidManifest.xml) with
 * Google's answer, and the web view, which has the sign-in's cookie, takes it to the server. */
final class GoogleLogin {

    private static final String PATH = "/api/v1/auth/google/";

    private GoogleLogin() {}

    /** Google's page, or the stand-in for it on a test server (GOOGLE_PROVIDER=fake; not there on the real site). */
    static boolean isPage(Uri url) {
        return "accounts.google.com".equals(url.getHost()) || (PATH + "fake").equals(url.getPath());
    }

    /** A Custom Tab, asked for by its two extras (no library needed); a browser that has none opens as usual. */
    static boolean open(Activity activity, Uri url) {
        Bundle extras = new Bundle();
        extras.putBinder("android.support.customtabs.extra.SESSION", null);
        extras.putInt("android.support.customtabs.extra.TITLE_VISIBILITY", 1);
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW, url).putExtras(extras));
        } catch (ActivityNotFoundException e) {
            // no browser on this phone: the sign-in page stays, with the emailed code
        }
        return true;
    }

    /** The server's address for the answer in this intent, or null when it is another intent. Only these three values are
     * taken from the link: any app or page can open it. */
    static String answer(Intent intent, String site) {
        Uri link = intent == null ? null : intent.getData();
        if (link == null || !"org.flexikeys.app".equals(link.getScheme()) || !"google".equals(link.getHost())) return null;
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return null; // an old one, already used
        Uri.Builder to = Uri.parse(site).buildUpon().path(PATH + "callback").clearQuery().appendQueryParameter("app", "1");
        for (String name : new String[] { "code", "state", "error" }) {
            String value = link.getQueryParameter(name);
            if (value != null) to.appendQueryParameter(name, value);
        }
        return to.build().toString();
    }
}
