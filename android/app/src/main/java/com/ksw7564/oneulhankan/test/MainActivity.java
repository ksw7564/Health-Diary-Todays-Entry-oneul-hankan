package com.ksw7564.oneulhankan.test;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.DialogInterface;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.view.View;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import android.webkit.ValueCallback;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** The installed app serves only the packaged, local web files. No login, server, or internet permission. */
public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/assets/index.html";
    private static final int IMPORT = 501, EXPORT = 502, MAX_BACKUP = 5 * 1024 * 1024;
    private WebView web;
    private Object backCallback;
    private boolean pickerPending;
    private String pendingExport;
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        // Android 15+ draws system bars over the window. The root supplies
        // the dark background and padding below handles cutouts, bars and IME.
        if (Build.VERSION.SDK_INT < 35) {
            getWindow().setStatusBarColor(Color.rgb(18,23,21));
            getWindow().setNavigationBarColor(Color.rgb(18,23,21));
        }
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(18,23,21));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(18,23,21));
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener(){ @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets insets){
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return WindowInsets.CONSUMED;
            }});
            root.requestApplyInsets();
        }
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setSupportZoom(false);
        settings.setBlockNetworkLoads(true);
        CookieManager.getInstance().setAcceptCookie(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        WebView.setWebContentsDebuggingEnabled(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                Uri url=request.getUrl();
                if (!"GET".equals(request.getMethod()) || !allowed(url)) return deny(403);
                String path=url.getPath().substring("/assets/".length());
                try {
                    InputStream input=getAssets().open("web/"+path);
                    String mime=mime(path);
                    Map<String,String> headers=new HashMap<>();
                    headers.put("Cache-Control","no-store");
                    headers.put("X-Content-Type-Options","nosniff");
                    headers.put("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'");
                    return new WebResourceResponse(mime,mime.startsWith("text/")||mime.equals("application/json")||mime.equals("application/javascript")?"UTF-8":null,200,"OK",headers,input);
                } catch (IOException e) { return deny(404); }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                Uri u=request.getUrl();
                // Only main packaged HTML and the asset license text may be viewed.
                if (!allowed(u)) return true;
                String path=u.getPath();
                return !("/assets/index.html".equals(path)||"/assets/assets/exercises/credits.json".equals(path)||"/assets/assets/exercises/LICENSE-CC0.txt".equals(path));
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        // The two methods can only be called by packaged content; external navigation/frames/network are blocked.
        web.addJavascriptInterface(new LocalFiles(),"OneulFiles");
        web.loadUrl(HOME);
        // Android 13+ predictive back dispatch must pass through our WebView
        // dialog handling instead of exiting directly on target API 36.
        if (Build.VERSION.SDK_INT >= 33) {
            backCallback = BackApi33.register(this);
        }
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (HabitWidgetProvider.OPEN_CALENDAR.equals(intent.getAction())) {
            js("if(window.oneulOpenCalendar)window.oneulOpenCalendar();");
        }
    }
    @Override protected void onResume() {
        super.onResume();
        HabitWidgetProvider.refresh(this);
    }

    private void showHabitGoal() {
        final String[] choices = {"목표 없음 (이번 달 운동일)", "주 1회", "주 2회", "주 3회", "주 4회", "주 5회", "주 6회", "주 7회"};
        final int[] chosen = {HabitWidgetProvider.goal(this)};
        new AlertDialog.Builder(this).setTitle("위젯 운동 목표")
            .setSingleChoiceItems(choices, chosen[0], new DialogInterface.OnClickListener(){ public void onClick(DialogInterface dialog,int which){ chosen[0]=which; }})
            .setNegativeButton("취소", null)
            .setPositiveButton("저장", new DialogInterface.OnClickListener(){ public void onClick(DialogInterface dialog,int which){ HabitWidgetProvider.setGoal(MainActivity.this,chosen[0]); }})
            .show();
    }

    private static boolean allowed(Uri u) {
        String p=u.getPath();
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPort()==-1 &&
            u.getUserInfo()==null && p!=null && p.startsWith("/assets/") &&
            p.substring(8).matches("[A-Za-z0-9_./-]+") && !p.contains("..") && !p.contains("//");
    }
    private static String mime(String name) {
        String n=name.toLowerCase(Locale.ROOT);
        if(n.endsWith(".html"))return "text/html";
        if(n.endsWith(".js"))return "application/javascript";
        if(n.endsWith(".css"))return "text/css";
        if(n.endsWith(".json"))return "application/json";
        if(n.endsWith(".webp"))return "image/webp";
        if(n.endsWith(".png"))return "image/png";
        if(n.endsWith(".svg"))return "image/svg+xml";
        if(n.endsWith(".txt"))return "text/plain";
        return "application/octet-stream";
    }
    private static WebResourceResponse deny(int code) {
        return new WebResourceResponse("text/plain","UTF-8",code,code==404?"Not Found":"Forbidden", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }
    private void showStatus(String text) {
        runOnUiThread(new Runnable(){ public void run(){ if(!isFinishing()&&!isDestroyed()) Toast.makeText(MainActivity.this,text,Toast.LENGTH_LONG).show(); }});
    }
    private void js(String body) { runOnUiThread(new Runnable(){ public void run(){ if(web!=null&&!isFinishing()&&!isDestroyed())web.evaluateJavascript(body,null); }}); }
    public final class LocalFiles {
        @JavascriptInterface public void syncCompletedDates(String json) {
            HabitWidgetProvider.replaceDates(getApplicationContext(), json);
        }
        @JavascriptInterface public void chooseHabitGoal() {
            runOnUiThread(new Runnable(){ public void run(){ if (!isFinishing() && !isDestroyed()) showHabitGoal(); }});
        }
        @JavascriptInterface public void exportJson(String json, String filename) {
            if(json==null||json.getBytes(StandardCharsets.UTF_8).length>MAX_BACKUP) {showStatus("백업 파일은 5MB 이하여야 합니다.");return;}
            runOnUiThread(new Runnable(){ public void run(){
                if(pickerPending)return;
                pendingExport=json; pickerPending=true;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.setType("application/json"); intent.addCategory(Intent.CATEGORY_OPENABLE);
                String safe=filename!=null&&filename.matches("오늘한칸-[0-9]{4}-[0-9]{2}-[0-9]{2}\\.json")?filename:"오늘한칸-백업.json";
                intent.putExtra(Intent.EXTRA_TITLE,safe);
                try{startActivityForResult(intent,EXPORT);}catch(Exception e){pickerPending=false;pendingExport=null;showStatus("파일 저장 앱을 열지 못했어요.");}
            }});
        }
        @JavascriptInterface public void importJson() {
            runOnUiThread(new Runnable(){ public void run(){
                if(pickerPending)return;
                pickerPending=true;
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/json","text/plain","application/octet-stream"});
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                try{startActivityForResult(intent,IMPORT);}catch(Exception e){pickerPending=false;showStatus("파일 선택기를 열지 못했어요.");}
            }});
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if(request!=IMPORT&&request!=EXPORT)return;
        pickerPending=false;
        final String raw=pendingExport;
        pendingExport=null;
        if(result!=RESULT_OK||data==null||data.getData()==null)return;
        final Uri uri=data.getData();
        if(!"content".equals(uri.getScheme())){showStatus("지원하지 않는 파일 위치예요.");return;}
        if(request==EXPORT){
            if(raw==null){showStatus("앱이 다시 시작되었어요. 백업을 다시 내보내 주세요.");return;}
            io.execute(new Runnable(){ public void run(){
                try(OutputStream stream=getContentResolver().openOutputStream(uri,"wt")){
                    if(stream==null)throw new IOException();
                    stream.write(raw.getBytes(StandardCharsets.UTF_8));stream.flush();
                    showStatus("운동 기록 백업을 저장했어요.");
                }catch(Exception e){showStatus("백업을 저장하지 못했어요.");}
            }});
        }else io.execute(new Runnable(){ public void run(){
            try(InputStream stream=getContentResolver().openInputStream(uri)){
                if(stream==null)throw new IOException();
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                byte[] buffer=new byte[8192]; int size;
                while((size=stream.read(buffer))!=-1){
                    if(out.size()+size>MAX_BACKUP)throw new IOException("large");
                    out.write(buffer,0,size);
                }
                String json=StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(out.toByteArray())).toString();
                // JSON.stringify-equivalent quoting prevents file text from becoming JavaScript code.
                js("window.oneulReceiveBackup("+JSONObject.quote(json)+");");
            }catch(Exception e){showStatus("JSON 백업을 읽지 못했어요. 5MB 이하 파일인지 확인해 주세요.");}
        }});
    }
    // Keep references to API 33 classes isolated for Android 8–12 devices.
    private static final class BackApi33 {
        static Object register(final MainActivity activity) {
            OnBackInvokedCallback callback = new OnBackInvokedCallback() {
                @Override public void onBackInvoked() { activity.handleBack(); }
            };
            activity.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, callback);
            return callback;
        }
        static void unregister(MainActivity activity, Object callback) {
            activity.getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((OnBackInvokedCallback) callback);
        }
    }
    @Override public void onBackPressed() { handleBack(); }
    private void handleBack() {
        if(web==null){finish();return;}
        if(web.getUrl()!=null&&!web.getUrl().startsWith(HOME)&&web.canGoBack()){web.goBack();return;}
        web.evaluateJavascript("window.oneulBack ? window.oneulBack() : false",new ValueCallback<String>(){public void onReceiveValue(String value){if(!"true".equals(value))finish();}});
    }
    @Override protected void onDestroy() {
        if (Build.VERSION.SDK_INT >= 33 && backCallback != null) {
            BackApi33.unregister(this, backCallback);
            backCallback = null;
        }
        io.shutdown();
        if(web!=null){web.removeJavascriptInterface("OneulFiles");web.destroy();web=null;}
        super.onDestroy();
    }
}
