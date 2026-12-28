package com.mediqueue.nursemaze;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

/** A full screen with the game in it. All files come out of the app itself (assets), nothing from the internet. */
public class MainActivity extends Activity {
    private static final String HOME = "https://localhost/";

    private FrameLayout frame;
    private WebView web;
    private long broke = -1;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams how = getWindow().getAttributes();
            how.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(how);
        }
        frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.BLACK);
        frame.setOnApplyWindowInsetsListener((view, insets) -> { // no button may lie under the camera
            if (Build.VERSION.SDK_INT >= 30) {
                Insets hole = insets.getInsets(WindowInsets.Type.displayCutout());
                view.setPadding(hole.left, hole.top, hole.right, hole.bottom);
            } else if (Build.VERSION.SDK_INT >= 28) {
                DisplayCutout hole = insets.getDisplayCutout();
                if (hole != null) view.setPadding(hole.getSafeInsetLeft(), hole.getSafeInsetTop(), hole.getSafeInsetRight(), hole.getSafeInsetBottom());
                else view.setPadding(0, 0, 0, 0);
            }
            return insets;
        });
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        open("index.html");
        fill();
    }

    private void open(String page) {
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setOnLongClickListener(view -> true); // no menu for copying text
        web.setHapticFeedbackEnabled(false);
        WebSettings how = web.getSettings();
        how.setJavaScriptEnabled(true);
        how.setDomStorageEnabled(true);
        how.setMediaPlaybackRequiresUserGesture(false);
        how.setAllowFileAccess(false);
        how.setAllowContentAccess(false);
        how.setSupportZoom(false);
        how.setTextZoom(100);
        web.setWebViewClient(new Files());
        frame.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        web.loadUrl(HOME + page);
        web.requestFocus();
    }

    private class Files extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            String path = request.getUrl().getPath();
            path = path == null || path.length() < 2 ? "index.html" : path.substring(1);
            if ("localhost".equals(request.getUrl().getHost())) {
                try {
                    String kind = kind(path);
                    return new WebResourceResponse(kind, kind.startsWith("text/") ? "utf-8" : null, 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), getAssets().open(path));
                } catch (IOException missing) { /* answered below */ }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if ("/leave".equals(request.getUrl().getPath())) finish();
            return !request.getUrl().toString().startsWith(HOME + "index.html");
        }

        /** The phone ran out of memory. Once more with less to draw, and if that does not help either, say so. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            frame.removeAllViews();
            view.destroy();
            web = null;
            long now = SystemClock.elapsedRealtime();
            boolean again = broke >= 0 && now - broke < 120000;
            broke = now;
            if (!again) { open("index.html?low"); return true; }
            TextView words = new TextView(MainActivity.this);
            words.setText(R.string.weak);
            words.setTextColor(0xffddd3c2);
            words.setTextSize(18);
            words.setGravity(Gravity.CENTER);
            frame.addView(words);
            return true;
        }
    }

    private static String kind(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        return "application/octet-stream";
    }

    /** Back pauses the game, or goes one menu back. In the main menu it closes the app. */
    private void back() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("window.back ? back() : 'leave'", answer -> { if (!"\"stay\"".equals(answer)) finish(); });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { back(); } // Android 12 and older

    /** The whole screen, without the bars of the phone */
    @SuppressWarnings("deprecation")
    private void fill() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars == null) return;
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsets.Type.systemBars());
        } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) fill(); }

    @Override
    protected void onPause() { if (web != null) web.onPause(); super.onPause(); }

    @Override
    protected void onResume() { super.onResume(); if (web != null) web.onResume(); }

    @Override
    protected void onDestroy() {
        if (web != null) { frame.removeAllViews(); web.destroy(); web = null; }
        super.onDestroy();
    }
}
