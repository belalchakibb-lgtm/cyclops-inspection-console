package dz.aqcs.cyclops;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * CYCLOPS for Android: opens the CYCLOPS web app full screen and adds what a
 * plain WebView lacks — voice-over (Android text-to-speech), photo picking,
 * saving exported files to Downloads, and the back button.
 */
public class MainActivity extends Activity {
    static final String HOME = "https://cyclopsaqcs.onrender.com/";
    static final String HOST = "cyclopsaqcs.onrender.com";
    static final int FILE_REQUEST = 41;
    static final int MIC_REQUEST = 42;
    static final int CHUNK = 3000;

    WebView web;
    ValueCallback<Uri[]> fileCallback;
    Uri cameraUri;                     // where the camera app writes a new photo
    SpeechRecognizer recognizer;
    String pendingListenLang = null;   // waiting for the microphone permission
    TextToSpeech tts;
    volatile boolean ttsReady = false;
    volatile String voiceLangs = "";   // languages the phone can really speak, e.g. "en-US,fr-FR"
    WebView printView;                 // kept alive until the print job has read it
    String extrasJs = "";              // assets/cyclops-extras.js: print, reports, tapped downloads
    boolean onErrorPage = false;
    boolean clearAfterRetry = false;

    /** Injected into every page: speechSynthesis on top of Android TTS, and blob downloads. */
    static final String BRIDGE_JS =
        "(function(){if(window.__cyAndroid||!window.CyAndroid)return;window.__cyAndroid=1;var B=window.CyAndroid;" +
        "var map={},n=0,ls={};" +
        "function U(t){this.text=t||'';this.lang='';this.rate=1;this.pitch=1;this.volume=1;this.voice=null;" +
        "this.onstart=null;this.onend=null;this.onerror=null;this.onboundary=null;this._l={};}" +
        "U.prototype.addEventListener=function(t,f){(this._l[t]=this._l[t]||[]).push(f)};" +
        "U.prototype.removeEventListener=function(t,f){var a=this._l[t]||[],i=a.indexOf(f);if(i>=0)a.splice(i,1)};" +
        "function fire(u,t,err){var e={type:t,utterance:u,error:err,charIndex:0,elapsedTime:0};" +
        "try{if(u['on'+t])u['on'+t](e)}catch(x){console.error(x)}" +
        "(u._l[t]||[]).slice().forEach(function(f){try{f(e)}catch(x){console.error(x)}})}" +
        "var V=[{name:'Android français',lang:'fr-FR',localService:true,'default':false,voiceURI:'android-fr'}," +
        "{name:'Android English',lang:'en-US',localService:true,'default':true,voiceURI:'android-en'}];" +
        "var S={speaking:false,pending:false,paused:false,onvoiceschanged:null," +
        "getVoices:function(){return V.slice()}," +
        "speak:function(u){var id='u'+(++n);map[id]=u;S.speaking=true;" +
        "var lang=u.lang||(u.voice&&u.voice.lang)||document.documentElement.lang||'en-US';" +
        "B.speak(id,String(u.text||''),String(lang),Number(u.rate)||1,Number(u.pitch)||1)}," +
        "cancel:function(){var old=map;map={};S.speaking=false;B.stop();" +
        "Object.keys(old).forEach(function(k){setTimeout(function(){fire(old[k],'error','interrupted')},0)})}," +
        "pause:function(){},resume:function(){}," +
        "addEventListener:function(t,f){(ls[t]=ls[t]||[]).push(f)}," +
        "removeEventListener:function(t,f){var a=ls[t]||[],i=a.indexOf(f);if(i>=0)a.splice(i,1)}," +
        "dispatchEvent:function(){return true}};" +
        "window.__cyTTS=function(id,t){var u=map[id];if(!u)return;if(t==='start'){fire(u,'start');return}" +
        "delete map[id];if(!Object.keys(map).length)S.speaking=false;" +
        "if(t==='end')fire(u,'end');else fire(u,'error','synthesis-failed')};" +
        "try{Object.defineProperty(window,'speechSynthesis',{value:S,configurable:true,writable:true})}catch(e){}" +
        "window.SpeechSynthesisUtterance=U;" +
        // Speech recognition (voice questions, voice co-pilot) on top of Android's SpeechRecognizer.
        // Always replace: Android WebView exposes a SpeechRecognition object that never starts.
        "if(B.listen){var cur=null;" +
        "function R(){this.lang='';this.continuous=false;this.interimResults=false;this.maxAlternatives=1;" +
        "this.onstart=null;this.onresult=null;this.onend=null;this.onerror=null;this._l={};}" +
        "R.prototype.addEventListener=U.prototype.addEventListener;R.prototype.removeEventListener=U.prototype.removeEventListener;" +
        "function rf(r,t,e){e=e||{};e.type=t;try{if(r['on'+t])r['on'+t](e)}catch(x){console.error(x)}" +
        "(r._l[t]||[]).slice().forEach(function(f){try{f(e)}catch(x){console.error(x)}})}" +
        "R.prototype.start=function(){if(cur&&cur!==this){var o=cur;cur=null;rf(o,'end')}cur=this;" +
        "B.listen(String(this.lang||document.documentElement.lang||'en-US'),!!this.interimResults)};" +
        "R.prototype.stop=function(){if(cur===this)B.stopListening()};" +
        "R.prototype.abort=function(){if(cur===this)B.cancelListening()};" +
        "window.__cySTT=function(t,v){var r=cur;if(!r)return;" +
        "if(t==='waiting'){r._waiting=true;rf(r,'waiting');return}" +
        "if(t==='start'){r._waiting=false;rf(r,'start');rf(r,'audiostart');return}" +
        "if(t==='partial'||t==='final'){var a=[{transcript:String(v||''),confidence:0.9}];a.isFinal=t==='final';" +
        "a.item=function(i){return a[i]};var l=[a];l.item=function(i){return l[i]};rf(r,'result',{results:l,resultIndex:0});return}" +
        "if(t==='error'){rf(r,'error',{error:v||'network'});return}" +
        "if(t==='end'){cur=null;rf(r,'end')}};" +
        "window.SpeechRecognition=R;window.webkitSpeechRecognition=R;}" +
        "var oc=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){" +
        "var h=this.href||'';if(this.hasAttribute('download')&&(h.indexOf('blob:')===0||h.indexOf('data:')===0)){" +
        "var name=this.getAttribute('download')||'cyclops-file';" +
        "fetch(h).then(function(r){return r.blob()}).then(function(b){var fr=new FileReader();" +
        "fr.onload=function(){var s=String(fr.result);B.saveFile(name,b.type||'application/octet-stream',s.slice(s.indexOf(',')+1))};" +
        "fr.readAsDataURL(b)}).catch(function(e){console.error(e)});return}" +
        "return oc.apply(this,arguments)};" +
        "})();";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        extrasJs = readAsset("cyclops-extras.js");
        int navy = Color.parseColor("#081126");
        getWindow().setStatusBarColor(navy);
        getWindow().setNavigationBarColor(navy);

