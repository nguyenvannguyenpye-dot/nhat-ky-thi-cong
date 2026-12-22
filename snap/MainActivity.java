package vn.baixep.chuploi;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static volatile int satDp = 0;
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SpeechPlugin.class);
        registerPlugin(AiPlugin.class);
        registerPlugin(BubblePlugin.class);
        super.onCreate(savedInstanceState);
        takeShared(getIntent());
        // Android 15+ vẽ tràn viền: chừa chỗ cho thanh trạng thái, thanh điều hướng và bàn phím
        // thanh trạng thái màu navy như đầu trang, chữ giờ/pin màu trắng
        try {
            getWindow().setStatusBarColor(0xFF07214A);
            new androidx.core.view.WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView()).setAppearanceLightStatusBars(false);
        } catch (Exception ignored) {}
        if (Build.VERSION.SDK_INT < 35) return;
        View webView = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(webView, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            ViewGroup.MarginLayoutParams m = (ViewGroup.MarginLayoutParams) v.getLayoutParams();
            m.leftMargin = bars.left;
            m.rightMargin = bars.right;
            m.topMargin = 0; // Android 15+: web vẽ tràn lên dưới thanh trạng thái, trang tự chừa chỗ bằng --sat
            float d = getResources().getDisplayMetrics().density;
            satDp = Math.round(bars.top / d);
            try { ((android.webkit.WebView) v).evaluateJavascript("document.documentElement.style.setProperty('--sat','" + satDp + "px')", null); } catch (Exception ignored) {}
            m.bottomMargin = Math.max(bars.bottom, ime.bottom);
            v.setLayoutParams(m);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(webView);
    }
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (takeShared(intent)) {
            try { getBridge().getWebView().evaluateJavascript("window.nkImport && window.nkImport()", null); } catch (Exception ignored) {}
        }
    }

    /** Nhận file .json do Chụp lỗi nhanh (máy khác) gửi sang (SEND / VIEW): chép vào cache/import để trang đọc. */
    private boolean takeShared(Intent i) {
        if (i == null || i.getAction() == null) return false;
        android.net.Uri u = null;
        try {
            if (Intent.ACTION_SEND.equals(i.getAction())) u = (android.net.Uri) i.getParcelableExtra(Intent.EXTRA_STREAM);
            else if (Intent.ACTION_VIEW.equals(i.getAction())) u = i.getData();
            if (u == null && i.getClipData() != null && i.getClipData().getItemCount() > 0) u = i.getClipData().getItemAt(0).getUri();
        } catch (Exception e) { return false; }
        if (u == null) return false;
        try {
            java.io.File dir = new java.io.File(getCacheDir(), "import");
            dir.mkdirs();
            java.io.File[] old = dir.listFiles();
            if (old != null) for (java.io.File f : old) f.delete();
            java.io.File out = new java.io.File(dir, "nhan-" + System.currentTimeMillis() + ".json");
            try (java.io.InputStream in = getContentResolver().openInputStream(u); java.io.OutputStream os = new java.io.FileOutputStream(out)) {
                if (in == null) return false;
                byte[] b = new byte[65536]; int n;
                while ((n = in.read(b)) > 0) os.write(b, 0, n);
            }
            AiPlugin.pendingImport = out.getAbsolutePath();
            setIntent(new Intent(Intent.ACTION_MAIN));
            return true;
        } catch (Exception e) { return false; }
    }


    static boolean visible = false;
    static boolean resumed = false;
    // đang mở màn phụ để chụp / chọn ảnh, chọn file hoặc nói: không hiện bong bóng che lên
    static boolean picking = false;

    private static boolean isPicker(Intent i) {
        if (i == null) return false;
        if (Intent.ACTION_CHOOSER.equals(i.getAction())) i = (Intent) i.getParcelableExtra(Intent.EXTRA_INTENT);
        if (i == null || i.getAction() == null) return false;
        String a = i.getAction();
        return a.equals("android.media.action.IMAGE_CAPTURE") || a.equals("android.media.action.VIDEO_CAPTURE")
            || a.equals(Intent.ACTION_GET_CONTENT) || a.equals(Intent.ACTION_OPEN_DOCUMENT) || a.equals(Intent.ACTION_PICK)
            || a.equals("android.provider.action.PICK_IMAGES") || a.equals("android.speech.action.RECOGNIZE_SPEECH");
    }

    @Override
    public void startActivityForResult(Intent intent, int requestCode, Bundle options) {
        if (isPicker(intent)) picking = true;
        super.startActivityForResult(intent, requestCode, options);
    }

    private boolean bubbleWanted() {
        android.content.SharedPreferences p = BubblePlugin.prefs(this);
        return p.getBoolean("on", false) && p.getBoolean("wanted", false) && BubblePlugin.canDraw(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        visible = true;
        resumed = true;
        picking = false;
        // chỉ dừng khi dịch vụ đã chạy xong onCreate (đã startForeground); nếu còn đang khởi động thì dịch vụ tự dừng khi thấy app đang hiện
        if (BubbleService.instance != null) stopService(new Intent(this, BubbleService.class));
    }

    @Override
    public void onPause() {
        super.onPause();
        resumed = false;
        // Khởi động dịch vụ nền khi app còn ở trên cùng; bong bóng chỉ hiện khi app thật sự bị che (onStop).
        if (bubbleWanted() && !isFinishing()) {
            try {
                Intent s = new Intent(this, BubbleService.class);
                if (Build.VERSION.SDK_INT >= 26) startForegroundService(s); else startService(s);
            } catch (Exception ignored) {}
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        visible = true;
        if (BubbleService.instance != null) BubbleService.instance.hide();
        // chỉ dừng khi dịch vụ đã chạy xong onCreate (đã startForeground); nếu còn đang khởi động thì dịch vụ tự dừng khi thấy app đang hiện
        if (BubbleService.instance != null) stopService(new Intent(this, BubbleService.class));
    }

    @Override
    public void onStop() {
        super.onStop();
        visible = false;
        if (BubbleService.instance != null && bubbleWanted()) BubbleService.instance.show();
    }
}
