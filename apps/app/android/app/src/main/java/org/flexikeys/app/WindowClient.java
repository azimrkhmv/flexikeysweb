package org.flexikeys.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Message;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;

/** Links that open a new tab on the website (maps, Telegram, the privacy policy during sign-up) open in the phone's own
 * browser or app, so the page behind them, for example a half-filled form, stays as it is. */
class WindowClient extends BridgeWebChromeClient {

    WindowClient(Bridge bridge) {
        super(bridge);
    }

    @Override
    public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
        if (!isUserGesture) return false;
        // Android tells the address only to a new web view: this one takes it, passes it on and is thrown away.
        WebView catcher = new WebView(view.getContext());
        catcher.setWebViewClient(
            new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                    open(view, request.getUrl());
                    v.post(v::destroy);
                    return true;
                }
            }
        );
        ((WebView.WebViewTransport) resultMsg.obj).setWebView(catcher);
        resultMsg.sendToTarget();
        return true;
    }

    private static void open(WebView view, Uri url) {
        try {
            view.getContext().startActivity(new Intent(Intent.ACTION_VIEW, url));
        } catch (ActivityNotFoundException e) {
            // no app on this phone opens such a link: nothing happens, as in a browser
        }
    }
}
