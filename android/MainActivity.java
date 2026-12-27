package com.sunkencrown.game;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Full-screen window around the game. All files are inside the app; it asks for no permissions and has no network access. */
public class MainActivity extends Activity {
    private WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) try {      // draw beside the camera cutout too
            WindowManager.LayoutParams p = getWindow().getAttributes(); p.getClass().getField("layoutInDisplayCutoutMode").setInt(p, 1); getWindow().setAttributes(p);
        } catch (Exception e) { /* older layout is fine */ }
        open(); 
    }
    private void open() {
        web = new WebView(this); web.setBackgroundColor(0xff0a4a78); web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setVerticalScrollBarEnabled(false); web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setTextZoom(100); s.setSupportZoom(false);
        web.setWebViewClient(new GameClient(this)); setContentView(web); immerse(); web.loadUrl("file:///android_asset/index.html");
    }
    /** The system took the game's memory back: start it again instead of closing the app. */
    void restart() { WebView old = web; open(); old.destroy(); }

    private void immerse() { getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE); }
    @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) immerse(); }
    @Override protected void onPause() { web.evaluateJavascript("window.__game&&__game.G.mode==='play'&&__game.ui.pause()", null); web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); immerse(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
    @Override public void onBackPressed() { BackResult r = new BackResult(this); web.evaluateJavascript("(function(){var g=window.__game;if(!g)return 0;if(g.G.mode==='title'&&!document.querySelector('#screen .panel'))return 0;dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true,cancelable:true}));dispatchEvent(new KeyboardEvent('keyup',{code:'Escape',key:'Escape'}));return 1})()", r); }
}

class BackResult implements android.webkit.ValueCallback<String> {
    private final Activity a; BackResult(Activity a) { this.a = a; }
    @Override public void onReceiveValue(String v) { if ("0".equals(v)) a.moveTaskToBack(true); }
}

class GameClient extends WebViewClient {
    private final MainActivity a; GameClient(MainActivity a) { this.a = a; }
    @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
    public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { a.restart(); return true; }
}
