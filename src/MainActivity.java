package com.atumss.ankh.hieroglyphs;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.util.*;

/** Offline reader with a single explicit, read-only catalog update route. */
public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView reader;
    private ValueCallback<Uri[]> picker;
    private static final int IMPORT_JSON=26;

    @Override protected void onActivityResult(int code, int result, Intent intent) {
        super.onActivityResult(code,result,intent);
        if (code != IMPORT_JSON || picker == null) return;
        ValueCallback<Uri[]> target=picker;
        picker=null;
        Uri file=(result==RESULT_OK && intent!=null) ? intent.getData() : null;
        target.onReceiveValue(file!=null && "content".equals(file.getScheme()) ? new Uri[]{file} : null);
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        final FrameLayout insetRoot = new FrameLayout(this);
        insetRoot.setBackgroundColor(0xfffaf8f1);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            insetRoot.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets pad = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                    | WindowInsets.Type.ime());
                view.setPadding(pad.left, pad.top, pad.right, pad.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        WebView.setWebContentsDebuggingEnabled(false);
        reader = new WebView(this);
        reader.setBackgroundColor(0xfffaf8f1);
        reader.setLayoutDirection(View.LAYOUT_DIRECTION_LOCALE);
        WebSettings settings = reader.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(false);
        reader.setWebViewClient(new LocalOnly());
        reader.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                       FileChooserParams p) {
                if (picker != null || !("https://"+HOST+"/index.html").equals(view.getUrl())) return false;
                picker=callback;
                try {
                    Intent open=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    open.addCategory(Intent.CATEGORY_OPENABLE);
                    open.setType("application/json");
                    startActivityForResult(open, IMPORT_JSON);
                } catch (android.content.ActivityNotFoundException e) {
                    picker=null;
                    callback.onReceiveValue(null);
                }
                return true;
            }
        });
        insetRoot.addView(reader, -1, -1);
        setContentView(insetRoot);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        }
        reader.loadUrl("https://" + HOST + "/index.html");
    }

    private void back() {
        if (reader == null) { finish(); return; }
        reader.evaluateJavascript("typeof window.ankhBack==='function' && window.ankhBack()",
            result -> { if (!"true".equals(result)) finish(); });
    }
    @Override public void onBackPressed() { back(); }
    @Override protected void onPause() {
        if (reader != null) {
            reader.evaluateJavascript("if(typeof silence==='function')silence()", null);
            reader.onPause();
        }
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if (reader != null) reader.onResume();
    }
    @Override protected void onDestroy() {
        if (picker!=null) { picker.onReceiveValue(null); picker=null; }
        if (reader != null) {
            ((FrameLayout)reader.getParent()).removeView(reader);
            reader.destroy();
            reader = null;
        }
        super.onDestroy();
    }

    private static WebResourceResponse denied() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
             Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }
    // WebView stays offline. A deliberate user action requests this same-origin
    // route. Only the fixed HTTPS GitHub path is read. No browser cookies,
    // request parameters, favorites or progress are forwarded.
    private WebResourceResponse catalogUpdate() {
        HttpsURLConnection conn=null;
        try (BufferedReader file=new BufferedReader(new InputStreamReader(
                getAssets().open("upstream.txt"), StandardCharsets.UTF_8))) {
            String repo=file.readLine();
            if (repo==null || !repo.matches("[A-Za-z0-9-]{1,39}/[A-Za-z0-9_-]{1,100}")) return denied();
            URL url=new URL("https://raw.githubusercontent.com/"+repo+"/main/updates/arabic.json");
            conn=(HttpsURLConnection)url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setUseCaches(false);
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(10000);
            conn.setRequestProperty("Accept","application/json,text/plain");
            conn.setRequestProperty("User-Agent","Ankh-Offline-Dictionary");
            if (conn.getResponseCode()!=200 || conn.getContentLengthLong()>2097152) return denied();
            try (InputStream input=conn.getInputStream(); ByteArrayOutputStream out=new ByteArrayOutputStream()) {
                byte[] buffer=new byte[8192];
                int n;
                while ((n=input.read(buffer))!=-1) {
                    if (out.size()+n>2097152) return denied();
                    out.write(buffer,0,n);
                }
                Map<String,String> headers=new HashMap<>();
                headers.put("Cache-Control","no-store");
                headers.put("X-Content-Type-Options","nosniff");
                return new WebResourceResponse("application/json","utf-8",200,"OK",headers,
                    new ByteArrayInputStream(out.toByteArray()));
            }
        } catch (IOException | SecurityException e) {
            return denied();
        } finally {
            if (conn!=null) conn.disconnect();
        }
    }

    private final class LocalOnly extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return true;
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            android.net.Uri url = request.getUrl();
            String path = url.getPath();
            if (("https://"+HOST+"/device.js").equals(url.toString())
                    && "GET".equals(request.getMethod()) && !request.isForMainFrame()) {
                // The system list keeps the user's order even if Android falls back to
                // English for our launcher label. No bridge from JS to Java is needed.
                String tags = android.content.res.Resources.getSystem()
                    .getConfiguration().getLocales().toLanguageTags();
                String script = "window.ankhDeviceLocales = " +
                    org.json.JSONObject.quote(tags) + ".split(',');";
                return new WebResourceResponse("text/javascript", "UTF-8", 200, "OK",
                    Collections.singletonMap("Cache-Control","no-store"),
                    new ByteArrayInputStream(script.getBytes(StandardCharsets.UTF_8)));
            }
            if (("https://"+HOST+"/check-updates").equals(url.toString())
                    && "GET".equals(request.getMethod()) && !request.isForMainFrame())
                return catalogUpdate();
            if (!HOST.equals(url.getAuthority()) || !"https".equals(url.getScheme()) ||
                !"GET".equals(request.getMethod()) || path == null ||
                !path.matches("/([a-zA-Z0-9_-]+\\.(css|html|js|ttf|png)|clips/[0-9]+\\.mp3)"))
                return denied();
            String mime;
            switch (path.substring(path.lastIndexOf('.') + 1)) {
                case "css": mime = "text/css"; break;
                case "html": mime = "text/html"; break;
                case "js": mime = "text/javascript"; break;
                case "png": mime = "image/png"; break;
                case "ttf": mime = "font/ttf"; break;
                case "mp3": mime = "audio/mpeg"; break;
                default: return denied();
            }
            try {
                InputStream is = getAssets().open(path.substring(1));
                Map<String,String> headers = new HashMap<>();
                headers.put("Cache-Control", "no-store");
                headers.put("X-Content-Type-Options","nosniff");
                int size = is.available();
                int status = 200;
                if ("audio/mpeg".equals(mime)) {
                    headers.put("Accept-Ranges", "bytes");
                    String range = request.getRequestHeaders().get("Range");
                    if (range != null && range.matches("bytes=[0-9]{1,8}-[0-9]{0,8}")) {
                        String[] edges = range.substring(6).split("-", -1);
                        int first = Integer.parseInt(edges[0]);
                        int last = edges[1].isEmpty() ? size-1 : Math.min(size-1, Integer.parseInt(edges[1]));
                        if (first > last) { is.close(); return denied(); }
                        byte[] bytes = new byte[last-first+1];
                        try (DataInputStream data = new DataInputStream(is)) {
                            if (data.skipBytes(first) != first) return denied();
                            data.readFully(bytes);
                        }
                        headers.put("Content-Range","bytes "+first+"-"+last+"/"+size);
                        size = bytes.length;
                        is = new ByteArrayInputStream(bytes);
                        status = 206;
                    }
                }
                headers.put("Content-Length", Integer.toString(size));
                return new WebResourceResponse(mime, mime.startsWith("text/") ? "UTF-8" : null,
                    status, status == 206 ? "Partial Content" : "OK", headers, is);
            } catch (IOException e) { return denied(); }
        }
    }
}
