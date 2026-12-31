package org.flexikeys.app;

import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

/** The whole app: flexikeys.org in a full-screen web view. What the phone does differently from a browser is here. */
public class MainActivity extends BridgeActivity {

    /** The start screen goes away after this time even when the first page is not there yet. */
    private static final long SPLASH_MAX_MS = 8000;

    private boolean pageShown = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        long started = SystemClock.elapsedRealtime();
        SplashScreen.installSplashScreen(this).setKeepOnScreenCondition(
            () -> !pageShown && SystemClock.elapsedRealtime() - started < SPLASH_MAX_MS
        );
        registerPlugin(SaveFile.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (getBridge() == null) { // no web view on this phone: Capacitor shows its own message
            pageShown = true;
            return;
        }
        getBridge().addWebViewListener(
            new WebViewListener() {
                @Override
                public void onPageCommitVisible(WebView view, String url) {
                    pageShown = true;
                }
            }
        );
        getBridge().setWebViewClient(new PageClient(getBridge()));
        WebView web = getBridge().getWebView();
        web.getSettings().setSupportMultipleWindows(true); // links with target="_blank": see WindowClient
        web.setWebChromeClient(new WindowClient(getBridge()));
        keepClearOfBars();
        handleBack();
        if (savedInstanceState == null) openGoogleAnswer(getIntent()); // Android had closed the app meanwhile
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openGoogleAnswer(intent);
    }

    /** Back from Google's page in the browser tab (GoogleLogin). */
    private void openGoogleAnswer(Intent intent) {
        if (getBridge() == null) return;
        String url = GoogleLogin.answer(intent, getBridge().getServerUrl());
        if (url != null) getBridge().getWebView().loadUrl(url);
    }

    /** The web view writes a new sign-in to the phone only every half minute. A parent who signs in and closes the app at
     * once would be signed out. */
    @Override
    public void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    /** The page stays between the phone's status bar, camera hole, navigation bar and keyboard. */
    private void keepClearOfBars() {
        int bars = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout();
        int keyboard = WindowInsetsCompat.Type.ime();
        View root = getWindow().getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets space = insets.getInsets(bars | keyboard);
            view.setPadding(space.left, space.top, space.right, space.bottom);
            // Zero instead of CONSUMED, so that the web view hears about later changes too.
            return new WindowInsetsCompat.Builder(insets).setInsets(bars, Insets.NONE).setInsets(keyboard, Insets.NONE).build();
        });
    }

    /** The phone's back button: the page before; on the first page the app goes to the background, still signed in. */
    private void handleBack() {
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    WebView web = getBridge().getWebView();
                    if (web.canGoBack()) web.goBack();
                    else moveTaskToBack(true);
                }
            }
        );
    }
}
