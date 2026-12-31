package org.flexikeys.app;

import android.net.Uri;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;

/** What opens inside the app and what happens when a page does not open. */
class PageClient extends BridgeWebViewClient {

    /** "Log in with Telegram" (B168) leaves our site and comes back to it: it must stay in the app, or the parent would
     * be signed in in the phone's browser instead. */
    private static final String TELEGRAM_LOGIN = "oauth.telegram.org";

    private final Bridge bridge;

    PageClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
    }

    static boolean staysInApp(Uri url) {
        return "https".equals(url.getScheme()) && TELEGRAM_LOGIN.equals(url.getHost());
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        if (request.isForMainFrame() && GoogleLogin.isPage(request.getUrl())) {
            return GoogleLogin.open(bridge.getActivity(), request.getUrl());
        }
        return !staysInApp(request.getUrl()) && super.shouldOverrideUrlLoading(view, request);
    }

    /** Capacitor shows www/offline.html for every error page. A missing page (404) shows the website's own page. */
    @Override
    public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
        if (!request.isForMainFrame() || response.getStatusCode() >= 500) super.onReceivedHttpError(view, request, response);
    }

    /** A phone short of memory may stop the web view. Start it again; without this Android closes the app. */
    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        super.onRenderProcessGone(view, detail);
        bridge.getActivity().recreate();
        return true;
    }
}
