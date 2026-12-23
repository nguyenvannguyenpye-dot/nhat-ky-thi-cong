package vn.baixep.hse;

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
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AiPlugin.class);
        registerPlugin(BubblePlugin.class);
        super.onCreate(savedInstanceState);
        // Nút quay lại: trang web đóng bảng/màn đang mở trước; đang ở màn chính thì đưa app xuống nền.
        getOnBackPressedDispatcher().addCallback(this, new androidx.activity.OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript("(window.nkBack && window.nkBack()) ? 1 : 0", r -> {
                    if (!"1".equals(r)) moveTaskToBack(true);
                });
            }
        });
        // Nền cửa sổ xanh navy ở hai thanh hệ thống, nên chữ và biểu tượng của máy phải màu sáng.
        getWindow().getDecorView().setBackgroundColor(0xFF07214A);
        androidx.core.view.WindowInsetsControllerCompat c = androidx.core.view.WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setAppearanceLightStatusBars(false);
        c.setAppearanceLightNavigationBars(false);
        if (Build.VERSION.SDK_INT < 35) return;
        // Android 15 trở lên vẽ tràn viền: chừa chỗ cho thanh trạng thái, thanh điều hướng và bàn phím.
        View webView = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(webView, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            ViewGroup.MarginLayoutParams m = (ViewGroup.MarginLayoutParams) v.getLayoutParams();
            m.leftMargin = bars.left;
            m.rightMargin = bars.right;
            m.topMargin = bars.top;
            m.bottomMargin = Math.max(bars.bottom, ime.bottom);
            v.setLayoutParams(m);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(webView);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        // chỉ khi có tiêu điểm Android mới cho đọc bộ nhớ tạm: báo trang tự lấy câu trả lời của AI
        if (hasFocus && getBridge() != null && getBridge().getWebView() != null)
            getBridge().getWebView().evaluateJavascript("window.nkFocus && window.nkFocus(); 0", null);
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
