package vn.baixep.nhatky;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.ImageView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BubblePlugin.class);
        super.onCreate(savedInstanceState);
        // Nút quay lại: để trang web đóng trình xem file / bảng đang mở trước; không còn gì thì đưa app xuống nền (không tắt).
        getOnBackPressedDispatcher().addCallback(this, new androidx.activity.OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                try {
                    getBridge().getWebView().evaluateJavascript("(window.nkBack && window.nkBack()) ? 1 : 0", r -> {
                        if (!"1".equals(r)) moveTaskToBack(true);
                    });
                } catch (Exception e) { moveTaskToBack(true); }
            }
        });
        if (Build.VERSION.SDK_INT < 35) return; // older Android: adjustResize already handles bars and keyboard
        View webView = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(webView, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            ViewGroup.MarginLayoutParams m = (ViewGroup.MarginLayoutParams) v.getLayoutParams();
            m.leftMargin = bars.left;
            m.rightMargin = bars.right;
            m.topMargin = bars.top;
            m.bottomMargin = Math.max(bars.bottom, ime.bottom); // keep input box above the keyboard
            v.setLayoutParams(m);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(webView);
    }

    static boolean visible = false;

    private boolean bubbleWanted() {
        android.content.SharedPreferences p = BubblePlugin.prefs(this);
        return p.getBoolean("on", false) && p.getBoolean("wanted", true) && BubblePlugin.canDraw(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        visible = true;
        // Bỏ trạng thái "tạm ẩn" (đặt khi mở bộ chọn ảnh) mỗi khi quay lại app, kể cả khi WebView
        // không báo visibilitychange: tránh bong bóng bị tắt luôn sau lần chọn ảnh.
        BubblePlugin.prefs(this).edit().putBoolean("wanted", true).apply();
        stopBubble();
    }

    static boolean svcRequested = false;

    // Không gọi stopService khi dịch vụ vừa được startForegroundService mà chưa kịp startForeground
    // (Android báo ForegroundServiceDidNotStartInTimeException và đóng app). Gửi lệnh "stop" để dịch vụ
    // tự lên foreground rồi tự tắt.
    private void stopBubble() {
        if (BubbleService.instance != null) BubbleService.instance.hide();
        if (!svcRequested && BubbleService.instance == null) return;
        svcRequested = false;
        try {
            startService(new Intent(this, BubbleService.class).setAction("stop"));
        } catch (Exception e) {
            try { stopService(new Intent(this, BubbleService.class)); } catch (Exception ignored) {}
        }
    }

    @Override
    public void onPause() {
        super.onPause();
        // Start the foreground service while the app is still in the foreground; it only draws the
        // bubble once the activity is really hidden (onStop).
        if (bubbleWanted() && !isFinishing()) {
            try {
                Intent s = new Intent(this, BubbleService.class);
                if (Build.VERSION.SDK_INT >= 26) startForegroundService(s); else startService(s);
                svcRequested = true;
            } catch (Exception ignored) {}
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        visible = true;
        stopBubble();
    }

    @Override
    public void onStop() {
        super.onStop();
        visible = false;
        if (BubbleService.instance != null && bubbleWanted()) BubbleService.instance.show();
    }
}