        web = new WebView(this);
        web.setBackgroundColor(navy);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setTextZoom(100);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setUserAgentString(s.getUserAgentString() + " CYCLOPS-Android");

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(web, true);

        setupSpeech();
        web.addJavascriptInterface(new Bridge(), "CyAndroid");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (HOST.equalsIgnoreCase(uri.getHost())) return false;
                openOutside(uri);
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                if (url != null && url.startsWith(HOME)) {
                    if (onErrorPage) { onErrorPage = false; clearAfterRetry = true; }
                    inject(view);
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (url != null && url.startsWith(HOME)) {
                    inject(view);
                    if (clearAfterRetry && !onErrorPage) { view.clearHistory(); clearAfterRetry = false; } // Back must not return to the error screen
                }
                CookieManager.getInstance().flush();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showOffline(view);
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 500) showOffline(view);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    Intent pick = params.createIntent();
                    if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                        pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    }
                    // Photos: offer the camera too (or open it directly when the page asks for capture).
                    Intent camera = acceptsImages(params) ? cameraIntent() : null;
                    Intent intent = pick;
                    if (camera != null && params.isCaptureEnabled()) intent = camera;
                    else if (camera != null) {
                        intent = Intent.createChooser(pick, "Photo");
                        intent.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camera});
                    }
                    startActivityForResult(intent, FILE_REQUEST);
                    return true;
                } catch (Exception e) {
                    fileCallback = null;
                    dropCameraUri();
                    return false;
                }
            }
        });

        web.setDownloadListener((url, userAgent, contentDisposition, mimeType, length) -> {
            if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) openOutside(Uri.parse(url));
        });

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(HOME);
    }

    void setupSpeech() {
        tts = new TextToSpeech(this, status -> {
            ttsReady = status == TextToSpeech.SUCCESS;
            if (!ttsReady) return;
            StringBuilder langs = new StringBuilder();
            if (tts.isLanguageAvailable(Locale.US) >= TextToSpeech.LANG_AVAILABLE) langs.append("en-US");
            if (tts.isLanguageAvailable(Locale.FRANCE) >= TextToSpeech.LANG_AVAILABLE) langs.append(langs.length() > 0 ? ",fr-FR" : "fr-FR");
            voiceLangs = langs.toString();
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { if (part(id) == 0) callJs(base(id), "start"); }
            @Override public void onDone(String id) { if (part(id) == count(id) - 1) callJs(base(id), "end"); }
            @Override public void onError(String id) { callJs(base(id), "error"); }
            @Override public void onError(String id, int code) { callJs(base(id), "error"); }
            @Override public void onStop(String id, boolean interrupted) { /* cancel is reported by the page itself */ }
        });
    }

    // Utterance ids look like "u7#2/5": page id, chunk index, chunk count.
    static String base(String id) { int i = id.indexOf('#'); return i < 0 ? id : id.substring(0, i); }
    static int part(String id) {
        try { return Integer.parseInt(id.substring(id.indexOf('#') + 1, id.indexOf('/'))); } catch (Exception e) { return 0; }
    }
    static int count(String id) {
        try { return Integer.parseInt(id.substring(id.indexOf('/') + 1)); } catch (Exception e) { return 1; }
    }

    void callJs(String id, String event) {
        String code = "window.__cyTTS&&window.__cyTTS(" + JSONObject.quote(id) + "," + JSONObject.quote(event) + ")";
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript(code, null); });
    }

    static List<String> chunks(String text) {
        List<String> out = new ArrayList<>();
        String rest = text.trim();
        while (rest.length() > CHUNK) {
            int cut = Math.max(rest.lastIndexOf(". ", CHUNK), rest.lastIndexOf(' ', CHUNK));
            if (cut < CHUNK / 2) cut = CHUNK;
            out.add(rest.substring(0, cut + 1));
            rest = rest.substring(cut + 1).trim();
        }
        if (!rest.isEmpty() || out.isEmpty()) out.add(rest);
        return out;
    }

    class Bridge {
        @JavascriptInterface
        public void speak(String id, String text, String lang, float rate, float pitch) {
            if (tts == null || !ttsReady) { callJs(id, "error"); return; }
            Locale locale = Locale.forLanguageTag(lang == null ? "en-US" : lang);
            int result = tts.setLanguage(locale);
            if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts.setLanguage(new Locale(locale.getLanguage()));
            }
            tts.setSpeechRate(Math.max(0.3f, Math.min(rate, 3f)));
            tts.setPitch(Math.max(0.3f, Math.min(pitch, 2f)));
            List<String> parts = chunks(text == null ? "" : text);
            for (int i = 0; i < parts.size(); i++) {
                tts.speak(parts.get(i), TextToSpeech.QUEUE_ADD, null, id + "#" + i + "/" + parts.size());
            }
        }

        @JavascriptInterface
        public void stop() { if (tts != null) tts.stop(); }

        @JavascriptInterface
        public void listen(String lang, boolean partial) { runOnUiThread(() -> startListening(lang, partial)); }

        @JavascriptInterface
        public void openAppSettings() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
                    startActivity(i);
                } catch (Exception ignored) { }
            });
        }

        @JavascriptInterface
        public void stopListening() { runOnUiThread(() -> { if (recognizer != null) recognizer.stopListening(); }); }

        @JavascriptInterface
        public void cancelListening() {
            runOnUiThread(() -> {
                pendingListenLang = null;
                if (recognizer != null) recognizer.cancel();
                sttJs("end", "");
            });
        }

        @JavascriptInterface
        public String voiceLangs() { return voiceLangs; }

        @JavascriptInterface
        public void printPage() { runOnUiThread(() -> print(web)); }

        @JavascriptInterface
        public void printHtml(String html) {
            runOnUiThread(() -> {
                printView = new WebView(MainActivity.this);
                printView.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView view, String url) { print(view); }
                });
                printView.loadDataWithBaseURL(HOME, html, "text/html", "utf-8", null);
            });
        }

        @JavascriptInterface
        public void openLink(String url) {
            Uri uri = Uri.parse(url);
            runOnUiThread(() -> {
                if (HOST.equalsIgnoreCase(uri.getHost())) web.loadUrl(url);
                else openOutside(uri);
            });
        }

        @JavascriptInterface
        public void saveFile(String name, String mime, String base64) {
            String safe = (name == null || name.isEmpty() ? "cyclops-file" : name).replaceAll("[\\\\/:*?\"<>|]+", "_");
            try {
                byte[] data = Base64.decode(base64, Base64.DEFAULT);
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, safe);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/CYCLOPS");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) throw new IllegalStateException("no uri");
                    try (OutputStream os = getContentResolver().openOutputStream(uri)) { os.write(data); }
                    toast("Saved in Downloads/CYCLOPS: " + safe);
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    File file = new File(dir, safe);
                    try (FileOutputStream os = new FileOutputStream(file)) { os.write(data); }
                    toast("Saved: " + file.getAbsolutePath());
                }
            } catch (Exception e) {
                toast("Could not save the file.");
            }
        }
    }

    // ---------- Speech recognition ----------
    boolean pendingPartial = false;

    void sttJs(String event, String value) {
        String code = "window.__cySTT&&window.__cySTT(" + JSONObject.quote(event) + "," + JSONObject.quote(value == null ? "" : value) + ")";
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript(code, null); });
    }

    void startListening(String lang, boolean partial) {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { sttJs("error", "service-not-allowed"); sttJs("end", ""); return; }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            pendingListenLang = lang == null ? "en-US" : lang;
            pendingPartial = partial;
            sttJs("waiting", "permission"); // the page waits for the person's answer instead of giving up
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC_REQUEST);
            return;
        }
        if (tts != null) tts.stop(); // do not listen to our own voice
        if (recognizer == null) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(this);
            recognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle b) { sttJs("start", ""); }
                @Override public void onBeginningOfSpeech() { }
                @Override public void onRmsChanged(float v) { }
                @Override public void onBufferReceived(byte[] b) { }
                @Override public void onEndOfSpeech() { }
                @Override public void onEvent(int t, Bundle b) { }
                @Override public void onPartialResults(Bundle b) { String s = first(b); if (!s.isEmpty()) sttJs("partial", s); }
                @Override public void onResults(Bundle b) { sttJs("final", first(b)); sttJs("end", ""); }
                @Override public void onError(int code) { sttJs("error", sttError(code)); sttJs("end", ""); }
            });
        }
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang == null ? "en-US" : lang);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, partial);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        recognizer.cancel();
        recognizer.startListening(i);
    }

    static String first(Bundle b) {
        ArrayList<String> r = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return r == null || r.isEmpty() || r.get(0) == null ? "" : r.get(0);
    }

    static String sttError(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "no-speech";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "not-allowed";
            case SpeechRecognizer.ERROR_AUDIO: return "audio-capture";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
            case SpeechRecognizer.ERROR_SERVER: return "network";
            case SpeechRecognizer.ERROR_CLIENT: return "aborted";
            default: return "aborted";
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode != MIC_REQUEST) return;
        String lang = pendingListenLang;
        pendingListenLang = null;
        if (lang == null) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) startListening(lang, pendingPartial);
        else {
            // "Don't ask again" (or refused twice): only the app settings can give the microphone back
            if (!shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO)) sttJs("error", "not-allowed-settings");
            else sttJs("error", "not-allowed");
            sttJs("end", "");
        }
    }

    // ---------- Camera for photo inputs ----------
    static boolean acceptsImages(WebChromeClient.FileChooserParams params) {
        String[] types = params.getAcceptTypes();
        if (types == null || types.length == 0) return true;
        for (String t : types) if (t == null || t.isEmpty() || t.startsWith("image/") || t.equals("*/*")) return true;
        return false;
    }

    Intent cameraIntent() {
        if (Build.VERSION.SDK_INT < 29) return null; // older phones: gallery only (no storage permission asked)
        try {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, "CYCLOPS_" + System.currentTimeMillis() + ".jpg");
            v.put(MediaStore.MediaColumns.MIME_TYPE, "image/jpeg");
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/CYCLOPS");
            cameraUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (cameraUri == null) return null;
            Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            camera.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
            camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (camera.resolveActivity(getPackageManager()) == null) { dropCameraUri(); return null; }
            return camera;
        } catch (Exception e) {
            dropCameraUri();
            return null;
        }
    }

    void dropCameraUri() {
        if (cameraUri != null) {
            try { getContentResolver().delete(cameraUri, null, null); } catch (Exception ignored) { }
            cameraUri = null;
        }
    }

    void toast(String message) { runOnUiThread(() -> Toast.makeText(this, message, Toast.LENGTH_LONG).show()); }

    void openOutside(Uri uri) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) { }
    }

    void inject(WebView view) {
        view.evaluateJavascript(BRIDGE_JS, null);
        view.evaluateJavascript(extrasJs, null);
    }

    void print(WebView view) {
        PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
        if (pm != null) pm.print("CYCLOPS", view.createPrintDocumentAdapter("CYCLOPS"), new PrintAttributes.Builder().build());
    }

    String readAsset(String name) {
        try (InputStream in = getAssets().open(name); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return "";
        }
    }

    void showOffline(WebView view) {
        onErrorPage = true;
        String html = "<html><head><meta name=viewport content='width=device-width,initial-scale=1'></head>" +
            "<body style='background:#081126;color:#e6ecff;font-family:sans-serif;text-align:center;padding:60px 24px'>" +
            "<h2>CYCLOPS</h2><p>Connexion au serveur en cours…<br>Connecting to the server…</p>" +
            "<p style='opacity:.7'>Le serveur gratuit peut mettre une minute à se réveiller. Vérifiez Internet. Nouvel essai automatique.<br>" +
            "The free server can take a minute to wake up. Check the internet connection. Retrying automatically.</p>" +
            "<button onclick=\"location.href='" + HOME + "'\" style='margin-top:20px;padding:14px 28px;font-size:16px;" +
            "border-radius:10px;border:0;background:#3b82f6;color:#fff'>Réessayer / Retry</button>" +
            "<script>setTimeout(function(){location.href='" + HOME + "'},20000)</script></body></html>";
        view.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != FILE_REQUEST || fileCallback == null) return;
        Uri[] result = null;
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                result = new Uri[n];
                for (int i = 0; i < n; i++) result[i] = data.getClipData().getItemAt(i).getUri();
            } else if (data.getData() != null) {
                result = new Uri[]{data.getData()};
            }
        }
        if (result == null && resultCode == RESULT_OK && cameraUri != null) {
            result = new Uri[]{cameraUri}; // a photo just taken with the camera
            cameraUri = null;
        } else {
            dropCameraUri(); // the camera was not used: remove the empty picture entry
        }
        fileCallback.onReceiveValue(result);
        fileCallback = null;
    }

    @Override
    public void onBackPressed() {
        if (web == null) { finish(); return; }
        // Back closes an open CYCLOPS window first, then goes back, then leaves the app.
        web.evaluateJavascript("(function(){var l=document.querySelectorAll('dialog[open]');if(l.length){l[l.length-1].close();return 1}return 0})()", result -> {
            if ("1".equals(result)) return;
            if (web.canGoBack() && !onErrorPage) web.goBack();
            else finish();
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (web != null) web.saveState(outState);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
        if (tts != null) tts.stop();
        if (recognizer != null) recognizer.cancel();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (tts != null) tts.shutdown();
        if (recognizer != null) recognizer.destroy();
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
